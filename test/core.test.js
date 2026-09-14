"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { Game, groups, plan, multiplier, chainTier, moveEnemy, distance, resultComment } = require("../script/core");
test("transitive connections and boundary", () => {
  assert.deepEqual(groups([{x:0,y:0},{x:140,y:0},{x:280,y:0},{x:421,y:0}]).map(g => g.length), [3,1]);
});

test("blast radius follows group size and includes exact boundaries", () => {
  assert.equal(groups([{x:0,y:0},{x:140.01,y:0}]).length,2);
  for(const [count,radius] of [[1,70],[2,95],[5,95],[6,120],[9,120],[10,140],[20,140]]) {
    const bombs=Array.from({length:count},(_,i)=>({id:i,x:i,y:0}));
    const enemies=[{id:101,x:0,y:radius},{id:102,x:0,y:radius+0.01}];
    const result=plan(bombs,enemies);
    assert.deepEqual(result.steps[0].kills,[101]);assert.equal(result.kills,1);
    assert.ok(result.steps.every(step=>step.radius===radius));
    const game=new Game(()=>0.5,60);game.enemies=enemies;game.bombs=bombs;
    assert.equal(game.preview().target,1);assert.equal(game.preview().total,result.total);
  }
});
test("all multiplier boundaries", () => {
  assert.deepEqual([1,3,4,6,7,9,10,14,15,19,20].map(multiplier), [1,1.5,1.75,2.25,2.5,3,3.25,4.25,4.5,5.5,5.75]);
});
test("overlapping blasts count enemies once and forecast equals awarded steps", () => {
  const p = plan([{x:0,y:0},{x:100,y:0},{x:200,y:0},{x:300,y:0}], [{id:1,x:120,y:0},{id:2,x:250,y:0}]);
  assert.equal(p.kills,2); assert.equal(p.points,1750); assert.equal(p.bonus,0);
  assert.equal(p.steps.reduce((n,s)=>n+s.score,0)+p.bonus,p.total);
});
test("disconnected groups all detonate; strongest group claims shared target", () => {
  const p = plan([{x:0,y:0},{x:30,y:0},{x:60,y:0},{x:90,y:0},{x:250,y:0}], [{id:1,x:180,y:0},{id:2,x:300,y:0}]);
  assert.equal(p.steps.length,5); assert.equal(p.points,1375); assert.equal(p.bonus,0);
  assert.equal(plan([],[]).total,0); assert.equal(plan([{x:0,y:0}],[]).bonus,0);
});
test("60 seconds gives survival milestones, no early game-over and freezes", () => {
  const g = new Game(()=>0.5,60);
  for(let i=0;i<1800;i++) g.update(1/30);
  assert.equal(g.finished,true); assert.equal(g.breakdown.survival,3980); assert.ok(g.hits>0);
  const before=JSON.stringify(g); g.update(1); assert.equal(JSON.stringify(g),before);
});
test("reaching a previously earned chain does not award again", () => {
  const g = new Game(()=>0,60); g.spawnClock=1000;
  for(let i=0;i<190;i++) g.update(1/30);
  assert.equal(g.best,2); assert.equal(g.breakdown.chain,50);
  g.bombs.pop(); g.bombClock=3; g.update(1/30);
  assert.equal(g.breakdown.chain,50);
});
test("movement stays in arena and initial bomb appears at three seconds", () => {
  const g = new Game(()=>0,60); g.move(-100,-100);
  assert.deepEqual(g.destination,{x:42,y:162});
  for(let i=0;i<90;i++) g.update(1/30);
  assert.equal(g.bombs.length,1); assert.ok(g.player.x<640);
});
test("gold gets triple base points and group multiplier exactly once", () => {
  const bombs = [0,30,60,90].map(x=>({x,y:0}));
  const p = plan(bombs,[{id:1,x:45,y:0,gold:true},{id:2,x:45,y:0}]);
  assert.equal(p.points,3500); assert.equal(p.goldKills,1); assert.equal(p.kills,2);
  assert.equal(p.steps.reduce((n,s)=>n+s.goldKills,0),1);
  assert.equal(p.total,p.steps.reduce((n,s)=>n+s.score,0)+p.bonus);
});
test("gold appears on fixed schedule regardless of movement and RNG", () => {
  const a=new Game(()=>0,60), b=new Game(()=>0.9,60);
  for(let frame=1;frame<=1800;frame++) {
    a.update(1/30); b.move(frame%1200,200); b.update(1/30);
    const expected=[12,27,42,52].filter(t=>frame>=t*30).length;
    assert.equal(a.goldSpawned,expected); assert.equal(b.goldSpawned,expected);
  }
});
test("large chain thresholds use connected group size", () => {
  assert.deepEqual([9,10,14,15,19,20].map(chainTier),[0,1,1,2,2,3]);
  const bombs=Array.from({length:20},(_,i)=>({x:i<10?i*2:1000+i*2,y:0}));
  assert.ok(plan(bombs,[]).steps.every(s=>chainTier(s.size)===1));
});

test("each ten spawns contain three chasers, four proximity attackers, two dispersers and one bomb evader", () => {
  const g = new Game(() => 0.6, 60);
  for (let i = 0; i < 1800; i++) g.update(1 / 30);
  const types = g.enemies.map(e => e.behavior);
  assert.ok(types.length >= 20);
  for (let i = 0; i + 10 <= types.length; i += 10) assert.deepEqual(types.slice(i,i+10).sort(), ["ambush","ambush","ambush","ambush","chase","chase","chase","flee","wander","wander"]);
  assert.ok(g.enemies.filter(e=>e.gold).every(e=>["chase","flee","ambush","wander"].includes(e.behavior)));
});

test("chaser approaches player", () => {
  const p={x:400,y:400}, enemy={id:1,x:500,y:400,behavior:"chase"};
  moveEnemy(enemy,p,[],60,0.1,()=>0.5);
  assert.equal(distance(enemy,p),94);
});

test("guard pursues by home radius, returns even when player is nearby, and waits",()=>{
 const e={id:2,x:500,y:400,behavior:'ambush',home:{x:500,y:400}};
 moveEnemy(e,{x:640,y:400},[],60,1,()=>.5);assert.equal(e.x,560);
 moveEnemy(e,{x:641,y:400},[],60,1,()=>.5);assert.equal(e.x,500);
 for(let i=0;i<100;i++)moveEnemy(e,{x:900,y:400},[],60,.1,()=>.5);
 assert.equal(e.x,500);assert.equal(e.y,400);assert.deepEqual(e.home,{x:500,y:400});
 moveEnemy(e,{x:600,y:400},[],60,1,()=>.5);assert.equal(e.x,560);
});
test("guard selects an interior post once and settles without overshooting",()=>{
 const e={id:4,x:22,y:400,behavior:'ambush'};
 moveEnemy(e,{x:-1000,y:-1000},[],60,.1,()=>.5);const home={...e.home};
 for(let i=0;i<1000;i++)moveEnemy(e,{x:-1000,y:-1000},[],60,.1,()=>.5);
 assert.deepEqual(e.home,home);assert.equal(e.x,home.x);assert.equal(e.y,home.y);
});

test("dispersal ignores player position, leaves walls, and stays inside arena", () => {
  const a={id:1,x:30,y:300,behavior:"wander"};
  const b=Object.assign({},a);
  moveEnemy(a,{x:100,y:300},[],60,0.1,()=>0.7);
  moveEnemy(b,{x:1000,y:600},[],60,0.1,()=>0.7);
  assert.deepEqual(a,b); assert.ok(a.x>30);
  for(let i=0;i<3000;i++)moveEnemy(a,{x:640,y:405},[],60,1/30,()=>0.7);
  assert.ok(a.x>=30&&a.x<=1250&&a.y>=162&&a.y<=622);
});

test("dispersal does not flee from bombs", () => {
  const a={id:2,x:500,y:400,behavior:"wander"}, b={...a};
  moveEnemy(a,{x:100,y:400},[{x:500,y:400}],60,0.1,()=>0.5);
  moveEnemy(b,{x:100,y:400},[],60,0.1,()=>0.5);
  assert.deepEqual(a,b);
});

test("result comments change at score thresholds", () => {
  const thresholds=[60000,100000,140000,180000,220000];
  thresholds.forEach(s=>assert.notDeepEqual(resultComment(s-1),resultComment(s)));
  [0,...thresholds].forEach((s,i)=>assert.deepEqual(resultComment(s),resultComment(i<thresholds.length?thresholds[i]-1:999999)));
  [0,...thresholds].forEach(s=>assert.equal(resultComment(s).length,2));
});


test("spirits spawned at edges spread across the interior instead of collecting at walls", () => {
  let seed=17; const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const spirits=Array.from({length:36},(_,i)=>({id:i+1,behavior:"wander",x:i%2?1250:30,y:180+(i%6)*80}));
  for(let frame=0;frame<1800;frame++) spirits.forEach(e=>moveEnemy(e,{x:640,y:405},[],60,1/30,random,spirits));
  const edge=spirits.filter(e=>e.x<120||e.x>1160||e.y<210||e.y>574).length;
  assert.ok(edge<=9, "at least 75% leave the edge band");
  assert.ok(new Set(spirits.map(e=>Math.floor((e.x-30)/204))).size>=5);
  assert.equal(new Set(spirits.map(e=>Math.floor((e.y-162)/154))).size,3);
});

test("each model award notifies synchronously and gated awards are never replayed", () => {
  const game=new Game(()=>0.5,60), published=[];
  game.onScoreChanged=(score,value,category)=>published.push([score,value,category]);
  game.scoringEnabled=false;game.add(100,"survival");assert.equal(game.score,0);assert.deepEqual(published,[]);
  game.scoringEnabled=true;game.add(30,"dodge");game.add(500,"blast");game.add(5000,"bonus");
  assert.deepEqual(published,[[30,30,"dodge"],[530,500,"blast"],[5530,5000,"bonus"]]);
});

test("enemy population is bounded and normal spawning stops for the final ten seconds", () => {
  const game=new Game(()=>0.4,60);
  let normalAt50;
  for(let frame=0;frame<1800;frame++) {
    game.update(1/30);
    const normal=game.enemies.filter(e=>!e.gold).length;
    assert.ok(normal<=62); assert.ok(game.enemies.length<=66);
    if(frame===1500)normalAt50=normal;
    if(frame>1500)assert.equal(normal,normalAt50);
  }
  assert.equal(game.enemies.length,66); assert.equal(game.goldSpawned,4);
  assert.ok(game.enemies.filter(e=>e.behavior==="chase").length>=18);
  assert.ok(game.enemies.filter(e=>e.behavior==="flee").length>=6);
  assert.ok(game.enemies.filter(e=>e.behavior==="ambush").length>=18);
});

test("movement recovers quickly during remaining damage invulnerability", () => {
  const game=new Game(()=>0.5,60); game.spawnClock=1000;
  game.move(1200,405);game.invincible=2.5;
  game.update(0.1);assert.equal(game.player.x,655);
  game.update(0.3);const before=game.player.x;
  game.update(0.1);assert.equal(game.player.x-before,22);
  assert.ok(game.invincible>0);
});

test("hits deduct 500 once per invulnerability period, publish immediately and clamp at zero", () => {
  const game=new Game(()=>0.5,60);game.spawnClock=1000;game.score=700;
  const published=[];game.onScoreChanged=score=>published.push(score);
  game.enemies=[{id:1,x:640,y:389,behavior:'chase'}];
  game.update(1/30);assert.equal(game.score,200);assert.deepEqual(published,[200]);
  game.update(1/30);assert.equal(game.score,200);assert.equal(game.hits,1);
  game.invincible=0;game.enemies[0].x=game.player.x;game.enemies[0].y=game.player.y-16;
  game.update(1/30);assert.equal(game.score,0);assert.deepEqual(published,[200,0]);
  assert.equal(game.breakdown.damage,-700);
  game.scoringEnabled=false;game.add(-1000,'damage');assert.equal(game.score,0);
});

test("every added link increases the multiplier and a small full chain cannot claim a flat jackpot", () => {
  let last=0;
  for(let n=1;n<=20;n++) {
    assert.ok(multiplier(n)>last);last=multiplier(n);
    const bombs=Array.from({length:n},(_,id)=>({id,x:id*5,y:0}));
    assert.equal(plan(bombs,[]).bonus,n>=15?100*n*(n-1):0);
  }
  assert.equal(plan([{x:0,y:0},{x:20,y:0}],[]).bonus,0);
  assert.equal(multiplier(20),5.75);
});

test("bomb evader flees nearby bombs and resumes dispersal without a threat",()=>{
 const {moveEnemy,distance}=require('../script/core');
 const e={id:1,x:500,y:400,behavior:'flee',roamTarget:{x:900,y:400},roamClock:10}, bomb={x:530,y:400};
 const before=distance(e,bomb);moveEnemy(e,{x:900,y:400},[bomb],40,0.1,()=>0.5,[]);assert.ok(distance(e,bomb)>before);
 for(const bombs of [[],[{x:530,y:400,exploded:true}],[{x:1000,y:400}]]) {
  const a={...e},b={...e,behavior:'wander'};moveEnemy(a,{x:900,y:400},bombs,40,0.1,()=>0.5,[]);moveEnemy(b,{x:900,y:400},bombs,40,0.1,()=>0.5,[]);assert.equal(a.x,b.x);assert.equal(a.y,b.y);
 }
});

test("cached preview matches settlement after bomb and enemy changes",()=>{
 const g=new Game(()=>0.5);
 g.bombs=Array.from({length:20},(_,id)=>({id,x:40+id*55,y:400}));
 g.enemies=Array.from({length:66},(_,id)=>({id,x:30+id*18,y:450,gold:id<4}));
 function check(){const p=g.preview(),settlement=plan(g.bombs,g.enemies);assert.equal(p.total,settlement.total);assert.equal(Object.keys(p.targeted).length,p.target);return p;}
 const first=check();assert.equal(check().edges,first.edges);
 g.enemies[0].x=1250;check();g.bombs.splice(9,1);check();g.bombs[0].y=170;check();
 g.bombs=[{id:100,x:40,y:400}];check();g.bombs=[];check();
});

test('result grades include every exact boundary and prioritize no interaction',()=>{
 const grade=require('../script/core').resultGrade;
 const boundaries=[[1,'F','G'],[30000,'E','F'],[60000,'D','E'],[100000,'C','D'],[140000,'B','C'],[180000,'A','B'],[220000,'S','A'],[250000,'SS','S']];
 for(const [score,at,below] of boundaries){assert.equal(grade(score,true),at);assert.equal(grade(score-1,true),below);assert.equal(grade(score,false),'G');}
});
test('twentieth bomb lands exactly on final frame and never after finish',()=>{
 const g=new Game(()=>.5,60);g.invincible=1000;
 for(let i=0;i<1799;i++)g.update(1/30);
 assert.equal(g.bombs.length,19);assert.equal(g.finished,false);
 g.update(1/30);assert.equal(g.bombs.length,20);assert.equal(g.finished,true);assert.equal(g.bombClock,0);
 assert.equal(g.preview().current,20);g.update(1/30);assert.equal(g.bombs.length,20);
});


test('full connection bonus requires fifteen remaining bombs in one group',()=>{
 for(const [count,bonus] of [[14,0],[15,21000],[16,24000],[20,38000]]) {
  const g=new Game(()=>.5);g.bombs=Array.from({length:count},(_,id)=>({id,x:100+id,y:400}));
  assert.equal(plan(g.bombs,[]).bonus,bonus);assert.equal(g.preview().total,bonus);
  g.bombs[g.bombs.length-1].x=1200;
  assert.equal(plan(g.bombs,[]).bonus,0);assert.equal(g.preview().total,0);
 }
});


test('contact circle is shifted 16px upward with radius 16',()=>{
 const core=require('../script/core');assert.equal(core.CONTACT_RADIUS,16);assert.equal(core.CONTACT_OFFSET_Y,-16);
 for(const [dx,dy,hit] of [[15.9,-16,true],[16,-16,false],[0,-31.9,true],[0,3,false]]) {
  const g=new Game(()=>.5,60);g.spawnClock=1000;
  g.enemies=[{id:1,x:g.player.x+dx,y:g.player.y+dy,behavior:'ambush',home:{x:g.player.x+dx,y:g.player.y+dy}}];
  g.update(0);assert.equal(g.hits,hit?1:0);
 }
});

test('bomb evasion starts below 140px and is inactive at the boundary',()=>{
 for(const [d,evades] of [[139.9,true],[140,false],[140.1,false]]) {
  const e={id:1,x:500,y:400,behavior:'flee',roamTarget:{x:900,y:400},roamClock:10};
  moveEnemy(e,{x:900,y:400},[{x:500+d,y:400}],40,.1,()=>.5,[]);
  assert.equal(e.x<500,evades);
 }
});

test('chaser approaching stationary player from below reaches offset hit circle',()=>{
 const g=new Game(()=>.5);g.spawnClock=1000;g.goldSpawned=4;
 g.enemies=[{id:1,x:640,y:460,behavior:'chase'}];
 for(let i=0;i<90;i++)g.update(1/30);
 assert.ok(g.hits>0,'must not stop on the 16px boundary at player feet');
});
