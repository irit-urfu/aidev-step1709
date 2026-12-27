// Run through the connected Figma use_figma tool; this is design authoring, not app code.
await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('0:1'));
if ($fig.query('FRAME[name^="Э-1 Желания —"]').length) throw new Error('Screens already exist: read the ledger before retrying');
const variables = await figma.variables.getLocalVariablesAsync();
const local = Object.fromEntries(variables.filter(v => !v.remote).map(v => [v.name, v.id]));
const v = name => $fig.getVar(local[name]);
const paint = name => [{ type: 'SOLID', color: v(name) }];
const text = (characters, role = 'body', color = 'text/primary', extra = {}) => $fig.text({
  name: characters.slice(0, 45), characters, textStyle: $fig.getStyle(role),
  fills: paint(color), textAutoResize: 'HEIGHT', layoutSizingHorizontal: 'FILL', ...extra,
});
const vertical = (name, children, extra = {}) => $fig.autoLayout({
  name, layoutMode: 'VERTICAL', itemSpacing: v('space/16'),
  layoutSizingHorizontal: 'FILL', fills: [], ...extra,
}, children);
const allComponents = {};
const record = (name, component) => (allComponents[name] = component, component);
const svgSource = {
  pause: '<path d="M8 5v14M16 5v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  'arrow-left': '<path d="M19 12H5m6-6-6 6 6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  warning: '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 3h.01"/>',
};
const icons = {};
for (const [name, path] of Object.entries(svgSource)) {
  icons[name] = record('icon/' + name, $fig.svgComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#315648" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>',
    { name: 'icon/' + name, x: -2400, y: Object.keys(icons).length * 60 },
  ));
}
const logo = record('Logo', $fig.svgComponent(LOGO_SOURCE.replace('width="240" height="240"', 'width="40" height="40"'), { name: 'Logo / Бирка-пауза', x: -2300, y: 0 }));
const brand = record('Brand', $fig.component({
  name: 'Brand', layoutMode: 'HORIZONTAL', counterAxisAlignItems: 'CENTER',
  itemSpacing: v('space/12'), width: 350, layoutSizingVertical: 'HUG', fills: [],
}, [$fig.instance(logo, { width: 40, height: 40 }), text('Не покупай\nпока', 'brand')]));
const buttons = [];
for (const tone of ['primary', 'secondary']) {
  for (const state of ['default', 'focus', 'disabled', 'busy']) {
    buttons.push($fig.component({
      name: 'Tone=' + tone + ', State=' + state, layoutMode: 'HORIZONTAL',
      counterAxisAlignItems: 'CENTER', primaryAxisAlignItems: 'CENTER',
      width: 350, minHeight: 48, layoutSizingVertical: 'HUG',
      paddingTop: v('space/12'), paddingBottom: v('space/12'),
      paddingLeft: v('space/16'), paddingRight: v('space/16'), itemSpacing: v('space/8'),
      cornerRadius: v('radius/10'),
      fills: paint(tone === 'primary' && state !== 'disabled' ? 'accent/ink' : state === 'disabled' ? 'accent/soft' : 'surface/default'),
      strokes: paint('accent/ink'), strokeWeight: state === 'focus' ? 2 : 1,
    }, [text(state === 'busy' ? 'Сохраняем…' : 'Действие', 'label', tone === 'primary' && state !== 'disabled' ? 'surface/default' : 'text/primary', { textAlignHorizontal: 'CENTER' }).textProp('Label')]));
  }
}
const buttonSet = record('Button', $fig.variants({ name: 'Button' }, buttons));
const button = (label, tone = 'primary', state = 'default') => $fig.instance(buttonSet, { name: label, layoutSizingHorizontal: 'FILL', props: { Tone: tone, State: state, Label: label } });
const fields = [];
for (const state of ['default', 'focus', 'error', 'disabled']) {
  fields.push($fig.component({ name: 'State=' + state, layoutMode: 'VERTICAL', itemSpacing: v('space/8'), width: 350, layoutSizingVertical: 'HUG', fills: [] }, [
    text('Поле', 'label').textProp('Label'),
    $fig.autoLayout({ name: 'Input', layoutMode: 'HORIZONTAL', width: 350, layoutSizingHorizontal: 'FILL', minHeight: 48, paddingTop: v('space/12'), paddingBottom: v('space/12'), paddingLeft: v('space/16'), paddingRight: v('space/16'), cornerRadius: v('radius/10'), fills: paint('surface/default'), strokes: paint(state === 'error' ? 'error/ink' : state === 'focus' ? 'accent/ink' : 'border/default'), strokeWeight: state === 'focus' ? 2 : 1 }, [text('Значение').textProp('Value')]),
    text('Ошибка', 'caption', 'error/ink', { visible: state === 'error' }).textProp('Error').booleanProp('Show Error'),
  ]));
}
const fieldSet = record('Field', $fig.variants({ name: 'Field' }, fields));
const field = (label, value, error = '') => $fig.instance(fieldSet, { name: label, layoutSizingHorizontal: 'FILL', props: { State: error ? 'error' : 'default', Label: label, Value: value, Error: error || ' ', 'Show Error': !!error } });
const messages = [];
for (const tone of ['info', 'error']) messages.push($fig.component({
  name: 'Tone=' + tone, layoutMode: 'HORIZONTAL', counterAxisAlignItems: 'MIN',
  width: 350, layoutSizingVertical: 'HUG', itemSpacing: v('space/12'),
  paddingTop: v('space/16'), paddingBottom: v('space/16'), paddingLeft: v('space/16'), paddingRight: v('space/16'),
  cornerRadius: v('radius/10'), fills: paint(tone === 'error' ? 'error/soft' : 'accent/soft'),
}, [$fig.instance(icons[tone === 'error' ? 'warning' : 'clock']), text('Сообщение', 'body', tone === 'error' ? 'error/ink' : 'text/primary').textProp('Text')]));
const messageSet = record('Message', $fig.variants({ name: 'Message' }, messages));
const message = (value, error = false) => $fig.instance(messageSet, { name: error ? 'Ошибка' : 'Подсказка', layoutSizingHorizontal: 'FILL', props: { Tone: error ? 'error' : 'info', Text: value } });
const wishCard = record('WishCard', $fig.component({
  name: 'WishCard', layoutMode: 'VERTICAL', width: 350, layoutSizingVertical: 'HUG', itemSpacing: v('space/12'),
  paddingTop: v('space/16'), paddingBottom: v('space/16'), paddingLeft: v('space/16'), paddingRight: v('space/16'),
  cornerRadius: v('space/16'), fills: paint('surface/default'), strokes: paint('border/default'), strokeWeight: 1,
}, [text('Название', 'label').textProp('Title'), text('12 990 ₽', 'price').textProp('Price'),
  text('Можно решить', 'body', 'accent/ink').textProp('Status'), text('Дата', 'caption', 'text/secondary').textProp('Date')]));
const card = (title, price, status, date) => $fig.instance(wishCard, { name: title, layoutSizingHorizontal: 'FILL', props: { Title: title, Price: price, Status: status, Date: date } });
const nav = record('Navigation', $fig.component({
  name: 'Navigation', layoutMode: 'HORIZONTAL', width: 350, layoutSizingVertical: 'HUG', itemSpacing: v('space/12'), fills: [],
}, [button('Желания', 'secondary'), button('История', 'secondary')]));
const E = {
  read: 'Не удалось прочитать данные. Попробуйте ещё раз',
  save: 'Не удалось сохранить. Данные не изменены. Попробуйте ещё раз',
  storage: 'Данные этого браузера повреждены или имеют неподдерживаемую версию. Не очищайте их, если хотите сохранить желания',
  local: 'Желания хранятся только в этом браузере. Очистка данных сайта удалит их',
  total: 'Это цены желаний, от которых вы отказались, а не подтверждённая экономия',
};
const keyboard = 'Механическая клавиатура для ночных приключений и очень длинных рабочих переписок';
const screens = [
  [1, 'Желания', ['загрузка', 'список', 'пусто', 'ошибка чтения', 'повреждение'], 'список'],
  [2, 'Отложить желание', ['форма', 'ошибки полей', 'ошибка сохранения'], 'форма'],
  [3, 'Желание', ['загрузка', 'ожидание', 'готово', 'куплю', 'отказ', 'не найдено', 'ошибка чтения', 'повреждение', 'ошибка решения', 'конфликт решения'], 'готово'],
  [4, 'История', ['загрузка', 'история', 'пусто', 'ошибка чтения', 'повреждение'], 'история'],
];
const screenContent = (number, state) => {
  const items = [];
  const add = (...nodes) => items.push(...nodes);
  if (number === 1) {
    add(text('Желания на паузе', 'heading/large'));
    if (state === 'загрузка') add(message('Загружаем желания…'));
    if (state === 'список') add(card('Наушники', '12 990 ₽', 'Можно решить', 'Пауза до 22.11.2026, 15:00 (UTC+5)'), card(keyboard, '8 490,50 ₽', 'Пауза ещё не закончилась', 'Пауза до 24.11.2026, 15:00 (UTC+5)'));
    if (state === 'пусто') add(message('Пока ничего не хочется отложить'));
    if (state === 'ошибка чтения') add(message(E.read, true), button('Повторить'));
    if (state === 'повреждение') add(message(E.storage, true));
    add(button('Отложить желание', 'primary', state === 'повреждение' ? 'disabled' : 'default'), text(E.local, 'caption', 'text/secondary'));
  }
  if (number === 2) {
    add(text('Дай желанию немного времени', 'heading/large'));
    const invalid = state === 'ошибки полей';
    add(field('Название', invalid ? ' ' : 'Наушники', invalid ? 'Введите название от 1 до 100 символов' : ''), field('Цена, ₽', invalid ? '0' : '12990', invalid ? 'Введите цену от 0,01 до 999 999,99 ₽, не более двух знаков после запятой' : ''),
      text('Пауза', 'label'),
      $fig.autoLayout({ name: 'Выбор паузы', layoutMode: 'HORIZONTAL', layoutSizingHorizontal: 'FILL', itemSpacing: v('space/8'), fills: [] }, [button('24 часа', 'secondary'), button('48 часов'), button('72 часа', 'secondary')]),
      text(E.local, 'caption', 'text/secondary'));
    if (state === 'ошибка сохранения') add(message(E.save, true));
    add(button('Поставить на паузу'), button('Отмена', 'secondary'));
  }
  if (number === 3) {
    add(button('Назад', 'secondary'));
    if (state === 'загрузка') add(message('Загружаем желание…'));
    else if (state === 'не найдено') add(text('Желание', 'heading/large'), message('Желание не найдено', true), button('К желаниям'));
    else if (state === 'ошибка чтения') add(text('Желание', 'heading/large'), message(E.read, true), button('Повторить'));
    else if (state === 'повреждение') add(text('Желание', 'heading/large'), message(E.storage, true), button('К желаниям', 'secondary'));
    else {
      const wait = state === 'ожидание', bought = state === 'куплю';
      add(card(wait ? keyboard : bought ? 'Лампа' : 'Наушники', wait ? '8 490,50 ₽' : bought ? '4 500 ₽' : '12 990 ₽',
        wait ? 'Пауза ещё не закончилась' : bought ? 'Решение: куплю' : state === 'отказ' ? 'Решение: откажусь' : 'Можно решить',
        wait ? 'Создано 22.11.2026, 15:00 (UTC+5)\nПауза до 24.11.2026, 15:00 (UTC+5)' : bought ? 'Создано 19.11.2026, 15:00 (UTC+5)\nПауза до 20.11.2026, 15:00 (UTC+5)' : 'Создано 20.11.2026, 15:00 (UTC+5)\nПауза до 22.11.2026, 15:00 (UTC+5)'));
      if (bought || state === 'отказ') {
        add(text('Решение принято ' + (bought ? '21' : '22') + '.11.2026, 15:00 (UTC+5)', 'caption', 'text/secondary'));
        if (bought) add(message('Покупка в сервисе не совершается'));
        add(button('В историю'));
      } else if (state === 'конфликт решения') add(message('Решение уже принято. Обновите карточку', true), button('Обновить карточку'));
      else {
        if (!wait) add(text('Всё ещё хочется?', 'heading/section'));
        if (state === 'ошибка решения') add(message(E.save, true));
        add(button('Куплю', 'secondary', wait ? 'disabled' : 'default'), button('Откажусь', 'primary', wait ? 'disabled' : 'default'));
      }
    }
  }
  if (number === 4) {
    add(text('Решения', 'heading/large'));
    if (state === 'загрузка') add(message('Загружаем решения…'));
    if (state === 'история' || state === 'пусто') {
      add(text('Сумма отказов', 'label'), text(state === 'пусто' ? '0 ₽' : '12 990 ₽', 'price'), text(E.total, 'caption', 'text/secondary'));
      if (state === 'история') add(card('Наушники', '12 990 ₽', 'Решение: откажусь', '22.11.2026, 15:00 (UTC+5)'), card('Лампа', '4 500 ₽', 'Решение: куплю', '21.11.2026, 15:00 (UTC+5)'));
      else add(message('Решений пока нет'), button('К желаниям', 'secondary'));
    }
    if (state === 'ошибка чтения') add(message(E.read, true), button('Повторить'));
    if (state === 'повреждение') add(message(E.storage, true), button('К желаниям', 'secondary'));
  }
  return items;
};
const built = [];
for (const [number, title, states, normal] of screens) {
  const variants = states.map(state => [state, false]).concat([[normal, true]]);
  variants.forEach(([state, desktop], index) => {
    const name = `Э-${number} ${title} — ${state} — ${desktop ? 'десктоп' : 'телефон'}`;
    const content = vertical('Содержание', screenContent(number, state), { width: desktop ? 640 : 350, layoutSizingHorizontal: 'FIXED' });
    const frame = $fig.autoLayout({ name, x: desktop ? 5600 : index * 470, y: (number - 1) * 1280,
      width: desktop ? 1440 : 390, height: desktop ? 1000 : 844,
      layoutMode: 'VERTICAL', layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED',
      itemSpacing: v('space/24'), paddingTop: v('space/24'), paddingBottom: v('space/24'),
      paddingLeft: desktop ? 160 : v('space/20'), paddingRight: desktop ? 160 : v('space/20'),
      counterAxisAlignItems: desktop ? 'CENTER' : 'MIN', fills: paint('bg/paper'), clipsContent: false,
    }, [$fig.instance(brand, { layoutSizingHorizontal: 'FILL' }), $fig.instance(nav, { layoutSizingHorizontal: 'FILL' }), content]);
    built.push({ frame, number, state, device: desktop ? 'desktop' : 'phone', name });
  });
}
await $fig.done();
// Grid component variants using measured bounds (the builder intentionally does not grid sets).
for (const [index, set] of [buttonSet, fieldSet, messageSet].entries()) {
  const node = set.node, cellW = Math.max(...node.children.map(n => n.width)), cellH = Math.max(...node.children.map(n => n.height));
  node.children.forEach((child, i) => { child.x = 24 + (i % 2) * (cellW + 24); child.y = 24 + Math.floor(i / 2) * (cellH + 24); });
  node.resizeWithoutConstraints(2 * cellW + 72, Math.ceil(node.children.length / 2) * (cellH + 24) + 24);
  node.x = -1900; node.y = index * 1400;
}
for (const [name, component] of Object.entries(allComponents)) {
  if (!['Button', 'Field', 'Message'].includes(name) && !name.startsWith('icon/')) component.set({ x: -900, y: 300 + Object.keys(allComponents).indexOf(name) * 320 });
}
await $fig.done();
return {
  pageId: '0:1', components: Object.fromEntries(Object.entries(allComponents).map(([name, node]) => [name, node.node.id])),
  frames: built.map(({ frame, ...metadata }) => ({ ...metadata, id: frame.node.id, width: frame.node.width, height: frame.node.height })),
  themeId: 'VariableCollectionId:2:21',
};
