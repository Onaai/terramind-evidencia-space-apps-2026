import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const catalog=JSON.parse(readFileSync('out/market.json'));
test.beforeEach(async({page})=>{
 await page.route('**/*',r=>r.request().url().includes('127.0.0.1')?r.continue():r.abort());
 await page.route('**/api/santafe**',r=>r.abort());
 await page.route('**/api/market',r=>r.fulfill({json:catalog.map(x=>({...x,checked:new Date().toISOString()}))}));
 await page.route('**/api/desk',r=>{
  const b=r.request().postDataJSON();
  const result={status:{mail:false,pay:false},request:{id:'1'.repeat(32),token:'2'.repeat(64)},study:{ok:true},withdraw:{ok:true},track:{province:'06',ids:['10221414'],state:'requested'}};
  return r.fulfill({json:result[b.action]||{}});
 });
});
test('Santa Fe · enlace directo, imagen de IDESF y medición manual',async({page})=>{
 await page.route('https://www.santafe.gob.ar/idesf/geowebcache/service/wmts**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><path d="M0 0L256 256" stroke="green"/></svg>'}));
 await page.goto('/invertir#santafe');
 await expect(page.locator('#region')).toHaveValue('82');
 await expect(page.locator('#scit')).toContainText('Parcelario de referencia');
 await expect(page.locator('#map img[src*="buscadorParcelas"]').first()).toBeVisible();
 await page.selectOption('#region','06');
 await expect(page.locator('#map img[src*="buscadorParcelas"]')).toHaveCount(0);
});
test('Mercado · filtro, guardados, simulación, coordenadas y presupuesto',async({page})=>{
 await page.route('**/api/cadastre**',r=>r.fulfill({json:{agency:'ARBA',code:'TEST',shape:[[[[-59.13,-35.23],[-59.11,-35.23],[-59.11,-35.22],[-59.13,-35.23]]]]}}));
 await page.goto('/invertir');
 await expect(page.locator('.offer')).toHaveCount(catalog.filter(x=>x.status==='listed').length);
 await page.selectOption('#province','06');
 await page.click('[data-id="10221414"]');
 await expect(page.locator('#detail')).toContainText('400.000');
 await page.click('#save');await page.click('#favorites');await expect(page.locator('.offer')).toHaveCount(1);
 await page.click('#detail summary');
 await page.fill('[name=rent]','500');await page.fill('[name=target]','3');await page.click('#sim button');
 await expect(page.locator('#result')).toContainText('2,5%');
 await page.fill('[name=lat]','-35.223');await page.fill('[name=lon]','-59.121');await page.click('#locate button');
 await expect(page.locator('#parcel')).toContainText('ARBA');
 await page.click('#request');await page.fill('[name=email]','test@example.com');
 await page.selectOption('[name=role]','buyer');await page.check('#quote input[type=checkbox]');await page.click('#quote button');
 await page.click('#track');await page.click('#q0');await expect(page.locator('#modal')).toContainText('Pendiente de cotización');
});
test('English · pilot, withdrawal, theme and visual cadastral layer',async({page})=>{
 await page.goto('/en#study');await page.click('#try');
 await page.click('#theme');await expect(page.locator('html')).toHaveClass('dark');
 await page.selectOption('#province','82');await expect(page.locator('#hint')).toContainText('Zoom');
 await page.click('#draw');
 for(const [x,y] of [[75,80],[125,80],[125,125]])await page.locator('#map').click({position:{x,y}});
 await page.click('#finish');await expect(page.locator('#parcel')).toContainText('Manual outline');
 await page.click('#pilot');
 for(const [name,value] of Object.entries({role:'agency',price:'ask',same:'no',rating:'4',issue:'map'}))await page.selectOption('[name='+name+']',value);
 await page.check('#answer input');await page.click('#answer button');await page.click('#withdraw');
 await expect(page.locator('#modal')).not.toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});
