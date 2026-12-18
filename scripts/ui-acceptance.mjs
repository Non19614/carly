import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.CARLY_WEB_URL||'http://127.0.0.1:4183';
const axe=fs.readFileSync('node_modules/axe-core/axe.min.js','utf8');
const report={recordedAt:new Date().toISOString(),base,mode:'REAL_CHROME_PUBLIC_TESTNET_API',checks:{},accessibility:[]};
const browser=await chromium.launch({channel:'chrome',headless:true});
const req=async(route,body,token)=>{const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{'X-Carly-Seller-Token':token}:{})},body:JSON.stringify(body)});const j=await r.json();assert.ok(r.ok,JSON.stringify(j));return j;};
try{
 const seller=await browser.newPage({viewport:{width:375,height:667}});
 async function create(){await seller.goto(base+'/#/',{waitUntil:'networkidle'});await seller.goto(base+'/#/create',{waitUntil:'networkidle'});await seller.waitForFunction(()=>document.querySelector('#seller-id-label')?.textContent?.length===32);await seller.fill('#create-item-name','UI acceptance parcel');await seller.fill('#create-amount','5');await seller.fill('#create-dispatch-cost','0');const response=seller.waitForResponse(r=>r.url().endsWith('/api/orders')&&r.request().method()==='POST');await seller.click('button[type="submit"]');const data=await(await response).json();assert.ok(data.order);return data;}
 const made=await create();report.checks.uiCreate=true;
 const buyer=await browser.newPage({viewport:{width:375,height:667}});await buyer.goto(base+'/#/pay/'+made.order.id,{waitUntil:'networkidle'});await buyer.click('#btn-pay-demo');await buyer.waitForFunction(()=>document.body.innerText.includes('LOCKED'));report.checks.demoLock=true;
 const code=await buyer.evaluate(id=>JSON.parse(localStorage.getItem('carly_secret_'+id)).deliveryCode,made.order.id);
 const issued=await req('/api/orders/'+made.order.id+'/rider-link',{},made.sellerToken);
 const rider=await browser.newPage({viewport:{width:375,height:667}});await rider.goto(base+'/#/rider/'+made.order.id+'#rt='+issued.riderToken,{waitUntil:'networkidle'});
 const sellerOrder=await browser.newPage({viewport:{width:375,height:667}});await sellerOrder.goto(base+'/#/seller/'+made.order.id+'#st='+made.sellerToken,{waitUntil:'networkidle'});
 for(const [name,page] of [['rider-locked',rider],['seller-locked',sellerOrder]]){await page.screenshot({path:'docs/ui_after/'+name+'-375.png',fullPage:true});await page.addScriptTag({content:axe});const violations=await page.evaluate(async()=> (await window.axe.run()).violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)})));report.accessibility.push({name,violations});}
 await rider.fill('#rider-code-input',code);await rider.click('#btn-rider-confirm');await rider.waitForFunction(()=>document.querySelector('#rider-big-status')?.innerText.includes('SAFE TO HAND OVER'));report.checks.riderVerifySettle=true;
 const second=await create();await buyer.goto(base+'/#/pay/'+second.order.id,{waitUntil:'networkidle'});await buyer.click('#btn-pay-demo');await buyer.waitForFunction(()=>document.body.innerText.includes('LOCKED'));buyer.on('dialog',d=>d.accept());await buyer.click('#btn-pre-cancel');await buyer.waitForFunction(()=>/REFUNDED|CANCELLED/.test(document.body.innerText));report.checks.cancelRefund=true;
 for(const route of ['/create','/pay/'+second.order.id,'/seller','/how-it-works','/verify','/selftest']){await seller.goto(base+'/#'+route,{waitUntil:'networkidle'});await seller.addScriptTag({content:axe});const violations=await seller.evaluate(async()=> (await window.axe.run()).violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)})));report.accessibility.push({name:route.startsWith('/pay/')?'buyer-refunded':route,violations});}
 assert.equal(report.accessibility.reduce((n,r)=>n+r.violations.length,0),0,JSON.stringify(report.accessibility));report.pass=true;
}catch(e){report.pass=false;report.error=e.stack;process.exitCode=1;}finally{await browser.close();fs.writeFileSync('fixtures/ui_acceptance.json',JSON.stringify(report,null,2));console.log(report);}
