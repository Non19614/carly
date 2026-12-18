import {chromium} from 'playwright'
import fs from 'node:fs'
const dir='video/run-'+Date.now();fs.mkdirSync(dir);console.log(dir)
const base='https://carly-five.vercel.app', size={width:1280,height:900}
const browser=await chromium.launch({channel:'chrome'}), pages=[]
const delay=ms=>new Promise(r=>setTimeout(r,ms))
async function page(role){
 const p=await browser.newPage({viewport:size,recordVideo:{dir,size}})
 pages.push([p,role]);p.setDefaultTimeout(18000)
 await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
 let s=document.createElement('style');s.textContent='.code-box,.qr-wrap,#code-input,img[alt*="QR"],#withdraw-addr-input{filter:blur(12px)!important}';document.head.append(s)
 }))
 p.on('response',async r=>{let path=new URL(r.url()).pathname;if(path.startsWith('/api/')&&r.request().method()==='POST'){
 console.log(role,path.split('/').pop().replace(/^ord_.*/,'order'),r.status())
 try{let {order:o,payout}=await r.json();if(o)console.log(o.id,o.status,o.goodsCkb,o.depositCkb);if(payout?.txHash)console.log(payout.txHash)}catch{}
 }})
 return p
}
try{
 const s=await page('seller'),b=await page('buyer'),r=await page('rider')
 const c=await b.context().newCDPSession(b);await c.send('WebAuthn.enable');await c.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true}})
 await s.goto(base);await delay(2500)
 for(let i=0;i<2;i++){
 await s.goto(base+'/#/create');await delay(900)
 for(let [k,v] of Object.entries({sellerHandle:'@kicks_test',itemName:'Sneakers',amountCkb:'100',dispatchCost:'10'})){await s.fill('[name='+k+']',v);await delay(500)}
 await s.click('button[type=submit]');let href=await s.getAttribute('a[href^="#/pay/ord_"]','href');console.log(href)
 await delay(1900);await b.goto(base+'/'+href);await delay(2200)
 if(!i&&!await b.locator('#btn-pay-wasm').count())await b.click('#btn-setup-wasm,#btn-start-own-bg')
 await b.waitForSelector('#btn-pay-wasm',{timeout:300000});console.log('WASM ready');await delay(2000)
 await b.click('#btn-pay-wasm');await b.waitForSelector('.code-box',{timeout:45000});let code=(await b.textContent('.code-box')).trim();await delay(2200)
 let url=base+'/'+href.replace('/pay/','/seller/')
 await s.goto(url);await s.waitForSelector('#btn-dispatch');await delay(1900);await s.click('#btn-dispatch');await s.waitForFunction(()=>document.body.innerText.includes('DISPATCHED'));await delay(1800)
 await r.goto(url);await r.fill('#code-input',i?'CARLY-2222-2222-2222-2222':code);await delay(2200)
 if(i){await s.click('#btn-cancel');await s.waitForFunction(()=>document.body.innerText.includes('REFUNDED'));await delay(5000);break}
 await r.waitForSelector('#code-valid-awaiting-settle-banner');await r.click('#btn-settle');await r.waitForSelector('#handover-authorized-banner');await delay(3500)
 await s.reload();await s.fill('#withdraw-addr-input',JSON.parse(fs.readFileSync('fixtures/phase2_independent_e2e.json')).externalSellerAddr);await delay(1500);await s.click('#btn-withdraw-ckb');await s.waitForSelector('#payout-result-box',{timeout:40000});await delay(4000)
 }
}catch(e){console.log(e.name,e.message.split('\n')[0].split('https')[0]);for(let [p,role] of pages)console.log(role,await p.evaluate(()=>[...document.querySelectorAll('button,.banner,.wallet-progress-status')].map(x=>x.id||x.innerText.slice(0,65)).slice(-12)).catch(()=>[]))}
finally{for(let [p,role] of pages){let v=p.video();await p.close();await v.saveAs(dir+'/'+role+'.webm');await v.delete()}await browser.close()}
