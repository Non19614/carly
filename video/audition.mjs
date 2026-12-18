import {writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const text = `You order sneakers from Instagram, pay upfront, and receive something completely different.

The seller already has your money.

But sellers face a problem too: failed deliveries and wasted dispatch costs.`;
const body = JSON.stringify({text, model_id:'eleven_multilingual_v2',voice_settings:{
  stability:0.5,similarity_boost:0.75,style:0.15,use_speaker_boost:true,speed:1.02
}});
if(process.argv[2]==='--check'){
  console.log(text.split(/\s+/).length,'words',JSON.parse(body).voice_settings);
  process.exit(0);
}
const key=process.env.ELEVENLABS_API_KEY || process.env.XI_API_KEY;
if(!key) throw Error('Missing ElevenLabs configuration');
const ids=process.argv.slice(2);
if(ids.length && (ids.length!==2 || new Set(ids).size!==2 || ids.some(id=>!/^\w{10,64}$/.test(id)))) throw Error('Expected two distinct voice IDs');
async function request(path,options={}){
  const r=await fetch('https://api.elevenlabs.io/'+path,{...options,redirect:'error',headers:{'xi-api-key':key,'Content-Type':'application/json'}});
  if(!r.ok) throw Error('ElevenLabs HTTP '+r.status);
  return r;
}
if(!ids.length){
  const {voices}=await (await request('v2/voices?page_size=100')).json();
  for(const v of voices.filter(v=>v.labels?.gender==='female')) console.log(v.name,v.voice_id,v.labels);
}
for(const [i,id] of ids.entries()){
  const file=fileURLToPath(new URL('scene1-'+ 'AB'[i]+'-'+id+'.mp3',import.meta.url));
  if(!existsSync(file)){
    const r=await request('v1/text-to-speech/'+id+'?output_format=mp3_44100_128',{method:'POST',body});
    if(!r.headers.get('content-type')?.startsWith('audio/')) throw Error('Expected audio');
    writeFileSync(file,Buffer.from(await r.arrayBuffer()),{flag:'wx'});
  }
  console.log(file,execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',file],{encoding:'utf8'}).trim(),'seconds');
}
