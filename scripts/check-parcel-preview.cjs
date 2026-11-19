const { chromium }=require('../../tools/civ-atlas/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'});const page=await browser.newPage({viewport:{width:1440,height:950}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5188/mapplus/parcels/');await page.getByRole('button',{name:'整州涂色',exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('fieldset').disabled);
 await page.getByRole('button',{name:'涂色',exact:true}).click();
 const box=await page.locator('.parcel-map').boundingBox();
 for(let i=1;i<8;i++){await page.mouse.click(box.x+box.width*i/9,box.y+box.height*.42)}
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('celestian-parcel-draft-v1')||'{"owners":{}}').owners&&Object.keys(JSON.parse(localStorage.getItem('celestian-parcel-draft-v1')||'{"owners":{}}').owners).length>0);
 console.log('Painted cells',await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('celestian-parcel-draft-v1')).owners).length));
 await page.getByRole('button',{name:'撤销',exact:true}).click();await page.getByRole('button',{name:'重做',exact:true}).click();
 await page.screenshot({path:'../output/parcel-simulation-preview.png'});console.log('Browser errors',errors);await browser.close();if(errors.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
