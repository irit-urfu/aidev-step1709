import type { CreateWishInput, ValidatedWishInput, ValidationFields } from '../../contracts/create-wish';

export interface NewWish extends ValidatedWishInput {
  id: string;
  createdAt: number;
  readyAt: number;
  decision: null;
  decidedAt: null;
}

export type CreateResult =
  | { ok: true; value: NewWish }
  | { ok: false; error: { code: 'VALIDATION'; fields: ValidationFields } }
  | { ok: false; error: { code: 'WRITE_FAILED' | 'READ_FAILED' | 'STORAGE_INVALID' } };

export interface CreateDependencies {
  database: IDBFactory;
  now: () => number;
  uuid: () => string;
}

export async function createWish(input: CreateWishInput, deps?: CreateDependencies): Promise<CreateResult> {
  throw new Error('T-002: not implemented');
}
