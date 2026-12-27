import {expect,it} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {createWish} from '../../src/features/create/create-wish';
import {wishApi} from '../../src/storage/wishes';

it('orders records, enforces deadline and first decision, sums declined only',async()=>{
  const database=new IDBFactory();
  let time=0;
  const now=()=>time;
  const api=wishApi(database,now);
  for(const [id,h] of [['b',48],['a',48],['c',24]] as const) {
    await createWish({title:id,price:'1.15',waitHours:h},{database,now,uuid:()=>id});
  }
  expect(await api.listActive()).toMatchObject({ok:true,value:[{id:'c'},{id:'a'},{id:'b'}]});
  time=48*3600000-1;
  expect(await api.decide('a','declined')).toMatchObject({error:{code:'TOO_EARLY'}});
  time++;
  const [yes,no]=await Promise.all([api.decide('a','declined'),api.decide('a','bought')]);
  expect(yes).toMatchObject({ok:true,value:{decidedAt:time}});
  expect(no).toMatchObject({error:{code:'ALREADY_DECIDED'}});
  time++;
  expect(await api.decide('a','declined')).toEqual(yes);
  await api.decide('b','bought');
  expect(await api.history()).toMatchObject({ok:true,value:{items:[{id:'b'},{id:'a'}],declinedTotalKopecks:115}});
  expect(await api.listActive()).toMatchObject({value:[{id:'c'}]});
  expect(await api.get('missing')).toMatchObject({error:{code:'NOT_FOUND'}});
});
it('rejects malformed stored rows without treating them as empty',async()=>{
  const database=new IDBFactory();
  const open=database.open('ne-pokupay-poka',1);
  await new Promise<void>(resolve=>{
    open.onupgradeneeded=()=>open.result.createObjectStore('wishes',{keyPath:'id'}).add({id:'broken'});
    open.onsuccess=()=>{open.result.close();resolve();};
  });
  expect(await wishApi(database,Date.now).history()).toMatchObject({error:{code:'STORAGE_INVALID'}});
});
