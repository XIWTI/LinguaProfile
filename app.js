const main = document.querySelector('main');
const storageKey = 'linguaprofile.test.v1';
const byId = new Map(questions.map(question => [question.id, question]));
const isAnswer = value => Number.isInteger(value) && value >= 1 && value <= 5;
const paths = {
  spark: '<path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  wave: '<path d="M2 12h4l3-7 5 14 3-7h5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  mountain: '<path d="m2 20 7-11 3 4 4-8 6 15Zm12-10 2 2 2-2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l3 2"/>',
  list: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  book: '<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14"/>',
};
const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
const escapeText = value => String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
const limitation = 'Уровни условны. Индекс описывает самооценку учебных привычек и переживаний. Он не является подтверждённой вероятностью успеха. Даже при низком балле вы можете выучить язык.';
let persistent = true;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Array.isArray(saved.order) || saved.order.length !== questions.length ||
        new Set(saved.order).size !== questions.length || !saved.order.every(id => byId.has(id)) ||
        !Number.isInteger(saved.position) || saved.position < 0 || saved.position >= questions.length ||
        !Array.isArray(saved.answers) || saved.answers.length !== questions.length ||
        !saved.answers.every(value => value === null || isAnswer(value))) return null;
    saved.completed = saved.completed === true && saved.answers.every(isAnswer);
    return saved;
  } catch {
    try { localStorage.getItem(storageKey); } catch { persistent = false; }
    return null;
  }
}

let state = load();

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    persistent = true;
  } catch { persistent = false; }
}

function shuffle(values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function start() {
  const groups = factors.map(factor => shuffle(questions.filter(question => question.factor === factor.id)));
  const order = [];
  for (let round = 0; round < 6; round++) {
    const previous = byId.get(order.at(-1))?.factor;
    const mixed = shuffle(groups.map(group => group[round]));
    if (mixed[0].factor === previous) [mixed[0], mixed[1]] = [mixed[1], mixed[0]];
    order.push(...mixed.map(question => question.id));
  }
  state = { order, answers: Array(questions.length).fill(null), position: 0, completed: false };
  save();
}

function readProfile(attempt) {
  const ranked = factors.map(factor => {
    const responses = attempt.order.flatMap((id, index) => {
      const question = byId.get(id);
      if (question.factor !== factor.id) return [];
      const answer = attempt.answers[index];
      const coded = question.reverse ? 6 - answer : answer;
      const support = factor.id === 'anxiety' ? 6 - coded : coded;
      return [{ question, coded, support }];
    });
    const score = (responses.reduce((sum, response) => sum + response.coded, 0) - 6) * 100 / 24;
    const support = factor.id === 'anxiety' ? 100 - score : score;
    const focus = responses.sort((a, b) => a.support - b.support || a.question.id.localeCompare(b.question.id))[0];
    return { ...factor, score, support, focus, advice: support >= 75 ? factor.maintain : focus.question.advice };
  });
  const index = Math.round(ranked.reduce((sum, factor) => sum + factor.support, 0) / ranked.length);
  const level = index < 40 ? 'Низкая' : index < 60 ? 'Умеренная' : index < 80 ? 'Высокая' : 'Очень высокая';
  return { ranked, index, level };
}

function chart(values, demo = false) {
  const point = (index, radius) => {
    const angle = index * Math.PI / 3 - Math.PI / 2;
    return [235 + Math.cos(angle) * radius, 160 + Math.sin(angle) * radius];
  };
  const vertices = radius => values.map((_, index) => point(index, radius).join(',')).join(' ');
  const shape = values.map((value, index) => point(index, value * 1.16).join(',')).join(' ');
  return '<svg class="radar" viewBox="' + (demo ? '30 22 410 276' : '0 0 470 315') + '" role="' + (demo ? 'img' : 'group') + '" aria-label="' +
    (demo ? 'Схематичный пример лепестковой диаграммы' : 'Лепестковая диаграмма вкладов') + '">' +
    [29, 58, 87, 116].map(radius => '<polygon class="gridline" points="' + vertices(radius) + '"/>').join('') +
    values.map((_, index) => {
      const [x, y] = point(index, 116);
      return '<line class="gridline" x1="235" y1="160" x2="' + x + '" y2="' + y + '"/>';
    }).join('') +
    '<polygon class="radar-shape" points="' + shape + '"/>' +
    values.map((value, index) => {
      const [x, y] = point(index, value * 1.16);
      const [tx, ty] = point(index, 142);
      const label = index === 2 && !demo ? 'Спокойствие' : factors[index].short;
      const detail = label + ' · ' + Math.round(value) + ' / 100 вклада';
      const control = demo ? '' : ' tabindex="0" role="img" aria-label="' + detail + '" data-axis="' + detail + '"';
      return '<g' + control + '><circle class="radar-point" cx="' + x + '" cy="' + y + '" r="4"/><text x="' + tx + '" y="' + ty +
        '" dominant-baseline="middle" text-anchor="middle">' + label + '</text></g>';
    }).join('') + '</svg>';
}

function home() {
  const active = state && !state.completed;
  const profile = state?.completed ? readProfile(state) : null;
  const values = profile ? profile.ranked.map(factor => factor.support) : [80, 75, 59, 89, 70, 68];
  const mapTitle = profile ? 'Вклад факторов в ваш индекс готовности' : 'Пример языкового профиля';
  return `
    <section class="hero" data-enter>
      <div class="wrap panorama">
      <div class="hero-copy">
        <h1>Ваш языковой<br>профиль</h1>
        <p>Узнайте, что помогает вам учить иностранный язык, и получите личный план занятий на 30 дней.</p>
        <div class="facts"><span>${icon('list')}36 утверждений</span><span>${icon('clock')}7–10 минут</span></div>
        <div class="actions">
          <a class="button primary" href="${state?.completed ? '#results' : '#test'}">${state?.completed ? 'Открыть результаты' : active ? 'Продолжить тест' : 'Пройти тест'}</a>
          <a class="button secondary" href="#science">Как устроен тест</a>
          ${state ? '<button class="text-button" data-reset>Начать заново</button>' : ''}
        </div>
      </div>
      <div class="hero-visual" data-visual>
        <svg class="birds" viewBox="0 0 145 79" fill="currentColor" aria-hidden="true">
          <defs><path id="wing" d="M0 0Q10 -1 16 6Q23 -2 34 -2Q24 1 16 10Q11 4 0 0"/></defs>
          <use href="#wing" transform="translate(6 44) rotate(-8) scale(.73)"/>
          <use href="#wing" transform="translate(54 17) rotate(9)"/>
          <use href="#wing" transform="translate(114 10) rotate(-14) scale(.54)"/>
          <use href="#wing" transform="translate(95 49) rotate(4) scale(.43)"/>
        </svg>
        <div class="map" role="img" aria-label="${mapTitle}" title="${mapTitle}">
          ${chart(values, true)}
          ${factors.map(factor => {
            const label = profile && factor.id === 'anxiety' ? 'Спокойствие' : factor.short;
            return '<span class="map-label">' + icon(factor.icon) + label + '</span>';
          }).join('')}
        </div>
      </div>
      </div>
    </section>
    <section class="section overview wrap">
      <h2>Что оценивает тест</h2><p class="overview-lead">Шесть факторов складываются в ваш языковой профиль. Ответы остаются на вашем устройстве.</p>
      <div class="factor-grid">${factors.map(factor => '<article class="card factor"><span class="tile-icon">' + icon(factor.icon) +
        '</span><h3>' + factor.name + '</h3><p>' + factor.intro + '</p></article>').join('')}</div>
    </section>
    <section class="science-banner wrap"><span class="tile-icon">${icon('book')}</span><div><h2>Научная основа</h2><p>В авторском опроснике использованы концепции мотивации, самоэффективности, языковой тревожности, саморегуляции и настойчивости. По ответам вы получите рекомендации и план практики на 30 дней.</p></div><a href="#science" class="button secondary">Методика и источники</a></section>`;
}

function quiz() {
  const { position, order, answers } = state;
  const answered = answers.filter(isAnswer).length;
  const question = byId.get(order[position]);
  return `<section class="quiz-page narrow">
    <a class="back-link" href="#home">На главную</a>
    <div class="quiz-meta"><strong>Утверждение ${position + 1} из ${order.length}</strong><span data-count>Ответов: ${answered} из ${order.length}</span></div>
    <progress aria-label="Число данных ответов" value="${answered}" max="${order.length}"></progress>
    <form class="card question" id="question">
      <h1 tabindex="-1" id="statement">${question.statement}</h1>
      <p id="prompt">Вспомните свой обычный опыт изучения одного иностранного языка и выберите ответ.</p>
      <fieldset aria-labelledby="statement" aria-describedby="prompt">
        ${options.map((option, index) => '<label class="answer"><input type="radio" name="response" value="' + (index + 1) + '"' +
          (answers[position] === index + 1 ? ' checked' : '') + ' required><span>' + option + '</span></label>').join('')}
      </fieldset>
      <div class="quiz-controls"><button class="button secondary" type="button" data-prev ${position === 0 ? 'disabled' : ''}>Назад</button><button class="button primary" type="submit" ${answers[position] === null ? 'disabled' : ''}>${position === order.length - 1 ? 'Показать результат' : 'Далее'}</button></div>
    </form>
    <div class="quiz-bottom"><span data-storage role="status">${persistent ? 'Ответы сохраняются в этом браузере' : 'Хранилище браузера недоступно. Прогресс сохранится до закрытия или обновления страницы.'}</span><button class="text-button" data-reset>Начать заново</button></div>
  </section>`;
}

function results() {
  const { ranked, index, level } = readProfile(state);
  const sorted = [...ranked].sort((a, b) => b.support - a.support);
  const priorities = [...ranked].sort((a, b) => a.support - b.support).slice(0, 2);
  const strengths = sorted.filter(factor => factor.support >= 60 && !priorities.includes(factor)).slice(0, 2);
  const valueLabel = factor => Math.round(factor.score) + ' / 100';
  const rankLabel = factor => factor.id === 'anxiety' ? 'Спокойствие в языковых ситуациях' : factor.name;
  const plan = [
    ['Дни 1–7', rankLabel(priorities[0]), priorities[0].advice + ' Отметьте исходное состояние и выполните выбранное упражнение дважды.'],
    ['Дни 8–14', rankLabel(priorities[1]), priorities[1].advice + ' Сохраните первое упражнение и попробуйте второе в два разных дня.'],
    ['Дни 15–21', 'Практика в одной ситуации', 'Выберите посильную задачу на своём языке и примените оба приёма. После занятия коротко запишите, что помогло.'],
    ['Дни 22–30', 'Проверка изменений', 'Повторите задание первой недели в похожих условиях. Сравните записи и выберите одну привычку на следующий месяц. При желании пройдите тест повторно.'],
  ];
  return `<section class="report">
    <div class="page-head"><h1>Ваш профиль</h1><p>Результаты по шести факторам и план практики на 30 дней.</p>
      <div class="actions print-hide"><button class="button primary" data-print>Сохранить в PDF</button><button class="button secondary" data-reset>Пройти снова</button></div></div>
    <div class="result-grid">
      <article class="card result-summary"><h2>Индекс готовности</h2>
        <div class="gauge"><svg viewBox="0 0 160 160" aria-hidden="true"><circle class="gauge-track" cx="80" cy="80" r="69"/><circle class="gauge-value" cx="80" cy="80" r="69" pathLength="100" stroke-dasharray="${index} 100"/></svg><div><strong>${index}</strong><small>из 100</small></div></div>
        <h3>${level} готовность</h3><p>${limitation}</p>
      </article>
      <article class="card chart-card"><h2>Карта готовности</h2>${chart(ranked.map(factor => factor.support))}<p>Чем дальше точка от центра, тем выше вклад фактора. Спокойствие на диаграмме равно 100 минус балл тревожности.</p><p class="axis-detail print-hide" data-axis-detail aria-hidden="true">Выберите подпись на диаграмме, чтобы увидеть значение.</p></article>
    </div>
    <section class="card report-card"><h2>Баллы по факторам</h2><div class="bars">${ranked.map(factor => `
      <div class="bar"><div><strong>${factor.name}</strong><span>${valueLabel(factor)}</span></div>
      <meter min="0" max="100" value="${factor.score}" class="${factor.id === 'anxiety' ? 'anxiety' : ''}" aria-label="${factor.name}">${valueLabel(factor)}</meter>
      <small>${factor.id === 'anxiety' ? 'Чем выше балл, тем чаще или сильнее волнение по вашим ответам.' : factor.intro}</small></div>`).join('')}</div></section>
    <div class="result-grid insights">
      <section class="card report-card"><h2>Сильные стороны</h2>${strengths.length ? '<ul>' + strengths.map(factor => '<li><strong>' + rankLabel(factor) + '.</strong> ' +
        (factor.id === 'anxiety' ? 'По вашим ответам, в языковых ситуациях вам сравнительно легко сохранять спокойствие.' : factor.intro) + '</li>').join('') +
        '</ul>' : '<p>По вашим ответам ни один фактор пока не достиг условных 60 баллов вклада. Начните с одного посильного действия из плана.</p>'}</section>
      <section class="card report-card"><h2>Зоны развития</h2><p>${priorities.every(factor => factor.support >= 75) ? 'По вашим ответам все факторы хорошо поддерживают учёбу. Начните с закрепления этих привычек.' : 'Начните с факторов, у которых сейчас самый низкий вклад в ваш индекс.'}</p><ul>${priorities.map(factor => '<li>' + rankLabel(factor) + ' · ' + Math.round(factor.support) + ' / 100 вклада</li>').join('')}</ul></section>
    </div>
    <section class="section recommendations"><h2>Рекомендации по вашим ответам</h2><div class="factor-grid">${ranked.map(factor => `
      <article class="card factor"><span class="tile-icon">${icon(factor.icon)}</span><h3>${factor.name}</h3>
      <p>${factor.interpretation[factor.support >= 75 ? 2 : factor.support >= 50 ? 1 : 0]}</p>
      <p>${factor.advice}</p></article>`).join('')}</div></section>
    <section class="section"><h2>План на 30 дней</h2><div class="plan-grid">${plan.map(([days, title, copy]) => '<article class="card factor"><small class="period">' + days +
      '</small><h3>' + title + '</h3><p>' + copy + '</p></article>').join('')}</div></section>
    <p class="report-note print-hide"><a href="#science">Как рассчитаны результаты</a></p>
  </section>`;
}

function science() {
  return `<div class="reading">
    <header class="page-head"><h1>Научная основа</h1><p>Какие идеи лежат в основе опросника и что означают его баллы.</p></header>
    <section class="section"><h2>Шесть факторов</h2><div class="factor-grid">${factors.map(factor => '<article class="card factor"><span class="tile-icon">' +
      icon(factor.icon) + '</span><h3>' + factor.name + '</h3><p>' + factor.meaning + '</p></article>').join('')}</div></section>
    <section class="card report-card"><h2>Как рассчитываются баллы</h2><ol class="method">
      <li>Каждый ответ получает от 1 до 5. Для обратных утверждений значение меняется по формуле <code>6 − ответ</code>.</li>
      <li>Сумма шести ответов по фактору лежит между 6 и 30. Балл фактора равен <code>(сумма − 6) × 100 / 24</code>.</li>
      <li>Вклад тревожности равен <code>100 − балл тревожности</code>. Остальные факторы входят напрямую. Индекс — округлённое среднее шести вкладов без промежуточного округления. Их веса одинаковы, поскольку для авторского теста нет подтверждённых коэффициентов.</li>
      <li>Индекс 0–39 означает низкую готовность, 40–59 — умеренную, 60–79 — высокую, 80–100 — очень высокую. Классификация применяется к округлённому индексу.</li>
      <li>При вкладе от 75 сайт предлагает закрепить привычку. При меньшем вкладе упражнение берётся из утверждения с наименьшим вкладом ответа. План начинается с двух факторов с наименьшим вкладом.</li>
    </ol></section>
    <section class="card report-card"><h2>Границы применения</h2><p>${limitation}</p>
      <p>Это авторский школьный опросник на основе научных идей. Утверждения составлены для проекта, включая шкалу тревожности, разработанную по мотивам исследований FLCAS. Результат зависит от ситуации и опыта, который вы вспоминаете. Его назначение — самоанализ и планирование практики.</p>
      <p>Опроснику требуется апробация. Она включает проверку понятности формулировок, устойчивости результатов и обоснованности интерпретации каждого фактора.</p></section>
    <section class="section"><h2>Публикации</h2><ol class="sources">${sources.map(([authors, year, title, journal, doi]) =>
      '<li class="card"><p>' + authors + ' · ' + year + '</p><a lang="en" href="https://doi.org/' + doi + '">' + title + '</a><small lang="en">' + journal + '</small></li>').join('')}</ol></section>
  </div>`;
}

function about() {
  return `<div class="reading">
    <header class="page-head"><h1>О проекте</h1><p>«Влияние индивидуально-психологических особенностей на успешность изучения иностранных языков: разработка интерактивного онлайн-теста»</p></header>
    <div class="result-grid"><section class="card report-card"><h2>Актуальность</h2><p>Даже при одинаковых учебных материалах люди по-разному организуют практику, реагируют на ошибки и сохраняют интерес. Опросник помогает заметить эти различия в собственном опыте.</p></section>
    <section class="card report-card"><h2>Цель разработки</h2><p>Создать доступный интерактивный инструмент для самооценки шести факторов и подбора посильных действий для самостоятельного обучения.</p></section></div>
    <section class="card report-card"><h2>Практическая значимость</h2><p>После 36 утверждений сайт показывает профиль, помогает выбрать учебные приоритеты и предлагает упражнения на 30 дней. Результаты можно распечатать или сохранить в PDF для личного использования.</p><p>Ответы и расчёты остаются в браузере. Прогресс сохраняется на текущем устройстве при доступном хранилище.</p></section>
    <section class="card report-card"><h2>Автор проекта</h2><dl class="author">${Object.entries({ 'ФИО': author.name, 'Класс': author.grade, 'Школа': author.school, 'Год': author.year }).map(([key, value]) =>
      '<div><dt>' + key + '</dt><dd>' + escapeText(value) + '</dd></div>').join('')}</dl></section>
  </div>`;
}

function render(focus = true) {
  const route = location.hash.slice(1);
  if (route === 'test' && !state) start();
  const page = { home, test: state?.completed ? results : quiz, results: state?.completed ? results : home, science, about };
  const key = Object.hasOwn(page, route) ? route : 'home';
  main.className = page[key] === home ? 'landing' : 'wrap inner';
  main.dataset.page = page[key].name;
  main.innerHTML = page[key]();
  const titles = { home: 'ваш языковой профиль', test: state?.completed ? 'результаты' : 'тест', results: 'результаты', science: 'научная основа', about: 'о проекте' };
  document.title = 'LinguaProfile — ' + titles[key];
  for (const link of document.querySelectorAll('.header nav a')) {
    if (link.hash === '#' + key) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (focus) {
    window.scrollTo(0, 0);
    (main.querySelector('#statement') || main).focus({ preventScroll: true });
  }
}

function go(route) {
  if (location.hash === '#' + route) render();
  else location.hash = route;
}

main.addEventListener('change', event => {
  if (event.target.name !== 'response') return;
  state.answers[state.position] = Number(event.target.value);
  save();
  const answered = state.answers.filter(isAnswer).length;
  main.querySelector('[data-count]').textContent = 'Ответов: ' + answered + ' из ' + questions.length;
  main.querySelector('progress').value = answered;
  main.querySelector('[type=submit]').disabled = false;
  if (!persistent) main.querySelector('[data-storage]').textContent = 'Хранилище браузера недоступно. Прогресс сохранится до закрытия или обновления страницы.';
});

main.addEventListener('submit', event => {
  if (event.target.id !== 'question') return;
  event.preventDefault();
  if (!isAnswer(state.answers[state.position])) return;
  if (state.position < questions.length - 1) {
    state.position++;
    save();
    render();
    return;
  }
  const missing = state.answers.findIndex(value => !isAnswer(value));
  if (missing >= 0) {
    state.position = missing;
    save();
    render();
    return;
  }
  state.completed = true;
  save();
  go('results');
});

main.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-prev')) {
    state.position--;
    save();
    render();
  }
  if (button.hasAttribute('data-print')) window.print();
  if (button.hasAttribute('data-reset')) {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', 'restart-heading');
    dialog.innerHTML = '<form method="dialog"><h2 id="restart-heading">Начать заново?</h2><p>Текущие ответы будут заменены новым прохождением.</p><div class="quiz-controls"><button class="button secondary" value="cancel" autofocus>Отмена</button><button class="button primary" value="restart">Начать заново</button></div></form>';
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (dialog.returnValue === 'restart') {
        start();
        go('test');
      } else button.focus();
    });
    document.body.append(dialog);
    dialog.showModal();
  }
});

document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
for (const eventName of ['focusin', 'pointerover']) {
  main.addEventListener(eventName, event => {
    const axis = event.target.closest('[data-axis]');
    if (axis) main.querySelector('[data-axis-detail]').textContent = axis.dataset.axis;
  });
}
addEventListener('hashchange', () => render());
render(false);

