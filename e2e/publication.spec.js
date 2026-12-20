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
