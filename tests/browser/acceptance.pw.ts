import {test,expect} from '@playwright/test';

test('1000 records: local assets, layout, keyboard, list and history latency',async({page})=>{
  test.setTimeout(300000);
  const external:string[]=[];
  page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:4173/')&&!req.url().startsWith('data:'))external.push(req.url());});
  await page.goto('/');
  await expect(page.getByText('Пока ничего не хочется отложить')).toBeVisible();
  await page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>((res,rej)=>{const r=indexedDB.open('ne-pokupay-poka');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
    const tx=db.transaction('wishes','readwrite');
    const store=tx.objectStore('wishes');
    for(let i=0;i<1000;i++)store.add({id:crypto.randomUUID(),title:i===0?'<img src=x onerror=alert(1)>':'Желание '+i,priceKopecks:101,waitHours:24,
      createdAt:0,readyAt:86400000,decision:i%2?'declined':null,decidedAt:i%2?86400000:null});
    await new Promise<void>((res,rej)=>{tx.oncomplete=()=>res();tx.onabort=()=>rej(tx.error);});
    db.close();
  });
  const samples:{list:number[];history:number[]}={list:[],history:[]};
  for(let i=0;i<100;i++){
    for(const mode of ['history','list'] as const){
      const duration=await page.evaluate(async mode=>{
        const start=performance.now();
        location.hash=mode==='history'?'/history':'/';
        const label=mode==='history'?'Решения':'Желания на паузе';
        for(let frame=0;frame<300;frame++){
          await new Promise(requestAnimationFrame);
          if(document.querySelector('h1')?.textContent===label && document.querySelectorAll('article a').length===500)return performance.now()-start;
        }
        throw new Error('incomplete render');
      },mode);
      samples[mode].push(duration);
    }
  }
  for(const [mode,values] of Object.entries(samples)){
    const p95=values.sort((a,b)=>a-b)[94]; console.log(mode+' p95 ms = '+p95); expect(p95).toBeLessThanOrEqual(1000);
  }
  await expect(page.getByText('<img src=x onerror=alert(1)>',{exact:true})).toBeVisible();
  await expect(page.locator('article img')).toHaveCount(0);
  for(const width of [360,390,1440]){
    await page.setViewportSize({width,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  const link=page.getByRole('link',{name:'Отложить желание'});
  await link.focus();await page.keyboard.press('Enter');
  await expect(page.getByLabel('Название')).toBeVisible();
  expect(external).toEqual([]);
});
