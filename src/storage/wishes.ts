import type { NewWish } from '../features/create/create-wish';
import {openDatabase, validStore} from './database';
export type Decision = 'bought' | 'declined';
export type Wish = Omit<NewWish,'decision'|'decidedAt'> & ({decision:null;decidedAt:null}|{decision:Decision;decidedAt:number});
type Code = 'READ_FAILED'|'WRITE_FAILED'|'STORAGE_INVALID'|'TOO_EARLY'|'ALREADY_DECIDED'|'NOT_FOUND'|'VALIDATION';
export type Result<T> = {ok:true; value:T}|{ok:false; error:{code:Code}};
const fail = (code:Code) => ({ok:false as const,error:{code}});
const success = <T,>(value:T) => ({ok:true as const,value});
function valid(w: Wish): boolean {
  return !!w && typeof w.id==='string' && !!w.id && typeof w.title==='string' &&
    w.title===w.title.trim() && Array.from(w.title).length>=1 && Array.from(w.title).length<=100 &&
    Number.isInteger(w.priceKopecks) && w.priceKopecks>=1 && w.priceKopecks<=99999999 &&
    [24,48,72].includes(w.waitHours) && Number.isSafeInteger(w.createdAt) && w.createdAt>=0 &&
    Number.isFinite(new Date(w.readyAt).getTime()) && w.readyAt===w.createdAt+w.waitHours*3600000 && (w.decision===null ? w.decidedAt===null :
      (w.decision==='bought'||w.decision==='declined') && Number.isSafeInteger(w.decidedAt) && Number.isFinite(new Date(w.decidedAt).getTime()) && w.decidedAt>=w.readyAt);
}
function byId(a:Wish,b:Wish) {return a.id<b.id?-1:Number(a.id>b.id);}
export function wishApi(database: IDBFactory, now:()=>number) {
  async function run<T>(write:boolean, action:(store:IDBObjectStore,done:(v:Result<T>)=>void)=>void):Promise<Result<T>> {
    let db:IDBDatabase;
    try { db=await openDatabase(database); }
    catch(e){return fail(e instanceof Error && e.name==='VersionError'?'STORAGE_INVALID':'READ_FAILED');}
    try {
      if(!db.objectStoreNames.contains('wishes')) return fail('STORAGE_INVALID');
      const tx=db.transaction('wishes',write?'readwrite':'readonly');
      const store=tx.objectStore('wishes');
      if(!validStore(store)) return fail('STORAGE_INVALID');
      return await new Promise<Result<T>>((resolve,reject)=>{
        let result:Result<T>=fail('READ_FAILED');
        tx.oncomplete=()=>resolve(result);
        tx.onabort=()=>reject(tx.error);
        action(store,v=>{result=v;});
      });
    } catch {return fail(write?'WRITE_FAILED':'READ_FAILED');} finally {db.close();}
  }
  function all() {
    return run<Wish[]>(false,(store,done)=>{
      const req=store.getAll();
      req.onsuccess=()=>done(req.result.every(valid)?success(req.result):fail('STORAGE_INVALID'));
    });
  }
  return {
    async listActive() {
      const r=await all();
      return r.ok?success(r.value.filter(w=>w.decision===null).sort((a,b)=>a.readyAt-b.readyAt||byId(a,b))):r;
    },
    async history() {
      const r=await all(); if(!r.ok)return r;
      const items=r.value.filter(w=>w.decidedAt!==null).sort((a,b)=>b.decidedAt!-a.decidedAt!||byId(a,b));
      const declinedTotalKopecks=items.reduce((s,w)=>s+(w.decision==='declined'?w.priceKopecks:0),0);
      return Number.isSafeInteger(declinedTotalKopecks)?success({items,declinedTotalKopecks}):fail('READ_FAILED');
    },
    get(id:string) {
      return run<Wish>(false,(store,done)=>{
        const req=store.get(id);
        req.onsuccess=()=>done(req.result===undefined?fail('NOT_FOUND'):valid(req.result)?success(req.result):fail('STORAGE_INVALID'));
      });
    },
    decide(id:string,decision:Decision) {
      return run<Wish>(true,(store,done)=>{
        let req:IDBRequest;
        try { req=store.get(id); } catch { done(fail('READ_FAILED')); return; }
        req.onerror=event=>{event.preventDefault();done(fail('READ_FAILED'));};
        req.onsuccess=()=>{
          const w:Wish=req.result;
          if(!['bought','declined'].includes(decision))return done(fail('VALIDATION'));
          if(w===undefined)return done(fail('NOT_FOUND'));
          if(!valid(w))return done(fail('STORAGE_INVALID'));
          if(w.decision!==null)return done(w.decision===decision?success(w):fail('ALREADY_DECIDED'));
          const decidedAt=now();
          if(decidedAt<w.readyAt)return done(fail('TOO_EARLY'));
          const updated={...w,decision,decidedAt};
          store.put(updated);
          done(success(updated));
        };
      });
    },
  };
}
