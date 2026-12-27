import { expect, test, type Page } from '@playwright/test';

const now = Date.parse('2026-11-22T10:00:00Z');
const empty = 'Пока ничего не хочется отложить';
const noMatches = 'Готовых желаний пока нет';
const filter = (page: Page) => page.getByRole('button', { name: 'Только готовые', exact: true });
const cards = (page: Page) => page.getByRole('article').getByRole('link');

type Fixture = [title: string, offsetMs: number, decision?: 'bought' | 'declined'];

async function openList(page: Page, wishes: Fixture[]) {
  await page.clock.install({ time: new Date(now - 60_000) });
  await page.clock.pauseAt(new Date(now));
  await page.goto('/');
  await expect(page.getByText(empty)).toBeVisible();
  await expect(filter(page)).toHaveCount(0);
  await page.evaluate(async ({ wishes, now }) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ne-pokupay-poka');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('wishes', 'readwrite');
    wishes.forEach(([title, offset, decision = null], index) => {
      const readyAt = now + offset;
      tx.objectStore('wishes').add({
        id: '00000000-0000-4000-8000-' + String(index).padStart(12, '0'),
        title, priceKopecks: 99999999, waitHours: 24, createdAt: readyAt - 86400000,
        readyAt, decision, decidedAt: decision ? readyAt : null,
      });
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  }, { wishes, now });
  await page.reload();
  if (wishes.some(([, , decision]) => !decision)) {
    await expect(filter(page)).toHaveAttribute('aria-pressed', 'false', { timeout: 2000 });
  }
}

test('ФТ-3а · границы ±1 мс, одинаковые сроки, исходный порядок и сброс', async ({ page }) => {
  await openList(page, [['Позже', 1], ['Ящик', 0], ['Альбом', 0], ['Наушники', -1], ['Лампа', -2, 'bought']]);
  const all = ['Наушники', 'Ящик', 'Альбом', 'Позже'];
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page)).toContainText(all);
  const start = page.url();
  await filter(page).click();
  await expect(filter(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(cards(page)).toHaveCount(3);
  await expect(cards(page)).toContainText(all.slice(0, 3));
  await expect(page).toHaveURL(start);
  await filter(page).click();
  await expect(filter(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page)).toContainText(all);
});

test('ФТ-3а · только завершённые желания дают исходное пустое состояние', async ({ page }) => {
  await openList(page, [['Лампа', -1, 'declined']]);
  await expect(page.getByText(empty)).toBeVisible();
  await expect(filter(page)).toHaveCount(0);
  await expect(page.getByText(noMatches)).toHaveCount(0);
});

test('ФТ-3а · пустая выборка и возврат ко всем желаниям', async ({ page }) => {
  await openList(page, [['Часы', 1]]);
  await filter(page).click();
  await expect(page.getByText(noMatches, { exact: true })).toBeVisible();
  await expect(page.getByText(empty)).toHaveCount(0);
  await expect(cards(page)).toHaveCount(0);
  await expect(filter(page)).toHaveAttribute('aria-pressed', 'true');
  await filter(page).click();
  await expect(page.getByText(noMatches)).toHaveCount(0);
  await expect(cards(page)).toContainText('Часы');
});

for (const event of ['focus', 'visibilitychange', 'minute']) {
  test('ФТ-3а · пересчёт при ' + event, async ({ page }) => {
    const delay = event === 'minute' ? 60_000 : 1;
    await openList(page, [['Книга', delay], ['Часы', delay + 1]]);
    await filter(page).click();
    await expect(page.getByText(noMatches)).toBeVisible();
    if (event === 'minute') {
      await page.clock.runFor(delay);
    } else {
      await page.clock.setSystemTime(new Date(now + delay));
      await page.evaluate(name => {
        const target = name === 'focus' ? window : document;
        target.dispatchEvent(new Event(name));
      }, event);
    }
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page)).toContainText('Книга');
    await expect(page.getByText(noMatches)).toHaveCount(0);
    await expect(filter(page)).toHaveAttribute('aria-pressed', 'true');
  });
}

test('ФТ-3а · карточка, история и новый вход', async ({ page }) => {
  await openList(page, [['Книга', 0], ['Часы', 1], ['Лампа', -1, 'declined']]);
  await filter(page).click();
  await cards(page).filter({ hasText: 'Книга' }).click();
  await expect(page.getByRole('button', { name: 'Откажусь' })).toBeEnabled();
  await expect(filter(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Назад' }).click();
  await expect(filter(page)).toHaveAttribute('aria-pressed', 'false');
  await filter(page).click();
  await page.getByRole('link', { name: 'История', exact: true }).click();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText('Лампа');
  await expect(filter(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Желания', exact: true }).click();
  await expect(filter(page)).toHaveAttribute('aria-pressed', 'false');
  await filter(page).click();
  await page.reload();
  await expect(filter(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(cards(page)).toHaveCount(2);
});

test('НФТ-3 · фильтр не отправляет запросов, не записывает данные и сохраняет HTML как текст', async ({ page }) => {
  const title = '<img src=x onerror=alert(1)>';
  await openList(page, [[title, 0], ['Часы', 1]]);
  await expect(cards(page)).toHaveCount(2);
  await page.evaluate(async () => {
    document.documentElement.getBoundingClientRect();
    await document.fonts.ready;
  });
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  await page.evaluate(() => {
    const original = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (args[1] === 'readwrite') console.error('unexpected IndexedDB write');
      return original.apply(this, args);
    };
  });
  const writes: string[] = [];
  page.on('console', message => {
    if (message.text() === 'unexpected IndexedDB write') writes.push(message.text());
  });
  await filter(page).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await expect(cards(page).locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  await filter(page).click();
  await expect(cards(page)).toHaveCount(2);
  expect(requests).toEqual([]);
  expect(writes).toEqual([]);
});

for (const width of [360, 390, 1440]) {
  test('НФТ-1 · клавиатура и ширина ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    const title = 'А'.repeat(100);
    await openList(page, [[title, 0], ['Часы', 1]]);
    const button = filter(page);
    for (let i = 0; i < 10 && !await button.evaluate(el => el === document.activeElement); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(button).toBeFocused();
    const box = await button.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.y + box!.height).toBeLessThanOrEqual((await cards(page).first().boundingBox())!.y);
    for (const pressed of [false, true]) {
      if (pressed) await page.keyboard.press('Space');
      await expect(button).toHaveAttribute('aria-pressed', String(pressed));
      await expect(cards(page)).toHaveCount(pressed ? 1 : 2);
      await expect(page.getByText(title, { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await info.attach('ready-' + width + '-' + pressed, {
        body: await page.screenshot({ fullPage: true }), contentType: 'image/png',
      });
    }
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(cards(page)).toHaveCount(2);
  });
}
