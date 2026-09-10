// Repeatable input paths compare tuning; these are simulations, not human playtests.
const core = require('../script/core');
function rng(seed) { return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296); }
function run(model, seed, mode) {
  const game = new model.Game(rng(seed),60);
  for (let frame=0;frame<1800;frame++) {
    const time=frame/30;
    if (mode==='escape') game.move(640+480*Math.sin(time/3),405+180*Math.cos(time/3));
    if (mode==='chain') game.move(640+260*Math.sin(time/6),405+130*Math.cos(time/6));
    if (mode==='careful' && frame%6===0) {
      let best, bestCost=Infinity;
      for(let i=0;i<24;i++) {
        const angle=i*Math.PI/12;
        const p={x:game.player.x+Math.cos(angle)*90,y:game.player.y+Math.sin(angle)*90};
        if(p.x<90||p.x>1190||p.y<200||p.y>584)continue;
        let cost=0;
        for(const enemy of game.enemies) {
          for(let step=1;step<=3;step++) {
            const point={x:game.player.x+(p.x-game.player.x)*step/3,y:game.player.y+(p.y-game.player.y)*step/3};
            cost+=Math.pow(Math.max(0,95-model.distance(point,enemy)),2);
          }
        }
        const nearest=Math.min(...game.bombs.map(b=>model.distance(p,b)));
        if(game.bombs.length)cost+=Math.pow(Math.max(0,nearest-120),2)*0.8;
        cost+=model.distance(p,{x:640+350*Math.sin(time/10),y:405+120*Math.cos(time/10)});
        if(cost<bestCost){bestCost=cost;best=p;}
      }
      if(best)game.move(best.x,best.y);
    }
    game.update(1/30);
    game.events.length=0;
  }
  const result=model.plan(game.bombs,game.enemies);
  return {enemies:game.enemies.length,hits:game.hits,chain:result.groups[0]?.length||0,score:game.score+result.total,
    edge:game.enemies.filter(e=>e.x<120||e.x>1160||e.y<210||e.y>574).length};
}
function report(model) {
  return ['idle','escape','chain','careful'].map(mode=>{
    const runs=Array.from({length:12},(_,i)=>run(model,i+1,mode));
    const mean=key=>Math.round(runs.reduce((s,r)=>s+r[key],0)/runs.length*10)/10;
    return {mode,enemies:mean('enemies'),hits:mean('hits'),chain:mean('chain'),edge:mean('edge'),
      meanScore:mean('score'),minScore:Math.min(...runs.map(r=>r.score)),maxScore:Math.max(...runs.map(r=>r.score))};
  });
}
if(require.main===module) {
  if(process.argv[2]) console.log('Before',report(require(require('path').resolve(process.argv[2]))));
  console.log('Current',report(core));
}
module.exports={run,report};
