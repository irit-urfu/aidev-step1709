# Контракты модулей v1

MVP полностью работает в браузере. HTTP API, сервер и авторизация не нужны; этот файл фиксирует внутренний API, чтобы блоки можно было разрабатывать независимо. Модель Wish/Decision: [data-model.md](data-model.md). Имена полей — camelCase. Методы WishesApi асинхронны. Доменные вычисления синхронны и чисты.

```ts
type ErrorCode = 'VALIDATION' | 'READ_FAILED' | 'WRITE_FAILED'
  | 'STORAGE_INVALID' | 'NOT_FOUND' | 'TOO_EARLY' | 'ALREADY_DECIDED';
type AppError = { code: ErrorCode; fields?: Partial<Record<'title' | 'price' | 'waitHours', string>> };
type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };
type CreateWishInput = { title: string; price: string; waitHours: number };
type HistoryResult = { items: Wish[]; declinedTotalKopecks: number };
interface WishesApi {
  create(input: CreateWishInput): Promise<Result<Wish>>;
  listActive(): Promise<Result<Wish[]>>;
  get(id: string): Promise<Result<Wish>>;
  decide(id: string, decision: Decision): Promise<Result<Wish>>;
  history(): Promise<Result<HistoryResult>>;
}
interface Clock { now(): number }
```

Clock внедряется в реализацию; пользовательский UI не передаёт дату решения. Реализации не бросают ожидаемые ошибки хранилища наружу, а возвращают Result. Непредвиденная ошибка переводится в READ_FAILED/WRITE_FAILED на границе операции; стек пользователю не показывается.

| Метод | ФТ | Успех | Ошибки |
|---|---|---|---|
| create | 1, 2 | Сохранённое Wish с decision/decidedAt null; время и UUID из адаптера | VALIDATION + fields, READ_FAILED, WRITE_FAILED, STORAGE_INVALID |
| listActive | 3 | Только активные; порядок ФТ-3; [] допустим | READ_FAILED, STORAGE_INVALID |
| get | 4, 7 | Wish независимо от готовности и решения | NOT_FOUND, READ_FAILED, STORAGE_INVALID |
| decide | 5 | Завершённое Wish; тот же исход повторно возвращает запись без смены decidedAt | VALIDATION для недопустимого значения decision, TOO_EARLY, ALREADY_DECIDED для противоположного исхода, NOT_FOUND, READ_FAILED, WRITE_FAILED, STORAGE_INVALID |
| history | 6 | Завершённые Wish в порядке ФТ-6, сумма копеек; пусто → [] и 0 | READ_FAILED, STORAGE_INVALID |

Все методы записи могут получить READ_FAILED, если не удалось прочесть исходную запись/открыть базу до транзакции. Эти ошибки UI показывает как E_READ. Для корректного повторения UI перечитывает карточку при ALREADY_DECIDED; при NOT_FOUND отображает отсутствие желания.

Формат цены и преобразование в копейки описаны в [модели данных](data-model.md). Поле ввода имеет пример «12990,50». Ошибки fields содержат коды E_NAME/E_PRICE/E_WAIT из spec.md, локализованный текст выбирает UI. Решение вне union считается VALIDATION; внутренний вызов не считается доверенным только из-за TypeScript.

Общий UI отображает READ_FAILED → E_READ, WRITE_FAILED → E_SAVE, STORAGE_INVALID → E_STORAGE, NOT_FOUND → E_MISSING, TOO_EARLY → E_EARLY, ALREADY_DECIDED → E_DECIDED. Строки только из spec.md.

## Внутренняя операция перед записью (ДЗ 7, ФТ-1)
`validateCreateWish(input: CreateWishInput): CreateWishValidation` работает синхронно. На успех возвращает `{ ok: true, value: { title, priceKopecks, waitHours } }`; при ошибке — `{ ok: false, error: { code: 'VALIDATION', fields } }`. В fields перечислены только ошибочные поля, каждое со своим кодом (title → E_NAME, price → E_PRICE, waitHours → E_WAIT). Если неверны несколько полей, вернуть их за один вызов. Входной объект остаётся неизменным. Операция принимает объект полей по внутреннему контракту, вызывающая форма передаёт выбранную паузу явно. Правила полей — в [модели](data-model.md). Проверка выполняется до генерации идентификатора и до обращения к хранилищу.

## Пример будущего create для времени T0
`create({title: 'Наушники', price: '12990', waitHours: 48})` → Wish с `priceKopecks: 1299000`, `createdAt: 1795341600000`, `readyAt: 1795514400000`, `decision: null`, `decidedAt: null`; id — сгенерированный UUID, не имя фикстуры.

Идентификаторы `w-headphones` и прочие в testing.md — стабильные тестовые ключи для чтения/решения, внедряемые только тестами. Продуктовый генератор создаёт UUID. При now = readyAt − 1 → TOO_EARLY; при now = readyAt → decide допустим.

## Общая граница хранения
`WishRepository` предоставляет `readAll(): Promise<Result<Wish[]>>`, `read(id): Promise<Result<Wish>>`, `insert(wish): Promise<Result<Wish>>`, `resolve(id, decision, now): Promise<Result<Wish>>`. insert не перезаписывает существующий id (WRITE_FAILED); resolve выполняет все проверки и обновление атомарно. Реализация — Б-1; тестовый адаптер с тем же контрактом доступен Б-2/Б-3. Методы домена listActive/history фильтруют readAll; decide делегирует resolve. Точные типы Result/Wish общие, не копируются между блоками.

## Использование create в форме
При VALIDATION интерфейс связывает fields с полями. WRITE_FAILED сохраняет черновик на форме. READ_FAILED и STORAGE_INVALID возвращают на старт с соответствующим сообщением и возможностью заново открыть черновик. Успех возвращает сохранённое Wish, по которому отображается подтверждение.

Конкретные точки входа v1 — createWish и wishApi(factory, clock). Методы listActive, get, decide, history доступны через wishApi. insertWish — адаптер создания. Методы хранения реализованы через транзакции; отдельный экспортируемый класс WishRepository не требуется.
