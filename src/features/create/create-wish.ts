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

interface CreateServices {
  insert: (wish: NewWish) => Promise<CreateResult>;
  now: () => number;
  uuid: () => string;
}

async function createWithServices(input: CreateWishInput, services: CreateServices): Promise<CreateResult> {
  const validated = validateCreateWish(input);
  if (!validated.ok) return validated;
  try {
    const id = services.uuid();
    const createdAt = services.now();
    return await services.insert({
      ...validated.value, id, createdAt,
      readyAt: createdAt + validated.value.waitHours * 3_600_000,
      decision: null, decidedAt: null,
    });
  } catch {
    return { ok: false, error: { code: 'WRITE_FAILED' } };
  }
}

export function createWish(input: CreateWishInput, deps?: CreateDependencies): Promise<CreateResult> {
  return createWithServices(input, {
    now: deps?.now ?? Date.now,
    uuid: deps?.uuid ?? (() => crypto.randomUUID()),
    insert: async wish => {
      try {
        return await insertWish(deps?.database ?? globalThis.indexedDB, wish);
      } catch {
        return { ok: false, error: { code: 'READ_FAILED' } };
      }
    },
  });
}
