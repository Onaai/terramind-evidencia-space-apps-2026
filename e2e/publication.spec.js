import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
test.beforeEach(async({page})=>{
  // No live data services, external imagery, CDN or fonts in the release regression.
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    return u.origin==='http://127.0.0.1:4191'&&!u.pathname.startsWith('/api/')?route.continue():route.abort();
  });
});
test('Caso publicado, índice, cobertura, fecha y CSV',async({page})=>{
  await page.goto('/proyecto');
  await expect(page.locator('#grid button')).toHaveCount(253);
  await expect(page.locator('#finding')).toContainText('−0,206');
  await page.getByRole('button',{name:'EVI',exact:true}).click();
  await expect(page.locator('#finding')).toContainText('−0,142');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.locator('#open-case').click();
  await expect(page.locator('#indicator')).toHaveValue('evi');
  await expect(page.locator('#readout')).toContainText('2022-12-03');
  await expect(page.locator('#source-status')).toContainText('210/253');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#csv').click()]);
  const rows=(await readFile(await download.path(),'utf8')).trim().split(/\r?\n/);
  expect(rows).toHaveLength(254);
  expect(rows[0]).toContain('spatial_coverage');
  expect(rows.some(row=>row.includes(',evi,2022-12-03,'))).toBeTruthy();
});
test('Avance persistente de la hoja de ruta',async({page})=>{
  await page.goto('/ruta');
  const task=page.getByRole('checkbox').first();
  await expect(task).toBeVisible();
  const before=await task.isChecked();
  await task.click();
  await page.reload();
  await expect(task).toBeChecked({checked:!before});
});

for(const [zone,n,expected] of [['grande',199,'2022-12-03'],['brasilia',138,'2022-06-10']]){
  test('Archivo y análisis de '+zone,async({page})=>{
    await page.goto('/proyecto?zona='+zone);
    await expect(page.locator('#grid button')).toHaveCount(253);
    await expect(page.locator('#quality')).toContainText(n+' alcanzan');
    await page.locator('#open-case').click();
    await expect(page.locator('#source-status')).toContainText(n+'/253');
    await expect(page.locator('#readout')).toContainText(expected);
    await expect(page.locator('#source-status')).toContainText('procesamiento anterior');
  });
}

test('El informe explica exclusiones, alterna QA, conserva el año y exporta los 253 intervalos',async({page})=>{
  await page.goto('/evidencia');
  await expect(page.locator('#numbers')).toContainText('4.018');
  await expect(page.locator('#numbers')).toContainText('238');
  await expect(page.locator('#years button')).toHaveCount(11);
  await page.locator('[data-year="2016"]').click();
  await expect(page.locator('#year-detail')).toContainText('366 de 366');
  await page.locator('#show-dates').click();
  await expect(page.locator('#reasons tr')).toHaveCount(15);
  await page.locator('[data-quality="relaxed"]').click();
  await expect(page.locator('#numbers')).toContainText('244');
  await expect(page.locator('#reasons tr')).toHaveCount(9);
  await expect(page.locator('#year-detail')).toContainText('2016');
  await page.locator('[data-area="brasilia"]').click();
  await expect(page.locator('#fixed-result')).toContainText('Ningún año');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
  expect((await readFile(await download.path(),'utf8')).trim().split(/\r?\n/)).toHaveLength(254);
});
test('La estimación rechaza una zona MODIS demasiado extensa antes de consultar',async({page})=>{
  let requests=0;
  page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))requests++;});
  await page.goto('/?lat=-25&lon=-63&south=-26&north=-24&west=-64&east=-62&indicador=ndvi');
  await expect(page.locator('#plan')).toContainText('5.000');
  await expect(page.locator('#load')).toBeDisabled();
  expect(requests).toBe(0);
});

test('Tierras · contexto, simulación ficticia, sensibilidad y limpieza al cambiar de zona',async({page})=>{
  await page.goto('/tierras');
  await expect(page.locator('#stat0')).toContainText('3.597');
  await expect(page.locator('#districts path[data-id]')).toHaveCount(296);
  await expect(page.locator('#result0')).not.toContainText('USD');
  await page.locator('#example').click();
  await expect(page.locator('#mode')).toContainText('FICTICIA');
  await expect(page.locator('#result0')).toContainText('525.000');
  await page.locator('#shock').press('End');
  await expect(page.locator('#result0')).toContainText('-3.500');
  await page.locator('#usable0').fill('101');
  await expect(page.locator('#result0')).toContainText('superan');
  await page.locator('#review0 input').first().check();
  page.once('dialog',d=>d.accept());
  await page.locator('#zone0').selectOption('14098');
  await expect(page.locator('#review0 input').first()).not.toBeChecked();
  await expect(page.locator('#price0')).toHaveValue('');
  await expect(page.locator('#price1')).toHaveValue('4200');
  await expect(page.locator('#finding')).toContainText('Mismo contexto');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.locator('#clear').click();
  await expect(page.locator('#mode')).not.toContainText('FICTICIA');
});
test('Tierras · enlace desde coordenadas, informe y CSV sin importes',async({page})=>{
  await page.goto('/tierras#lat=-33.89&lon=-60.57');
  await expect(page.locator('#zone0')).toHaveValue('06623');
  await expect(page.locator('#notice')).toContainText('centro');
  await page.locator('.series summary').click();
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#csv').click()]);
  const csv=await readFile(await download.path(),'utf8');
  expect(csv.trim().split('\n')).toHaveLength(21);
  expect(csv).not.toContain('USD');
  await page.emulateMedia({media:'print'});
  await expect(page.locator('#print-data tr')).toHaveCount(11);
  await page.goto('/tierras#lat=0&lon=0');
  await page.reload();
  await expect(page.locator('#notice')).toContainText('No encontramos datos');
});

test('Campos · mapa, precio pedido, guardados, descarga y simulador conectado',async({page})=>{
 await page.goto('/campos?oferta=148222');
 await expect(page.locator('#facts')).toContainText('43,18 ha');
 await expect(page.locator('#facts')).toContainText('29,9');
 await expect(page.locator('#count')).toContainText('1.015');
 await page.locator('#water').uncheck();
 await page.locator('#water').check();
 await page.locator('#save').click();
 await page.reload();
 await expect(page.locator('#save')).toContainText('Guardado');
 await page.locator('#saved').click();
 await expect(page.locator('#list button')).toHaveCount(1);
 await page.locator('#overview').click();
 await page.locator('#overview').click();
 await page.locator('#signup').click();
 await expect(page.locator('#email')).not.toBeVisible();
 await page.locator('#contact').check();
 await expect(page.locator('#email')).toBeVisible();
 await page.locator('#close').click();
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
 const feature=JSON.parse(await readFile(await download.path(),'utf8'));
 expect(feature.properties.area_ha).toBeCloseTo(99.93,1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.locator('#simulate').click();
 await expect(page.locator('#listing')).toContainText('148222');
 await expect(page.locator('#price0')).toHaveValue('7500.00');
 await expect(page.locator('#rent0')).toHaveValue('');
});
test('Campos · filtros, cambio de zona y geometría inválida sin estimación ficticia',async({page})=>{
 await page.goto('/campos?oferta=148016');
 await expect(page.locator('#facts')).toContainText('Sin señal');
 await page.locator('#year').selectOption('2025');
 await page.locator('#use').selectOption('Agrícola');
 await page.locator('#max').fill('500');
 await expect(page.locator('#count')).not.toContainText('1.015');
 await page.locator('#file').setInputFiles({name:'mal.geojson',mimeType:'application/json',buffer:Buffer.from('{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,1],[0,0]]]}')});
 await expect(page.locator('#status')).toContainText('Córdoba');
 await page.locator('#clean').click();
 await page.locator('[data-offer="148016"]').click();
 await expect(page.locator('#place')).toContainText('San Justo');
});

test('Dos ofertas OMI se comparan sin completar alquiler ni gastos ficticios',async({page})=>{
 await page.goto('/campos?oferta=148222');
 await page.locator('#signup').click();
 await expect(page.locator('#account')).toBeVisible();
 await page.locator('#close').click();
 await page.locator('#save').click();
 await page.goto('/campos?oferta=148016');
 await page.locator('#compare').click();
 await expect(page.locator('#price0')).toHaveValue('11000.00');
 await expect(page.locator('#price1')).toHaveValue('7500.00');
 await expect(page.locator('#listingB')).toContainText('148222');
 await expect(page.locator('#rent1')).toHaveValue('');
 await expect(page.locator('#cost0')).toHaveValue('');
});

test('Guía opcional, navegación y ejemplo sin tocar la cartera',async({page})=>{
 await page.goto('/campos');
 await expect(page.locator('#guide')).toBeHidden();
 await page.locator('#guide-button').click();
 await page.locator('#guide-prices').click();
 await expect(page.locator('#zone')).toBeFocused();
 await page.locator('#guide-button').click();
 await page.locator('#guide-parcel').click();
 await expect(page.locator('#lat')).toBeFocused();
 await expect(page.locator('#saved')).toContainText('0');
 await page.locator('#guide-button').click();
 await expect(page.locator('#guide')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.locator('#guide-compare').click();
 await expect(page.locator('#listing')).toContainText('148222');
 await expect(page.locator('#listingB')).toContainText('148016');
 await expect(page.locator('#rent1')).toHaveValue('');
});
