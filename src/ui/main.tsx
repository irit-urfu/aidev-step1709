import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import './style.css';
import logo from '../../lab/lab6/images/logo.svg';
import { createWish, type NewWish } from '../features/create/create-wish';
import type { ValidationFields } from '../contracts/create-wish';

const empty = { title: '', price: '', waitHours: 48 };
const texts = {
  E_NAME: 'Введите название от 1 до 100 символов',
  E_PRICE: 'Введите цену от 0,01 до 999 999,99 ₽, не более двух знаков после запятой',
  E_WAIT: 'Выберите 24, 48 или 72 часа',
  WRITE_FAILED: 'Не удалось сохранить. Данные не изменены. Попробуйте ещё раз',
  READ_FAILED: 'Не удалось прочитать данные. Попробуйте ещё раз',
  STORAGE_INVALID: 'Данные этого браузера повреждены или имеют неподдерживаемую версию. Не очищайте их, если хотите сохранить желания',
};
const local = 'Желания хранятся только в этом браузере. Очистка данных сайта удалит их';
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });

function App() {
  const [form, showForm] = useState(location.hash === '#/new');
  const [draft, setDraft] = useState(empty);
  const [errors, setErrors] = useState<ValidationFields>({});
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState<NewWish>();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const navigate = () => { showForm(location.hash === '#/new'); setErrors({}); };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setErrors({});
    setNotice('');
    try {
      const result = await createWish(draft);
      if (result.ok) {
        setSaved(result.value);
        setDraft(empty);
        location.hash = '/';
      } else if (result.error.code === 'VALIDATION') {
        const fields = result.error.fields;
        setErrors(fields);
        requestAnimationFrame(() => (fields.title ? titleRef : priceRef).current?.focus());
      } else {
        setNotice(texts[result.error.code]);
        if (result.error.code !== 'WRITE_FAILED') location.hash = '/';
      }
    } finally { locked.current = false; setBusy(false); }
  }
  return <div className="shell">
    <header><img src={logo} alt="" width="44" height="44"/><strong>Не покупай пока</strong></header>
    {form ? <section><h1>Дай желанию немного времени</h1>
      <form noValidate onSubmit={submit}><fieldset disabled={busy} className="fields">
        <label htmlFor="title">Название</label>
        <input ref={titleRef} id="title" value={draft.title} onChange={e => setDraft({...draft,title:e.target.value})} aria-invalid={!!errors.title} aria-describedby={errors.title?'title-error':undefined}/>
        {errors.title && <p className="error" id="title-error">{texts.E_NAME}</p>}
        <label htmlFor="price">Цена, ₽</label>
        <input ref={priceRef} id="price" inputMode="decimal" placeholder="12990,50" value={draft.price} onChange={e => setDraft({...draft,price:e.target.value})} aria-invalid={!!errors.price} aria-describedby={errors.price?'price-error':undefined}/>
        {errors.price && <p className="error" id="price-error">{texts.E_PRICE}</p>}
        <fieldset className="pause"><legend>Пауза</legend>{[24,48,72].map(h => <label key={h}><input type="radio" name="pause" checked={draft.waitHours===h} onChange={()=>setDraft({...draft,waitHours:h})}/>{h} {h===48?'часов':'часа'}</label>)}</fieldset>
        {errors.waitHours && <p className="error">{texts.E_WAIT}</p>}
        <p className="note">{local}</p>
        {notice && <p role="alert" className="error">{notice}</p>}
        <button type="submit">{busy?'Сохраняем…':'Поставить на паузу'}</button>
        <button className="secondary" type="button" onClick={()=>{setDraft(empty);setNotice('');location.hash='/';}}>Отмена</button>
      </fieldset></form></section> :
      <section><h1>Желания на паузе</h1>
        {notice && <p className="error" role="alert">{notice}</p>}
        {saved && <article role="status"><small>Желание сохранено</small><h2>{saved.title}</h2><strong>{money.format(saved.priceKopecks/100)}</strong></article>}
        <a className="action" href="#/new" onClick={()=>setNotice('')}>Отложить желание</a>
        <p className="note">{local}</p></section>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
