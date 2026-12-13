/** Поля формы, переданные в прикладную операцию create. */
export interface CreateWishInput {
  title: string;
  price: string;
  waitHours: number;
}

export interface ValidatedWishInput {
  title: string;
  priceKopecks: number;
  waitHours: 24 | 48 | 72;
}

export interface ValidationFields {
  title?: 'E_NAME';
  price?: 'E_PRICE';
  waitHours?: 'E_WAIT';
}

export type CreateWishValidation =
  | { ok: true; value: ValidatedWishInput }
  | { ok: false; error: { code: 'VALIDATION'; fields: ValidationFields } };
