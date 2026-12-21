import {useEffect,useRef,useState} from 'react';
import {wishApi,type Wish,type Decision} from '../storage/wishes';
type HistoryFilter = 'all' | Decision;
const money=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'});
const date=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
const outcome=(w:Wish)=>w.decision==='bought'?'Решение: куплю':'Решение: откажусь';
const messages={
  NOT_FOUND:'Желание не найдено', READ_FAILED:'Не удалось прочитать данные. Попробуйте ещё раз',
  STORAGE_INVALID:'Данные этого браузера повреждены или имеют неподдерживаемую версию. Не очищайте их, если хотите сохранить желания',
  WRITE_FAILED:'Не удалось сохранить. Данные не изменены. Попробуйте ещё раз',
  ALREADY_DECIDED:'Решение уже принято. Обновите карточку',TOO_EARLY:'Пауза ещё не закончилась',VALIDATION:'Недопустимое решение',
};
export function Catalog({route,notice,confirmation,onNew}:{confirmation:string;route:string;notice:string;onNew:()=>void}) {
  const match=/^#\/wish\/([^/?]+)(\?from=history)?$/.exec(route);
  const id=match?.[1];
  const history=route==='#/history';
  const [data,setData]=useState<Wish[]>();
  const [total,setTotal]=useState(0);
  const [historyFilter,setHistoryFilter]=useState<HistoryFilter>('all');
  const [error,setError]=useState('');
  const [decisionError,setDecisionError]=useState('');
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [iteration,refresh]=useState(0);
  useEffect(()=>{
    let live=true;
    async function read(){
      try {
        const api=wishApi(indexedDB,Date.now);
        const result=id?await api.get(id):history?await api.history():await api.listActive();
        if(!live)return;
        if(!result.ok){setError(messages[result.error.code]);return;}
        const value=result.value;
        setError('');
        if(Array.isArray(value))setData(value);
        else if('items' in value){setData(value.items);setTotal(value.declinedTotalKopecks);}
        else setData([value]);
      } catch {if(live)setError(messages.READ_FAILED);}
    }
    void read();
    const update=()=>refresh(n=>n+1);
    const timer=setInterval(update,60000);
    window.addEventListener('focus',update);
    document.addEventListener('visibilitychange',update);
    return ()=>{live=false;clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update);};
  },[route,id,history,iteration]);
  async function decide(choice:Decision){
    if(!id||lock.current)return;
    lock.current=true;setBusy(true);setDecisionError('');
    try {
      const r=await wishApi(indexedDB,Date.now).decide(id,choice);
      if(r.ok)setData([r.value]);
      else if(r.error.code==='WRITE_FAILED'||r.error.code==='ALREADY_DECIDED')setDecisionError(messages[r.error.code]);
      else if(r.error.code==='TOO_EARLY')refresh(n=>n+1);
      else setError(messages[r.error.code]);
    } catch {setDecisionError(messages.WRITE_FAILED);}
    finally{lock.current=false;setBusy(false);}
  }
  const w=id?data?.[0]:undefined;
  const ready=w && Date.now()>=w.readyAt;
  const problem=notice||error;
  const visibleItems = history && historyFilter!=='all'
    ? data?.filter(item=>item.decision===historyFilter)
    : data;
  return <section>
    <nav><a href="#/">Желания</a> · <a href="#/history">История</a></nav>
    {id && <a href={match?.[2]?'#/history':'#/'}>Назад</a>}
    <h1>{id?w?.title||'Желание':history?'Решения':'Желания на паузе'}</h1>
    {confirmation && !id && !history && <p role="status">{confirmation}</p>}
    {!history&&!id && <>{(notice || error!==messages.STORAGE_INVALID) && <a className="action" href="#/new" onClick={onNew}>Отложить желание</a>}<p className="note">Желания хранятся только в этом браузере. Очистка данных сайта удалит их</p></>}
    {problem?<div role="alert" className="error">{problem}
      {problem===messages.READ_FAILED && <button onClick={()=>{onNew();refresh(n=>n+1);}}>Повторить</button>}
      {id && <a href="#/">К желаниям</a>}</div>:
     !data?<p aria-live={confirmation ? 'off' : 'polite'}>Загружаем…</p>:
     w?<article><strong>{money.format(w.priceKopecks/100)}</strong>
       <p>Создано {date.format(w.createdAt)}</p><p>Пауза до {date.format(w.readyAt)}</p>
       {w.decision?<><h2>{outcome(w)}</h2><p>{date.format(w.decidedAt!)}</p>{w.decision==='bought'&&<p>Покупка в сервисе не совершается</p>}<a href="#/history">В историю</a></>:
       <><h2>{ready?'Всё ещё хочется?':messages.TOO_EARLY}</h2>
       {decisionError && <p role="alert" className="error">{decisionError}</p>}
       {decisionError===messages.ALREADY_DECIDED?<button onClick={()=>{setDecisionError('');refresh(n=>n+1);}}>Обновить карточку</button>:
       <><button disabled={!ready||busy} onClick={()=>decide('bought')}>Куплю</button><button disabled={!ready||busy} onClick={()=>decide('declined')}>Откажусь</button></>}</>}
     </article>:<>
       {history && <article><h2>Сумма отказов</h2><strong>{money.format(total/100)}</strong><p>Это цены желаний, от которых вы отказались, а не подтверждённая экономия</p></article>}
       {history && <div className="history-filter">
         <label htmlFor="history-decision">Фильтр по решению</label>
         <select id="history-decision" value={historyFilter} onChange={event=>setHistoryFilter(event.currentTarget.value as HistoryFilter)}>
           <option value="all">Все</option>
           <option value="bought">Куплю</option>
           <option value="declined">Откажусь</option>
         </select>
       </div>}
       {!data.length && <p>{history?'Решений пока нет':'Пока ничего не хочется отложить'}</p>}
       {data.length>0 && visibleItems?.length===0 && <p role="status">Нет решений с таким исходом</p>}
       {visibleItems?.map(item=><article key={item.id}><a href={'#/wish/'+encodeURIComponent(item.id)+(history?'?from=history':'')}><h2>{item.title}</h2></a><strong>{money.format(item.priceKopecks/100)}</strong>
       <p>{history?outcome(item):Date.now()>=item.readyAt?'Можно решить':'Пауза ещё не закончилась'}</p><small>{date.format(item.decidedAt??item.readyAt)}</small></article>)}
     </>}
  </section>;
}
