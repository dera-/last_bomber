const test=require('node:test'),assert=require('node:assert/strict'),create=require('../script/audio-settings');
test('audio preferences persist across games, preserve false and serialize rapid writes',async()=>{
 let saved=null;const storage={read:async()=>saved,write:async(k,v)=>{saved=v;}};
 const audio={bgm:true,se:true},settings=create(audio,storage);await settings.load();assert.deepEqual(audio,{bgm:true,se:true});
 audio.bgm=false;settings.save();audio.se=false;await settings.save();
 const next={bgm:true,se:true};await create(next,storage).load();assert.deepEqual(next,{bgm:false,se:false});
});
test('missing malformed or unavailable storage does not block gameplay',async()=>{
 for(const saved of [null,{}, {bgm:'false',se:0}]){const audio={bgm:true,se:true};await create(audio,{read:async()=>saved}).load();assert.deepEqual(audio,{bgm:true,se:true});}
 const audio={bgm:true,se:true},settings=create(audio,{read(){throw Error('unavailable');},write(){throw Error('unavailable');}});await settings.load();audio.bgm=false;await settings.save();assert.equal(audio.bgm,false);
});
