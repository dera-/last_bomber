"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const main=require('../script/main'),core=require('../script/core'),manifest=require('../game.json');
function harness(t,options={}) {
  const original=core.Game;let state,active,pending,frame=0,value=0;
  const scenes=[],sounds=[],writes=[],lines=[],surfaces=[];
  class Trigger {constructor(){this.handlers=[];}add(fn){this.handlers.push(fn);}fire(e){this.handlers.slice().forEach(fn=>fn(e));}}
  class Entity {
    constructor(p){Object.assign(this,p);this.children=[];this.onPointDown=new Trigger();this.onPointMove=new Trigger();this.onPointUp=new Trigger();}
    append(e){assert.equal(e.scene,this instanceof Scene?this:this.scene);this.children.push(e);}
    hide(){this.hidden=true;}show(){this.hidden=false;}
    modified(){assert.ok(!this.scene.destroyed,'do not update destroyed scene');}invalidate(){this.modified();}
  }
  class Scene extends Entity {
    constructor(p){super(p);this.onStateChange=new Trigger();this.onLoad=new Trigger();this.onUpdate=new Trigger();this.onPointDownCapture=new Trigger();this.destroyed=false;
      this.kind=p.assetIds.includes('place')?'play':p.assetIds.includes('heroAnimation')?'intro':'result';
      this.asset={getImageById:id=>{assert.ok(p.assetIds.includes(id));const im=manifest.assets[id];return {width:im.width,height:im.height,asSurface:()=>({id})};},getAudioById:id=>{assert.ok(p.assetIds.includes(id));return {play:()=>{const entry={id,frame};sounds.push(entry);return {changeVolume(volume){entry.volume=volume;},stop(){sounds.push({id,frame,stopped:true});}};}};}};
    }
  }
  function load(s){active=s;scenes.push(s);s.onLoad.fire();}
  function flush(){if(pending){active.onStateChange.fire("before-destroyed");active.destroyed=true;const next=pending;pending=null;load(next);}}
  function visit(e,fn){fn(e);e.children.forEach(c=>visit(c,fn));}
  function find(fn){let found;visit(active,e=>{if(fn(e))found=e;});return found;}
  global.g={Scene,E:Entity,Label:Entity,FilledRect:Entity,BitmapFont:Entity,game:{resourceFactory:{createSurface(width,height){const surface={width,height,fills:0,destroyed:false,renderer(){return {begin(){},end(){},save(){},restore(){},transform(){},fillRect(){surface.fills++;}};},destroy(){this.destroyed=true;}};surfaces.push(surface);return surface;}},fps:30,vars:{},random:{generate:()=>0.6},pushScene:load,replaceScene:s=>{assert.ok(!pending);pending=s;}}};
  core.Game=function(random,duration){state=new original(random,duration);if(options.largeChain){state.spawnClock=1000;state.invincible=1000;state.goldSpawned=4;state.enemies=[{id:9999,x:640,y:405,gold:true}];}return state;};
  t.after(()=>{core.Game=original;delete global.g;});
  main({sessionParameter:{totalTimeLimit:options.limit||95}});
  Object.defineProperty(g.game.vars.gameState,'score',{get:()=>value,set:v=>{value=v;writes.push({value:v,frame,modelScore:state&&state.score});},configurable:true});
  const renderer={drawImage(surface,sx,sy,w,h){const im=surface.id?manifest.assets[surface.id]:surface;assert.ok(!surface.destroyed);assert.ok(sx>=0&&sy>=0&&sx+w<=im.width&&sy+h<=im.height);},opacity(){},fillRect(x,y,w,h,color){if(h===3&&y===-1.5)lines.push(color);},save(){},restore(){},transform(){}};
  function render(e){if(e.hidden)return;if(e.fontSize){assert.ok(e.fontSize>=24);for(const c of e.text)assert.ok(e.font.glyphInfo.map[c.codePointAt(0)],"missing glyph: "+c);}if(e.renderSelf)e.renderSelf(renderer);e.children.forEach(render);}
  function tick(n=1){for(let i=0;i<n;i++){frame++;active.onUpdate.fire();flush();if(frame%10===0)render(active);}}
  function point(entity){active.onPointDownCapture.fire({point:{x:640,y:405}});if(entity)entity.onPointDown.fire({point:{x:640,y:405}});flush();}
  return {tick,point,find,scenes,sounds,writes,lines,surfaces,get state(){return state;},get scene(){return active;},get score(){return value;},get frame(){return frame;},start(){point(find(e=>e.touchable&&e.children.some(c=>c.text==='ゲーム開始')));}};
}

test('automatic start uses three isolated scenes and untouched player stays at zero through results',t=>{
  const h=harness(t,{largeChain:true});h.tick(449);assert.equal(h.scene.kind,'intro');assert.equal(h.state,undefined);
  h.tick(2);assert.equal(h.scene.kind,'play');assert.ok(h.scenes[0].destroyed);
  h.tick(84*30-h.frame);assert.equal(h.scene.kind,'result');assert.deepEqual(h.scenes.map(s=>s.kind),['intro','play','result']);
  assert.ok(h.scenes[1].destroyed);assert.equal(h.state.score,0);assert.equal(h.score,0);assert.equal(h.writes.length,0);
  assert.ok(h.find(e=>e.text==='0 pt'));assert.ok(h.find(e=>typeof e.text==='string'&&e.text.startsWith('除霊 0体  /')));assert.ok(h.find(e=>e.text==='今回は未操作のため、スコアは0点よ。'));
  assert.equal(h.find(e=>e.text==='残り時間'),undefined,'no gameplay HUD in result scene');
  h.point();h.tick(300);assert.equal(h.score,0,'result clicks cannot claim missed points');
});

test('start-button PointDown enables scoring and full-chain settlement publishes before deadline',t=>{
  const h=harness(t,{largeChain:true});h.tick(30);h.start();assert.equal(h.scene.kind,'play');
  h.tick(84*30-h.frame);assert.equal(h.scene.kind,'result');assert.equal(h.score,54975);
  assert.equal(h.state.score,h.score);assert.equal(h.sounds.filter(s=>s.id==='megaBlast').length,2);
  assert.equal(h.find(e=>typeof e.text==='string'&&/連鎖達成！|金色の悪霊を/.test(e.text)),undefined);assert.ok(h.find(e=>e.text===core.resultComment(h.score)[0]));
  for(const text of ["被弾", "途中 ", "全爆弾接続ボーナス"]) assert.ok(h.find(e=>typeof e.text==="string"&&e.text.includes(text)));
  assert.ok(h.find(e=>e.text===core.resultComment(h.score)[1]));
  assert.ok(h.writes.every(w=>w.value===w.modelScore),'publish exactly at model changes');
  assert.ok(h.writes.some(w=>w.value===4370+3980),'mid-game score is already published before blasts');
  const score=h.score;h.tick(300);assert.equal(h.score,score);
});

test('late PointDown enables only future awards, and several same-frame awards publish individually',t=>{
  const h=harness(t,{largeChain:true});h.tick(451+365);assert.equal(h.scene.kind,'play');assert.ok(h.state.best>=4);assert.equal(h.score,0);
  const board=h.find(e=>e.touchable);board.onPointMove.fire({point:{x:640,y:405},startDelta:{x:0,y:0}});h.tick();assert.equal(h.state.scoringEnabled,false);
  h.point(board);assert.equal(h.score,0,'do not retroactively award unattended play');
  h.state.add(30,'dodge');assert.equal(h.score,30,'interrupt immediately after award');
  h.state.add(100,'survival');assert.equal(h.score,130);
  assert.deepEqual(h.writes.slice(-2).map(w=>[w.frame,w.value]),[[h.frame,30],[h.frame,130]]);
  h.tick();assert.equal(h.score,130);
});

test('a PointDown on the intro background counts, without skipping its timer',t=>{
  const h=harness(t,{largeChain:true});h.point();assert.equal(h.scene.kind,'intro');h.tick(451+35);assert.equal(h.scene.kind,'play');assert.equal(h.state.scoringEnabled,true);
  h.state.add(50,'chain');assert.equal(h.score,50);
});

test('short host session reserves scene transition and settlement time',t=>{
  const h=harness(t,{limit:20});h.tick(19*30);assert.equal(h.scene.kind,'result');assert.equal(h.score,0);
});

test('placement, chain, survival and dodge have separate sound assets',t=>{
  const h=harness(t);h.start();h.state.bombClock=2;
  h.state.update=function(){this.bombClock=0;this.add(50,'chain');this.add(100,'survival');this.add(30,'dodge');};
  h.tick();assert.deepEqual(h.sounds.filter(s=>s.id!=='gameBgm'&&s.id!=='titleBgm').map(s=>s.id),['place','link','survival','dodge']);assert.equal(h.score,180);
});

test('BGM stops before explosion and result ME plays once',t=>{
  const h=harness(t,{largeChain:true});h.start();
  assert.equal(h.sounds.filter(s=>s.id==='gameBgm'&&!s.stopped).length,1);
  h.tick(84*30);assert.equal(h.scene.kind,'result');
  const stop=h.sounds.find(s=>s.id==='gameBgm'&&s.stopped);
  const blast=h.sounds.find(s=>s.id==='megaBlast');assert.ok(stop.frame<blast.frame);
  assert.equal(h.sounds.filter(s=>s.id==='resultMe'&&!s.stopped).length,1);
  h.tick(300);assert.equal(h.sounds.filter(s=>s.id==='resultMe'&&!s.stopped).length,1);
});

 test('connection lines use each connected group size at tier boundaries',t=>{
  const h=harness(t);h.start();h.state.update=function(){};
  for(const sizes of [[2,6,10],[5,9,10]]) {
   h.state.bombs=sizes.flatMap((size,row)=>Array.from({length:size},(_,i)=>({id:row*20+i,x:100+i*10,y:180+row*200})));
   h.lines.length=0;h.tick(10);
   assert.deepEqual([...new Set(h.lines)].sort(),['#78dce8','#c4a1ff','#ffe17b'].sort());
  }
 });

test('result chain count uses largest final group, not historical record',t=>{
 const h=harness(t,{largeChain:true});h.start();
 h.state.best=20;h.state.bombs=[{id:101,x:100,y:300},{id:102,x:150,y:300},{id:103,x:600,y:300}];
 h.state.update=function(){this.finished=true;};h.tick(240);
 assert.equal(h.scene.kind,'result');
 assert.ok(h.find(e=>typeof e.text==='string'&&e.text.includes('最大連鎖 2')));
 assert.equal(h.find(e=>typeof e.text==='string'&&e.text.includes('最大連鎖 20')),undefined);
});


test('audio switches persist, mute music immediately and suppress SE and result ME',t=>{
 const h=harness(t,{largeChain:true});
 const button=text=>h.find(e=>e.touchable&&e.children.some(c=>c.text===text));
 const titleMusic=h.sounds.find(s=>s.id==='titleBgm');assert.equal(titleMusic.volume,.14);
 h.point(button('BGM ON'));assert.equal(titleMusic.volume,0);
 h.point(button('BGM OFF'));assert.equal(titleMusic.volume,.14);
 h.point(button('BGM ON'));h.point(button('SE ON'));h.start();
 assert.equal(titleMusic.volume,0);assert.ok(h.sounds.some(s=>s.id==='titleBgm'&&s.stopped));
 assert.ok(button('BGM OFF'));assert.ok(button('SE OFF'));
 const music=h.sounds.find(s=>s.id==='gameBgm');assert.equal(music.volume,0);
 const destination={...h.state.destination};h.point(button('BGM OFF'));assert.equal(music.volume,.14);assert.deepEqual(h.state.destination,destination);
 h.tick(100);assert.equal(h.sounds.filter(s=>s.id==='place').length,0);
 h.point(button('SE OFF'));h.tick(90);assert.ok(h.sounds.some(s=>s.id==='place'&&!s.stopped));
 h.point(button('SE ON'));assert.ok(h.sounds.some(s=>s.id==='place'&&s.stopped));
 h.tick(2400);assert.equal(h.scene.kind,'result');assert.equal(h.sounds.filter(s=>s.id==='resultMe').length,0);
});

test('relative dragging ignores touch position, stops on release and displays current chain',t=>{
 const h=harness(t,{largeChain:true});h.start();const board=h.find(e=>e.touchable&&e.renderSelf);
 const start={...h.state.player};board.onPointDown.fire({pointerId:1,point:{x:50,y:200}});assert.deepEqual(h.state.destination,start);
 board.onPointMove.fire({pointerId:1,startDelta:{x:90,y:-30}});assert.deepEqual(h.state.destination,{x:start.x+90,y:start.y-30});
 h.tick();board.onPointUp.fire({pointerId:1});assert.deepEqual(h.state.destination,h.state.player);
 board.onPointDown.fire({pointerId:2,point:{x:1100,y:600}});const origin={...h.state.player};board.onPointMove.fire({pointerId:2,startDelta:{x:-20,y:10}});assert.deepEqual(h.state.destination,{x:origin.x-20,y:origin.y+10});
 h.state.best=20;h.state.bombs=[{id:100,x:100,y:300},{id:101,x:150,y:300}];h.tick();assert.ok(h.find(e=>e.x===355&&e.y===40&&e.text==='2'));
 h.tick(2400);assert.equal(h.find(e=>typeof e.text==='string'&&e.text.includes('加算 ')),undefined);assert.ok(h.find(e=>typeof e.text==='string'&&/^途中 .* pt  爆破 .* pt$/.test(e.text)));
});

test('95 second session retains 60 second gameplay and automatic bonus text',t=>{
 assert.equal(manifest.environment.nicolive.preferredSessionParameters.totalTimeLimit,95);
 const h=harness(t,{limit:95,largeChain:true});h.tick(451);assert.equal(h.scene.kind,'play');assert.equal(h.state.duration,60);
 h.point();h.tick(300);assert.ok(h.find(e=>typeof e.text==='string'&&e.text.startsWith('自動獲得ボーナス')));
 h.tick(95*30-h.frame);assert.equal(h.scene.kind,'result');
});

test('fixed ring surfaces are prepared once and released on scene transitions',t=>{
 const h=harness(t,{largeChain:true});assert.equal(h.surfaces.length,4);h.start();assert.ok(h.surfaces.slice(0,4).every(s=>s.destroyed));
 h.tick(300);assert.equal(h.surfaces.length,8);assert.ok(h.surfaces.every(s=>s.fills===32));
 h.tick(2400);assert.equal(h.scene.kind,'result');assert.ok(h.surfaces.slice(0,8).every(s=>s.destroyed));
});

test('intro emphasizes delayed detonation and first-ten-second guides follow actual events',t=>{
 const h=harness(t,{largeChain:true});assert.ok(h.find(e=>e.text==='60秒後に一斉爆破するわ！'&&e.fontSize===54));
 for(const text of ['1. 回避','2. 接続','3. 一斉爆破！'])assert.ok(h.find(e=>e.text===text));
 h.start();assert.ok(h.find(e=>e.text==='一斉起爆まで'));assert.ok(h.find(e=>e.text==='爆破予想'));
 const guide=()=>h.find(e=>e.x===430&&e.y===146);
 assert.equal(guide().text,'悪霊を避けながら動こう！');h.tick(90);assert.equal(guide().text,'爆弾は3秒ごとに自動設置');assert.ok(!guide().hidden);
 h.tick(90);assert.equal(guide().text,'爆弾をつないで大連鎖！');assert.ok(!guide().hidden);
 assert.ok(h.find(e=>typeof e.text==='string'&&e.text.startsWith('爆弾 2 / 20  接続 2')));
 h.tick(121);assert.ok(guide().hidden);
});
test('initial guide does not announce a connection when bombs are separated',t=>{
 const h=harness(t,{largeChain:true});h.start();h.tick(90);h.state.player.x=100;h.state.destination.x=100;h.tick(90);
 assert.equal(h.state.preview().current,1);assert.notEqual(h.find(e=>e.x===430&&e.y===146).text,'爆弾をつないで大連鎖！');
});

test('detonation HUD reaches zero at time limit and remains zero at FIRE',t=>{
 const h=harness(t,{largeChain:true});h.start();h.tick(1799);
 assert.ok(h.find(e=>e.x===1050&&e.y===40&&e.text==='1'));
 h.tick();assert.ok(h.find(e=>e.x===1050&&e.y===40&&e.text==='0'));
 h.tick(36);assert.ok(h.find(e=>e.text==='FIRE!'));assert.ok(h.find(e=>e.x===1050&&e.y===40&&e.text==='0'));
});
