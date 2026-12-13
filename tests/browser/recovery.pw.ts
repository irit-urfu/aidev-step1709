import {test,expect} from '@playwright/test';

test('confirmation, failed decision, retry, focus and narrow long title',async({page})=>{
  await page.setViewportSize({width:360,height:844});
  await page.clock.install({time:new Date('2026-12-01T10:00:00Z')});
  await page.goto('/#/new');
  const title='А'.repeat(100);
  await page.getByLabel('Название').fill(title);
  await page.getByLabel('Цена, ₽').fill('12,34');
  await page.getByRole('button',{name:'Поставить на паузу'}).click();
  await expect(page.getByRole('status')).toContainText('Желание сохранено');
  await page.getByRole('link',{name:title}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.clock.setSystemTime(new Date('2026-12-03T10:00:01Z'));
  await page.evaluate(()=>dispatchEvent(new Event('focus')));
  const decide=page.getByRole('button',{name:'Откажусь'});
  await expect(decide).toBeEnabled();
  await page.evaluate(()=>{
    const orig=IDBFactory.prototype.open;
    IDBFactory.prototype.open=function(){IDBFactory.prototype.open=orig;throw new Error('test');};
  });
  await decide.click();
  await expect(page.getByRole('alert')).toContainText('Не удалось прочитать данные');
  await page.getByRole('button',{name:'Повторить'}).click();
  await page.evaluate(()=>{
    const orig=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      IDBObjectStore.prototype.put=orig;
      const req=orig.apply(this,args); this.transaction.abort(); return req;
    };
  });
  await decide.click();
  await expect(page.getByRole('alert')).toContainText('Не удалось сохранить');
  await page.getByRole('link',{name:'История',exact:true}).click();
  await expect(page.getByText('Решений пока нет')).toBeVisible();
  await page.getByRole('link',{name:'Желания',exact:true}).click();
  await page.getByRole('link',{name:title}).click();
  await decide.click();
  await page.getByRole('link',{name:'В историю'}).click();
  await expect(page.locator('article').filter({hasText:'Сумма отказов'})).toContainText(/12,34/);
});
