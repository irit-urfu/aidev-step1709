import type { CreateWishInput, CreateWishValidation } from '../../contracts/create-wish';

export function validateCreateWish(_input: CreateWishInput): CreateWishValidation {
  throw new Error('T-001: validation is not implemented');
}
