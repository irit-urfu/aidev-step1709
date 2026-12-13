import {it,expect} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {wishApi} from '../../src/storage/wishes';

it('rejects a stored timestamp outside the displayable Date range',async()=>{
  const db=new IDBFactory(), req=db.open('ne-pokupay-poka',1);
  await new Promise<void>((resolve,reject)=>{
    req.onupgradeneeded=()=>req.result.createObjectStore('wishes',{keyPath:'id'}).add({
      id:'bad',title:'Дата',priceKopecks:1,waitHours:24,createdAt:8640000000000000,
      readyAt:8640000086400000,decision:null,decidedAt:null,
    });
    req.onsuccess=()=>{req.result.close();resolve();};req.onerror=()=>reject(req.error);
  });
  expect(await wishApi(db,Date.now).get('bad')).toMatchObject({error:{code:'STORAGE_INVALID'}});
});
