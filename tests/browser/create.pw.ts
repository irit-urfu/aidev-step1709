import { test, expect, type Page } from '@playwright/test';
import type { NewWish } from '../../src/features/create/create-wish';

async function rows(page: Page): Promise<NewWish[]> {
  return page.evaluate(async () => {
    if (!(await indexedDB.databases()).some(db => db.name === 'ne-pokupay-poka')) return [];
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('ne-pokupay-poka');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const request = db.transaction('wishes').objectStore('wishes').getAll();
        request.onsuccess = () => { resolve(request.result); db.close(); };
        request.onerror = () => { reject(request.error); db.close(); };
      };
    });
  });
}
const start = (p: Page) => p.getByRole('link', {name:'Отложить желание'});
const save = (p: Page) => p.getByRole('button', {name:'Поставить на паузу'});
async function fill(p: Page, title='Лампа', price='4500,50') {
  await p.getByLabel('Название').fill(title);
  await p.getByLabel('Цена, ₽').fill(price);
}
test.beforeEach(async ({page}) => {
  await page.goto('/');
  await expect(start(page)).toBeVisible({timeout:2000});
  await start(page).click();
});
test('A1: errors, focus, no write', async ({page}) => {
  await expect(page.getByLabel('48 часов')).toBeChecked();
  await expect(page.getByText(/Желания хранятся только/)).toBeVisible();
  await save(page).click();
  await expect(page.getByText('Введите название от 1 до 100 символов')).toBeVisible();
  await expect(page.getByText(/Введите цену от/)).toBeVisible();
  await expect(page.getByLabel('Название')).toBeFocused();
  expect(await rows(page)).toEqual([]);
});
test('A2: cancel discards draft', async ({page}) => {
  await fill(page);
  await page.getByRole('button',{name:'Отмена'}).click();
  await start(page).click();
  await expect(page.getByLabel('Название')).toHaveValue('');
  expect(await rows(page)).toEqual([]);
});
test('A3: one durable boundary record after two submits', async ({page}) => {
  const title='😀'.repeat(100);
  await fill(page,title,'999999,99');
  await page.getByLabel('72 часа').check();
  await page.locator('form').evaluate(form => { if (!(form instanceof HTMLFormElement)) throw new Error('Expected form'); form.requestSubmit(); form.requestSubmit(); });
  await expect(page.getByText(title,{exact:true})).toBeVisible();
  await expect(page.getByText(/999\s999,99/)).toBeVisible();
  await page.reload();
  const saved=await rows(page);
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({title,priceKopecks:99999999,waitHours:72,decision:null});
  expect(saved[0].readyAt-saved[0].createdAt).toBe(72*3600000);
});
test('A4: write failure then retry', async ({page}) => {
  await page.evaluate(() => {
    const original=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function() { IDBObjectStore.prototype.add=original; throw new Error('test write failure'); };
  });
  await fill(page);
  await save(page).click();
  await expect(page.getByText(/Не удалось сохранить/)).toBeVisible();
  await expect(page.getByLabel('Цена, ₽')).toHaveValue('4500,50');
  expect(await rows(page)).toEqual([]);
  await save(page).click();
  await expect(start(page)).toBeVisible();
  expect(await rows(page)).toHaveLength(1);
});
for (const mode of ['read','version'] as const) {
  test('A5: draft survives '+mode, async ({page}) => {
    await page.evaluate(async mode => {
      if(mode==='read') { IDBFactory.prototype.open = () => { throw new Error('denied'); }; return; }
      await new Promise<void>((resolve,reject) => {
        const req=indexedDB.open('ne-pokupay-poka',2);
        req.onsuccess=()=>{req.result.close(); resolve();}; req.onerror=()=>reject(req.error);
      });
    },mode);
    await fill(page);
    await save(page).click();
    await expect(page.getByText(mode==='read'? /Не удалось прочитать данные/:/Данные этого браузера повреждены/)).toBeVisible();
    await start(page).click();
    await expect(page.getByLabel('Название')).toHaveValue('Лампа');
    await expect(page.getByLabel('Цена, ₽')).toHaveValue('4500,50');
  });
}
