const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');

(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage();
  let searches=0;
  await page.route('https://pixabay.com/api/?**',route=>{
   const params=new URL(route.request().url()).searchParams;
   assert.equal(params.get('key'),'test-pixabay-key');
   assert.equal(params.get('image_type'),'photo');
   searches++;
   return route.fulfill({json:{hits:[{
    id:7,user:'Studio Photographer',pageURL:'https://pixabay.com/photos/id-7/',
    largeImageURL:'https://cdn.pixabay.com/photo/7.jpg'
   }]}});
  });
  await page.route('https://cdn.pixabay.com/photo/7.jpg',route=>route.fulfill({
   path:path.join(__dirname,'../images/catalog-photo.jpg'),contentType:'image/jpeg'
  }));
  await page.goto((process.env.FREQ_TEST_URL||'http://localhost:4173/freq/')+'#studio');
  for(let pass=0;pass<2;pass++){
   await page.locator('#stock-search summary').click();
   await page.locator('#stock-key').fill('test-pexels-key');
   await page.locator('#stock-provider').selectOption('Pixabay');
   assert.equal(await page.locator('#stock-key').inputValue(),'');
   await page.locator('#stock-key').fill('test-pixabay-key');
   await page.locator('#stock-auto').click();
   await page.getByRole('link',{name:'Studio Photographer / Pixabay'}).waitFor();
   const item=await page.evaluate(()=>FreqVisuals.library[0]);
   assert.ok(item.url.startsWith('blob:'));
   assert.equal(item.credit.license,'https://pixabay.com/service/license-summary/');
   assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('test-pixabay-key')),false);
   assert.equal(searches,1);
   if(!pass)await page.reload();
  }
  console.log('Passed Pixabay photo import, provider isolation, source credits and 24-hour search cache reuse across reload.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
