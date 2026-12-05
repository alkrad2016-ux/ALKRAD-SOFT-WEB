import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 const url='http://localhost:8765/teem-catalog/';
 await page.goto(url);await page.locator('#offline').getByText('جاهز للعمل دون إنترنت',{exact:false}).waitFor({timeout:20000});
 await page.locator('#password').fill('fixture-password-12345');await page.locator('#unlock').click();await page.locator('#workspace').waitFor();
 await page.locator('#newCategory').fill('قسم اختبار');await page.locator('#addCategory').click();await page.waitForFunction(()=>document.querySelector('#status').textContent==='تم إضافة القسم.');
 await page.locator('#name').fill('صنف اختبار <script>');await page.locator('#cost').fill('123456.78');await page.locator('#price').fill('42');await page.locator('#currency').selectOption('USD');
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=16;c.getContext('2d').fillRect(0,0,16,16);return c.toDataURL('image/png').split(',')[1];});
 await page.locator('#photo').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await page.waitForFunction(()=>document.querySelector('#status').textContent==='الصورة جاهزة للحفظ.');
 await page.locator('#save').click();await page.waitForFunction(()=>document.querySelector('#status').textContent==='تم حفظ الصنف.');assert.match(await page.locator('#cards').innerText(),/123,456.78/);
 await page.locator('#galleryTab').click();assert.doesNotMatch(await page.locator('#cards').innerText(),/123,456.78|شراء/);assert.match(await page.locator('#cards').innerText(),/42 USD/);
 await page.evaluate(()=>{Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true});});
 const [htmlDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#exportGallery').click()]);const html=await readFile(await htmlDownload.path(),'utf8');
 assert.match(html,/42 USD/);assert.match(html,/data:image\/jpeg;base64/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/123456\.78|123,456\.78|fixture-password|<script>/);
 const [jpg]=await Promise.all([page.waitForEvent('download'),page.locator('#shareImage').click()]);assert.equal(jpg.suggestedFilename(),'Teem-catalog.jpg');const bytes=await readFile(await jpg.path());assert.equal(bytes[0],255);assert.equal(bytes[1],216);
 await page.locator('#copy').click();await page.waitForFunction(()=>document.querySelector('#status').textContent==='تم نسخ القائمة بأسعار البيع فقط.');const txt=await page.evaluate(()=>navigator.clipboard.readText());assert.match(txt,/42 USD/);assert.doesNotMatch(txt,/123456|123,456|شراء/);
 await page.locator('#adminTab').click();const [backup]=await Promise.all([page.waitForEvent('download'),page.locator('#backup').click()]);const encrypted=await readFile(await backup.path(),'utf8');assert.doesNotMatch(encrypted,/123456|صنف اختبار|fixture-password/);assert.equal(JSON.parse(encrypted).format,'TEEM-CATALOG-ENCRYPTED-1');
 await ctx.setOffline(true);await page.reload();await page.locator('#password').fill('fixture-password-12345');await page.locator('#unlock').click();await page.locator('#workspace').waitFor();assert.match(await page.locator('#cards').innerText(),/123,456.78/);
 await ctx.setOffline(false);const ctx2=await browser.newContext();const p2=await ctx2.newPage();await p2.goto(url);await p2.locator('#password').fill('fixture-password-12345');await p2.locator('#restore').setInputFiles({name:'backup.teem-backup',mimeType:'application/json',buffer:Buffer.from(encrypted)});await p2.locator('#workspace').waitFor();assert.match(await p2.locator('#cards').innerText(),/123,456.78/);
 assert.deepEqual(errors,[]);console.log('PASS: encrypted local catalogue, private price exclusion, WhatsApp list, JPEG and escaped HTML, offline reopen and backup restore with synthetic data.');
}finally{await browser.close();}
