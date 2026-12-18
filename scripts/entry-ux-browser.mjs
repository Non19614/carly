import fs from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.CARLY_WEB_URL || 'http://127.0.0.1:4199';
const browser = await chromium.launch({channel:'chrome',headless:true});
const report={recordedAt:new Date().toISOString(),base,mode:process.env.CARLY_WEB_URL ? "LIVE_PRODUCT_ENTRY" : "MOCKED_HUB_HEALTH_REAL_LOCAL_ORDER_API",pass:false};
try {
 const page=await browser.newPage();let dialogs=0;
 if (!process.env.CARLY_WEB_URL) await page.route('**/api/health',route=>route.fulfill({json:{ok:true,hubOnline:true,network:'ckb-testnet',replayFallback:false}}));
 page.on('dialog',async d=>{dialogs++;await d.dismiss();});
 await page.goto(base,{waitUntil:'networkidle'});
 await page.click('#btn-try-test-order');
 await page.waitForURL('**/#/pay/ord_*');
 report.testOrderCreated=true;
 await page.goto(base+'/#/create',{waitUntil:'networkidle'});
 await page.waitForFunction(()=>document.querySelector('#seller-id-label')?.textContent?.length===32);
 const id=await page.locator('#seller-id-label').textContent();
 await page.reload({waitUntil:'networkidle'});
 await page.waitForFunction(id=>document.querySelector('#seller-id-label')?.textContent===id,id);
 report.identitySurvivesReload=true;
 if(await page.getByText('Seller account',{exact:true}).count())await page.getByText('Seller account',{exact:true}).click();
 const download=page.waitForEvent('download');await page.click('#btn-export-seller-key');
 await download;
 assert.equal(await page.locator('input[aria-label="Seller recovery code"]').count(),1);
 report.optionalBackupDownloads=true;
 report.noBlockingDialogs=dialogs===0;assert.equal(dialogs,0);
 report.pass=true;
} catch(e){report.error=e.stack;process.exitCode=1;}
finally{await browser.close();fs.writeFileSync(process.env.CARLY_BROWSER_OUT || 'fixtures/entry_ux_browser.json',JSON.stringify(report,null,2)+'\n');console.log(report);}
