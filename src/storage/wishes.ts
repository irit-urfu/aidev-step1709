import type { NewWish } from '../features/create/create-wish';
export type Decision = 'bought' | 'declined';
export type Wish = Omit<NewWish,'decision'|'decidedAt'> & ({decision:null;decidedAt:null}|{decision:Decision;decidedAt:number});
export type Result<T> = {ok:true; value:T}|{ok:false; error:{code:'READ_FAILED'|'WRITE_FAILED'|'STORAGE_INVALID'|'TOO_EARLY'|'ALREADY_DECIDED'|'NOT_FOUND'|'VALIDATION'}};
export function wishApi(database: IDBFactory, now:()=>number) {
  async function missing<T>():Promise<Result<T>> {throw new Error('not implemented');}
  return {listActive:()=>missing<Wish[]>(),get:(_id:string)=>missing<Wish>(),decide:(_id:string,_d:Decision)=>missing<Wish>(),history:()=>missing<{items:Wish[];declinedTotalKopecks:number}>()};
}
