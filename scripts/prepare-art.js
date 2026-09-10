const fs=require('fs'),path=require('path');
const globalRoot=process.env.NPM_GLOBAL_ROOT || path.join(process.env.APPDATA, 'npm/node_modules');
const PNG=require(require.resolve('pngjs',{paths:[path.join(globalRoot,'@akashic/akashic-cli/node_modules/@akashic/akashic-cli-export')]})).PNG;
const root=path.resolve(__dirname,'..');
const files={ghost:['ec17364b-d8ee-446d-a148-e169613e7c4b',48,56],goldGhost:['3ed99005-c5aa-41b3-9fd0-f21c99fbb3e7',56,64],sealBomb:['24729a4f-39f5-4d08-992e-87dcd20fc4ea',32,40],purify:['c1a2c9c2-b85d-413d-968f-c28815f82126',256,256],ruins:['6c33dae1-1058-409a-8d5b-0472faa2c009',1232,504]};
fs.mkdirSync(path.join(root,'image'),{recursive:true});fs.mkdirSync(path.join(root,'artifacts/art-source'),{recursive:true});
for(const [name,[id,w,h]] of Object.entries(files)){
 const source=path.join(root,'artifacts/art-source',name+'.png');
 const p=PNG.sync.read(fs.readFileSync(source)),n=p.width*p.height;
 // Remove the generated neutral matte before runtime texture packing. Preserve enclosed costume whites.
 if(name!=='ruins'){
  const seen=new Uint8Array(n),q=new Int32Array(n);let head=0,tail=0;
  function add(i){if(i<0||i>=n||seen[i])return;seen[i]=1;let o=i*4,a=p.data[o],b=p.data[o+1],c=p.data[o+2];if(Math.min(a,b,c)>180&&Math.max(a,b,c)-Math.min(a,b,c)<24){p.data[o+3]=0;q[tail++]=i;}}
  for(let x=0;x<p.width;x++){add(x);add((p.height-1)*p.width+x);}for(let y=0;y<p.height;y++){add(y*p.width);add(y*p.width+p.width-1);}
  if(name==='purify') add(Math.floor(p.height/2)*p.width+Math.floor(p.width/2));
  while(head<tail){const i=q[head++];if(i%p.width)add(i-1);if(i%p.width<p.width-1)add(i+1);add(i-p.width);add(i+p.width);}
 }
 let x0=p.width,y0=p.height,x1=0,y1=0;for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++)if(p.data[(y*p.width+x)*4+3]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 const out=new PNG({width:w,height:h});let scale=Math.min((w-2)/(x1-x0+1),(h-2)/(y1-y0+1));if(name==='ruins')scale=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const sx=scale?Math.floor((x-w/2)/scale+(x0+x1+1)/2):Math.floor(x*p.width/w),sy=scale?Math.floor((y-h/2)/scale+(y0+y1+1)/2):Math.floor(y*p.height/h);
 if(sx>=x0&&sx<=x1&&sy>=y0&&sy<=y1)p.data.copy(out.data,(y*w+x)*4,(sy*p.width+sx)*4,(sy*p.width+sx)*4+4);
 }fs.writeFileSync(path.join(root,'image',name+'.png'),PNG.sync.write(out));
}
const manifest=JSON.parse(fs.readFileSync(path.join(root,'game.json')));for(const [name,[,width,height]] of Object.entries(files))manifest.assets[name]={type:'image',path:'image/'+name+'.png',width,height};fs.writeFileSync(path.join(root,'game.json'),JSON.stringify(manifest,null,2)+'\n');
