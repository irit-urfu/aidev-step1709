import { test, expect } from '@playwright/test';

test('create, wait, decide, reload and return to history', async ({page}) => {
  await page.clock.install({time:new Date('2026-12-01T10:00:00Z')});
  await page.goto('/#/new');
  await page.getByLabel('Название').fill('Лампа');
  await page.getByLabel('Цена, ₽').fill('10,51');
  await page.getByRole('button',{name:'Поставить на паузу'}).click();
  await page.getByRole('link',{name:/Лампа/}).click({timeout:3000});
  await expect(page.getByRole('button',{name:'Откажусь'})).toBeDisabled();
  await page.clock.fastForward(48*3600000);
  await page.getByRole('button',{name:'Откажусь'}).click();
  await page.getByRole('link',{name:'В историю'}).click();
  await page.reload();
  await expect(page.getByText('Сумма отказов')).toBeVisible();
  await page.getByRole('link',{name:/Лампа/}).click();
  await page.getByRole('link',{name:'Назад'}).click();
  await expect(page).toHaveURL(/#\/history$/);
});
test('unknown wish and empty history',async ({page})=>{
  await page.goto('/#/wish/missing');
  await expect(page.getByText('Желание не найдено')).toBeVisible({timeout:3000});
  await page.getByRole('link',{name:'История',exact:true}).click();
  await expect(page.getByText('Решений пока нет')).toBeVisible();
});
