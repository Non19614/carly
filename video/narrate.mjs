import {writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const scenes=[
  "You order sneakers from Instagram, pay upfront, and receive something completely different.\n\nThe seller already has your money.\n\nBut sellers face a problem too: failed deliveries and wasted dispatch costs.",
  "Meet Carly.\n\nA delivery-gated payment link powered by Fiber Network.\n\nYour money waits until your parcel arrives.",
  "The seller enters the product price and dispatch cost, then shares a Carly payment link through WhatsApp or Instagram.\n\nNo new marketplace. Just a safer way to complete the sale.",
  "The buyer locks payment using a Fiber wallet running directly in their browser.\n\nThe seller sees committed funds, but cannot collect the goods payment yet.\n\nOnly the buyer controls the release code.",
  "At delivery, the buyer inspects the parcel and shares their release code only if satisfied.\n\nCarly verifies the code and confirms settlement directly on Fiber.\n\nOnly then is the rider authorized to hand over the parcel.\n\nThe seller gets paid.",
  "Wrong release code? Rejected.\n\nExpired payment? Handover blocked.\n\nIf the buyer rejects the parcel, the goods payment can be refunded.\n\nThe dispatch deposit follows the agreed terms, and Carly charges no goods settlement fee.",
  "Fiber hold invoices enforce these payment conditions at the network level.\n\nCarly combines browser-based Fiber nodes, stablecoin payments, external wallet withdrawals and tamper-evident records anchored to C K B.\n\nThe protection is built into the payment itself.",
  "We're starting with Lagos social-commerce vendors who already accept crypto.\n\nCarly earns just zero point five percent on successful goods payments.\n\nNext, we'll validate the product with local merchants and prepare for commercial settlement.\n\nCarly. Your money waits until your parcel arrives."
];
const key=process.env.ELEVENLABS_API_KEY || process.env.XI_API_KEY;
if(!key) throw Error('Missing ElevenLabs configuration');
async function request(path,options={}){
  const r=await fetch('https://api.elevenlabs.io/'+path,{...options,redirect:'error',headers:{'xi-api-key':key,'Content-Type':'application/json'}});
  if(!r.ok) throw Error('ElevenLabs HTTP '+r.status);
  return r;
}
const id='hpp4J3VqNfWAUOO0d1Us';
for(const [i,text] of scenes.entries()){
  const file=fileURLToPath(new URL(i===0?'scene1-A-'+id+'.mp3':'bella-'+(i+1)+'.mp3',import.meta.url));
const body = JSON.stringify({text, model_id:'eleven_multilingual_v2',voice_settings:{
  stability:0.5,similarity_boost:0.75,style:0.15,use_speaker_boost:true,speed:1.02
}});
  if(!existsSync(file)){
    const r=await request('v1/text-to-speech/'+id+'?output_format=mp3_44100_128',{method:'POST',body});
    if(!r.headers.get('content-type')?.startsWith('audio/')) throw Error('Expected audio');
    writeFileSync(file,Buffer.from(await r.arrayBuffer()),{flag:'wx'});
  }
  console.log(file,execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',file],{encoding:'utf8'}).trim(),'seconds');
}
