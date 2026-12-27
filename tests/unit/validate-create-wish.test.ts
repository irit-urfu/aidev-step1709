import { describe, expect, it } from 'vitest';
import { validateCreateWish } from '../../src/domain/validation/validate-create-wish';

const base = { title: 'Наушники', price: '12990', waitHours: 48 };

describe('ФТ-1 · ввод нового желания', () => {
  it('V1 · нормализует поля, сохраняя исходный ввод', () => {
    const input = Object.freeze({ title: '  Наушники  ', price: ' 12990,50 ', waitHours: 48 });
    expect(validateCreateWish(input)).toEqual({
      ok: true,
      value: { title: 'Наушники', priceKopecks: 1_299_050, waitHours: 48 },
    });
  });

  it.each([
    ['0,01', 1], ['999999.99', 99_999_999], ['1.1', 110],
    ['1.15', 115], ['0002', 200], ['12990', 1_299_000],
  ] as const)('V2 · цена "%s" даёт %i коп.', (price, priceKopecks) => {
    expect(validateCreateWish({ ...base, price })).toEqual({
      ok: true, value: { title: base.title, priceKopecks, waitHours: 48 },
    });
  });

  it.each([
    '0', '-1', '+1', '1000000', '1,001', '1e2', 'NaN',
    'Infinity', '1 000', '1,2.3', '1.', '.01', '',
  ])('V3 · отклоняет цену "%s"', (price) => {
    expect(validateCreateWish({ ...base, price })).toEqual({
      ok: false, error: { code: 'VALIDATION', fields: { price: 'E_PRICE' } },
    });
  });

  it.each([1, 100])('V4 · принимает %i кодовых точек после trim', (length) => {
    const title = '😀'.repeat(length);
    expect(validateCreateWish({ ...base, title: '  ' + title + '  ' })).toEqual({
      ok: true, value: { title, priceKopecks: 1_299_000, waitHours: 48 },
    });
  });

  it.each(['😀'.repeat(101), '', '   '])('V4 · отклоняет название (случай %#)', (title) => {
    expect(validateCreateWish({ ...base, title })).toEqual({
      ok: false, error: { code: 'VALIDATION', fields: { title: 'E_NAME' } },
    });
  });

  it.each([24, 48, 72])('V5 · сохраняет паузу %i ч', (waitHours) => {
    expect(validateCreateWish({ ...base, waitHours })).toEqual({
      ok: true, value: { title: base.title, priceKopecks: 1_299_000, waitHours },
    });
  });

  it.each([0, 12, 25.5, 96])('V5 · отклоняет паузу %s ч', (waitHours) => {
    expect(validateCreateWish({ ...base, waitHours })).toEqual({
      ok: false, error: { code: 'VALIDATION', fields: { waitHours: 'E_WAIT' } },
    });
  });

  it('V6 · возвращает ошибки трёх полей за один вызов', () => {
    expect(validateCreateWish({ title: '', price: '0', waitHours: 12 })).toEqual({
      ok: false,
      error: { code: 'VALIDATION', fields: { title: 'E_NAME', price: 'E_PRICE', waitHours: 'E_WAIT' } },
    });
  });

  it('V7 · сохраняет название и срок второго желания', () => {
    expect(validateCreateWish({ title: 'Настольная лампа', price: '4500.75', waitHours: 72 })).toEqual({
      ok: true, value: { title: 'Настольная лампа', priceKopecks: 450_075, waitHours: 72 },
    });
  });
});
