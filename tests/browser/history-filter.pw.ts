import {test, expect, type Page} from '@playwright/test';

const day = 86400000;
const decisions = [
  {id:'headphones', title:'Наушники', priceKopecks:1234, decision:'declined', decidedAt:4*day},
  {id:'book', title:'Книга', priceKopecks:100, decision:'declined', decidedAt:2*day},
  {id:'lamp', title:'Лампа', priceKopecks:2999, decision:'bought', decidedAt:3*day},
];

async function openHistory(page: Page, items: typeof decisions = decisions) {
  await page.goto('/');
  await expect(page.getByText('Пока ничего не хочется отложить')).toBeVisible();
  await page.evaluate(async rows => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ne-pokupay-poka');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction('wishes', 'readwrite');
    const store = transaction.objectStore('wishes');
    for (const row of rows) store.add({...row, createdAt:0, readyAt:86400000, waitHours:24});
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    db.close();
  }, items);
  await page.getByRole('link',{name:'История', exact:true}).click();
}

test('filters both outcomes in history order and keeps the overall declined total', async ({page}) => {
  const external: string[] = [];
  page.on('request', request => {
    if (!request.url().startsWith('http://127.0.0.1:4173/') && !request.url().startsWith('data:')) {
      external.push(request.url());
    }
  });
  await openHistory(page);
  const filter = page.getByRole('combobox',{name:'Фильтр по решению'});
  const cards = page.locator('article a h2');
  const total = page.locator('article').filter({hasText:'Сумма отказов'});
  await expect(cards).toHaveText(['Наушники', 'Лампа', 'Книга']);
  await expect(filter.locator('option:checked')).toHaveText('Все');
  await expect(total).toContainText('13,34');

  await page.getByRole('link',{name:'История', exact:true}).focus();
  await page.keyboard.press('Tab');
  await expect(filter).toBeFocused();
  expect(await filter.evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');

  await filter.selectOption({label:'Куплю'});
  await expect(cards).toHaveText(['Лампа']);
  await expect(total).toContainText('13,34');
  await filter.selectOption({label:'Откажусь'});
  await expect(cards).toHaveText(['Наушники', 'Книга']);
  await expect(total).toContainText('13,34');
  await filter.selectOption({label:'Все'});
  await expect(cards).toHaveText(['Наушники', 'Лампа', 'Книга']);

  for (const width of [360, 390, 1440]) {
    await page.setViewportSize({width,height:844});
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await filter.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(filter).toHaveCSS('font-size','16px');
  }
  expect(external).toEqual([]);
});

test('distinguishes no matches from an empty history and keeps card navigation', async ({page}) => {
  await openHistory(page, decisions.filter(item => item.decision === 'declined'));
  const filter = page.getByRole('combobox',{name:'Фильтр по решению'});
  await filter.selectOption({label:'Куплю'});
  await expect(page.getByText('Нет решений с таким исходом')).toBeVisible();
  await expect(page.getByText('Решений пока нет')).toHaveCount(0);
  await expect(page.locator('article a')).toHaveCount(0);
  await filter.selectOption({label:'Откажусь'});
  await page.getByRole('link',{name:'Наушники'}).click();
  await expect(page.getByRole('heading',{name:'Решение: откажусь'})).toBeVisible();
  await expect(filter).toHaveCount(0);
  await page.getByRole('link',{name:'Назад'}).click();
  await expect(filter.locator('option:checked')).toHaveText('Все');
  await page.getByRole('link',{name:'Желания', exact:true}).click();
  await expect(filter).toHaveCount(0);
});

test('shows the existing read error and recovers the filter on retry', async ({page}) => {
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function () {
      IDBFactory.prototype.open = open;
      throw new Error('test read failure');
    };
  });
  await page.goto('/#/history');
  const filter = page.getByRole('combobox',{name:'Фильтр по решению'});
  await expect(page.getByRole('alert')).toContainText('Не удалось прочитать данные');
  await expect(filter).toHaveCount(0);
  await expect(page.getByText('Сумма отказов')).toHaveCount(0);
  await page.getByRole('button',{name:'Повторить'}).click();
  await expect(page.getByText('Решений пока нет')).toBeVisible();
  await expect(filter.locator('option:checked')).toHaveText('Все');
  await filter.selectOption({label:'Куплю'});
  await expect(page.getByText('Решений пока нет')).toBeVisible();
  await expect(page.getByText('Нет решений с таким исходом')).toHaveCount(0);
});

test('switches modes with the keyboard and keeps the ID order for tied dates', async ({page}) => {
  await openHistory(page, decisions.map(item => ({...item, decidedAt:4*day})));
  const filter = page.getByRole('combobox',{name:'Фильтр по решению'});
  const cards = page.locator('article a h2');
  await expect(cards).toHaveText(['Книга', 'Наушники', 'Лампа']);
  await page.getByRole('link',{name:'История', exact:true}).focus();
  await page.keyboard.press('Tab');
  await expect(filter).toBeFocused();
  for (const {key, label, titles} of [
    {key:'ArrowDown', label:'Куплю', titles:['Лампа']},
    {key:'ArrowDown', label:'Откажусь', titles:['Книга', 'Наушники']},
    {key:'Home', label:'Все', titles:['Книга', 'Наушники', 'Лампа']},
  ]) {
    await page.keyboard.press(key);
    await page.keyboard.press('Enter');
    await expect(filter.locator('option:checked')).toHaveText(label);
    await expect(cards).toHaveText(titles);
  }
});

test('reads existing decisions after a failed open and filters the recovered history', async ({page}) => {
  await openHistory(page);
  await expect(page.getByRole('link',{name:'Книга'})).toBeVisible();
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function () {
      IDBFactory.prototype.open = open;
      throw new Error('test read failure');
    };
  });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Не удалось прочитать данные');
  await expect(page.locator('article a')).toHaveCount(0);
  await page.getByRole('button',{name:'Повторить'}).click();
  await expect(page.locator('article a h2')).toHaveText(['Наушники', 'Лампа', 'Книга']);
  await page.getByRole('combobox',{name:'Фильтр по решению'}).selectOption({label:'Куплю'});
  await expect(page.locator('article a h2')).toHaveText(['Лампа']);
  await expect(page.locator('article').filter({hasText:'Сумма отказов'})).toContainText('13,34');
});
