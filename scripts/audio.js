// Original synthesized effects; no third-party audio assets.
const fs = require("node:fs");
fs.mkdirSync("audio", {recursive:true});
const effects = {place:[0.1,220],survival:[0.24,523],dodge:[0.18,1400],link:[0.12,740],hit:[0.16,160],tick:[0.08,510],blast:[0.35,65],bigBlast:[0.85,48],megaBlast:[1.1,36],gold:[0.36,880]};
for (const [name,[duration,freq]] of Object.entries(effects)) {
  const rate=44100, count=Math.floor(rate*duration), data=Buffer.alloc(44+count*2);
  data.write("RIFF"); data.writeUInt32LE(36+count*2,4); data.write("WAVEfmt ",8);
  data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);
  data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);
  data.write("data",36);data.writeUInt32LE(count*2,40);
  let seed=17;
  for(let i=0;i<count;i++) {
    const t=i/rate, envelope=Math.min(1,t/0.004)*Math.pow(1-i/count,2);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/4294967296*2-1;
    const wave=Math.sin(2*Math.PI*freq*t*(name==="link"?1+t*3:1-t));
    let sample = name==="blast"?noise*0.65+wave*0.35:wave;
    if(name==="bigBlast" || name==="megaBlast") {
      const bass=Math.sin(2*Math.PI*(freq*t+28*0.07*(1-Math.exp(-t/0.07))));
      const rumble=noise*Math.exp(-t*7);
      sample=bass*0.5+rumble*0.3+Math.sin(2*Math.PI*freq*2*t)*0.15;
    }
    if(name==="place") sample=wave*0.6+noise*Math.exp(-t*75)*0.3;
    if(name==="survival") sample=(Math.sin(2*Math.PI*(t<0.12?523:659)*t)+Math.sin(2*Math.PI*784*t)*0.25)*0.6;
    if(name==="dodge") sample=noise*0.45+Math.sin(2*Math.PI*(1400*t-2400*t*t))*0.3;
    if(name==="gold") sample=(Math.sin(2*Math.PI*880*t)+Math.sin(2*Math.PI*1100*t)+Math.sin(2*Math.PI*1320*t))/3;
    data.writeInt16LE(Math.round(sample*envelope*15000),44+i*2);
  }
  fs.writeFileSync("audio/"+name+".wav",data);
}
