import type { CreateWishInput, CreateWishValidation, ValidationFields } from '../../contracts/create-wish';

function parsePriceKopecks(price: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(price.trim());
  if (!match) return null;

  const [, rubles, fraction = ''] = match;
  const kopecks = Number(rubles + fraction.padEnd(2, '0'));
  return kopecks >= 1 && kopecks <= 99_999_999 ? kopecks : null;
}

export function validateCreateWish(input: CreateWishInput): CreateWishValidation {
  const title = input.title.trim();
  const length = Array.from(title).length;
  const validTitle = length >= 1 && length <= 100;
  const priceKopecks = parsePriceKopecks(input.price);
  const { waitHours } = input;
  const validPause = waitHours === 24 || waitHours === 48 || waitHours === 72;

  if (!validTitle || priceKopecks === null || !validPause) {
    const fields: ValidationFields = {};
    if (!validTitle) fields.title = 'E_NAME';
    if (priceKopecks === null) fields.price = 'E_PRICE';
    if (!validPause) fields.waitHours = 'E_WAIT';
    return { ok: false, error: { code: 'VALIDATION', fields } };
  }

  return { ok: true, value: { title, priceKopecks, waitHours } };
}
