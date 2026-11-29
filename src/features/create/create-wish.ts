import { validateCreateWish } from '../../domain/validation/validate-create-wish';
import { insertWish } from '../../storage/insert-wish';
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
  const validated = validateCreateWish(input);
  if (!validated.ok) return validated;
  let database: IDBFactory;
  try {
    database = deps?.database ?? globalThis.indexedDB;
  } catch {
    return { ok: false, error: { code: 'READ_FAILED' } };
  }
  try {
    const id = deps ? deps.uuid() : crypto.randomUUID();
    const createdAt = deps ? deps.now() : Date.now();
    return await insertWish(database, {
      ...validated.value, id, createdAt,
      readyAt: createdAt + validated.value.waitHours * 3_600_000,
      decision: null, decidedAt: null,
    });
  } catch {
    return { ok: false, error: { code: 'WRITE_FAILED' } };
  }
}
