// Isolated visual QA fixture. Never changes or ships with the production game.
const fs=require("node:fs"), path=require("node:path");
const root=path.resolve(__dirname,".."), target=path.join(root,"artifacts/effects-preview");
fs.mkdirSync(path.join(target,"script"),{recursive:true});
fs.cpSync(path.join(root,"audio"),path.join(target,"audio"),{recursive:true});
fs.cpSync(path.join(root,"image"),path.join(target,"image"),{recursive:true});
for(const file of fs.readdirSync(path.join(root,"script")).filter(file=>file.endsWith(".js"))) fs.copyFileSync(path.join(root,"script",file),path.join(target,"script",file));
fs.mkdirSync(path.join(target,"fonts"),{recursive:true});
fs.copyFileSync(path.join(root,"fonts/OFL.txt"),path.join(target,"fonts/OFL.txt"));
const manifest=JSON.parse(fs.readFileSync(path.join(root,"game.json"),"utf8"));
manifest.main="./script/preview.js";
manifest.assets.preview={type:"script",path:"script/preview.js",global:true};
fs.writeFileSync(path.join(target,"game.json"),JSON.stringify(manifest,null,2));
fs.writeFileSync(path.join(target,"script/preview.js"),`
var core=require("./core"), main=require("./main"), Original=core.Game;
core.Game=function(random,duration){
  var state=new Original(random,duration);
  state.time=58; state.best=20; state.spawnClock=1000; state.goldSpawned=4;
  state.invincible=1000; state.bombClock=0; state.survivalStep=5;
  state.bombs=Array.from({length:20},function(_,i){return {id:i+1,x:220+(i%10)*85,y:365+Math.floor(i/10)*100};});
  state.enemies=Array.from({length:36},function(_,i){return {id:100+i,x:220+(i%12)*70,y:350+Math.floor(i/12)*55,gold:i%9===0};});
  state.id=200; return state;
};
module.exports=main;
`);
console.log("Effects fixture: akashic serve artifacts/effects-preview -p 3302 -B");
