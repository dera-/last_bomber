// Pack generated animation cells to a uniform native-size runtime atlas.
const fs=require('fs'),path=require('path');
const globalRoot=process.env.NPM_GLOBAL_ROOT || path.join(process.env.APPDATA, 'npm/node_modules');
const PNG=require(require.resolve('pngjs',{paths:[path.join(globalRoot,'@akashic/akashic-cli/node_modules/@akashic/akashic-cli-export')]})).PNG;
const root=path.resolve(__dirname,'..'),p=PNG.sync.read(fs.readFileSync(path.join(root,'artifacts/art-source/hero-animation-clean.png')));
const n=p.width*p.height,seen=new Uint8Array(n),q=new Int32Array(n);let head=0,tail=0;
function add(i){if(i<0||i>=n||seen[i])return;seen[i]=1;const o=i*4,a=p.data[o],b=p.data[o+1],c=p.data[o+2];if(Math.min(a,b,c)>150&&Math.max(a,b,c)-Math.min(a,b,c)<24){p.data[o+3]=0;q[tail++]=i;}}
for(let x=0;x<p.width;x++){add(x);add((p.height-1)*p.width+x);}for(let y=0;y<p.height;y++){add(y*p.width);add(y*p.width+p.width-1);}
while(head<tail){const i=q[head++];if(i%p.width)add(i-1);if(i%p.width<p.width-1)add(i+1);add(i-p.width);add(i+p.width);}
const frames=[];let maxW=0,maxH=0;
for(let row=0;row<3;row++)for(let col=0;col<4;col++){
 const left=Math.round(col*p.width/4),right=Math.round((col+1)*p.width/4),top=Math.round(row*p.height/3),bottom=Math.round((row+1)*p.height/3);
 let x0=right,x1=left,y0=bottom,y1=top;
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)if(p.data[(y*p.width+x)*4+3]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 frames.push({x0,x1,y0,y1});maxW=Math.max(maxW,x1-x0+1);maxH=Math.max(maxH,y1-y0+1);
}
const scale=Math.min(88/maxW,120/maxH),out=new PNG({width:384,height:384});
frames.forEach((f,i)=>{for(let y=0;y<128;y++)for(let x=0;x<96;x++){
 const sx=Math.floor((x-48)/scale+(f.x0+f.x1+1)/2),sy=Math.floor((y-124)/scale+f.y1+1);
 if(sx<f.x0||sx>f.x1||sy<f.y0||sy>f.y1)continue;
 const target=(((Math.floor(i/4)*128+y)*384)+(i%4)*96+x)*4,source=(sy*p.width+sx)*4;p.data.copy(out.data,target,source,source+4);
}});
for(let i=0;i<out.data.length;i+=4)if(!out.data[i+3]){out.data[i]=out.data[i+1]=out.data[i+2]=0;}
fs.writeFileSync(path.join(root,'image/hero-animation.png'),PNG.sync.write(out));
console.log('Packed 12 frames, common scale',scale,'native atlas 384x384');
