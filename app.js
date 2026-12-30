const layouts = {
  uk: ['йцукенгшщзхї','фівапролджєʼ','ґячсмитьбю.', ' '],
  en: ['qwertyuiop[]','asdfghjkl;', "zxcvbnm,./", ' ']
};
const byId = id => document.getElementById(id);
const input = byId('input');
const prompt = byId('prompt');
const progress = byId('progress');
const keyboard = byId('keyboard');
const keyboardToggle = byId('keyboard-toggle');
const hint = byId('hint');
const buttons = document.querySelectorAll('[data-lang]');
const collectionButtons = document.querySelectorAll('[data-collection]');
const lessonIndex = {lessons: {uk: 0, en: 0}, sonnets: {uk: 0, en: 0}};
let collection = 'lessons';

function activeLessons() {
  return collections[collection][language];
}
const storageKey = 'druk-completed-v1';
const completed = loadCompleted();

function loadCompleted() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    // Local file storage can be disabled by the browser.
  }
  return {
    uk: new Set(Array.isArray(saved?.uk) ? saved.uk : []),
    en: new Set(Array.isArray(saved?.en) ? saved.en : [])
  };
}

function saveProgress() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      uk: [...completed.uk],
      en: [...completed.en]
    }));
  } catch {
    // Progress remains available for the current page session.
  }
}

function markCompleted() {
  completed[language].add(phrase);
  saveProgress();
  renderLessons();
}

function renderLessons() {
  const list = byId('lesson-list');
  list.replaceChildren();
  let total = 0;
  for (const [index, exercise] of activeLessons().entries()) {
    const button = document.createElement('button');
    const done = completed[language].has(exercise);
    const number = index + 1;
    button.type = 'button';
    button.className = done ? 'lesson-button completed' : 'lesson-button';
    const preview = document.createElement('span');
    preview.className = 'lesson-preview';
    const firstLine = exercise.split('\n', 1)[0];
    preview.textContent = number + '. ' + firstLine;
    button.append(preview);
    button.title = firstLine;
    button.setAttribute('aria-label', 'Вправа ' + number + (done ? ', пройдена. ' : '. ') + firstLine);
    button.setAttribute('aria-current', String(index === lessonIndex[collection][language]));
    if (done) {
      total++;
      const check = document.createElement('span');
      check.className = 'lesson-check';
      check.textContent = '✓';
      check.setAttribute('aria-hidden', 'true');
      button.append(check);
    }
    button.addEventListener('click', () => {
      lessonIndex[collection][language] = index;
      reset(true);
    });
    list.append(button);
  }
  byId('lesson-count').textContent = 'Пройдено ' + total + ' із ' + activeLessons().length;
  byId('clear-progress').disabled = total === 0;
  byId('shuffle').disabled = activeLessons().length < 2;
}
let language = 'uk';
let phrase, position, attempts, startedAt, finishedAt, timer, letters, keys;

function reset(focus) {
  clearInterval(timer);
  phrase = activeLessons()[lessonIndex[collection][language]];
  position = attempts = startedAt = finishedAt = 0;
  input.value = '';
  input.readOnly = false;
  prompt.lang = input.lang = language;
  progress.max = phrase.length;
  letters = [];
  prompt.replaceChildren();
  prompt.scrollTop = 0;
  for (const token of phrase.match(/\S+|[ \n]/g)) {
    const group = document.createElement('span');
    if (token === '\n') group.className = 'line-break';
    else if (token !== ' ') group.className = 'word';
    for (const character of token) {
      const letter = document.createElement('span');
      letter.textContent = character;
      letters.push(letter);
      group.append(letter);
    }
    prompt.append(group);
  }

  byId('keyboard-caption').textContent = language === 'uk' ? 'Українська · Mac ISO' : 'English · QWERTY';
  keys = new Map();
  keyboard.replaceChildren();
  for (const row of layouts[language]) {
    const element = document.createElement('div');
    element.className = 'keyboard-row';
    for (const character of row) {
      const key = document.createElement('span');
      key.className = character === ' ' ? 'key space' : 'key';
      key.textContent = character === ' ' ? '␣' : character;
      keys.set(character, key);
      element.append(key);
    }
    if (row === layouts[language][2]) {
      const shift = document.createElement('span');
      shift.className = 'key shift';
      shift.textContent = '⇧';
      element.prepend(shift);
      keys.set('Shift', shift);
    }
    keyboard.append(element);
  }
  hint.textContent = 'Вибери відповідну розкладку на пристрої та натисни на текст.';
  update();
  renderLessons();
  if (focus) input.focus({preventScroll: true});
}

function normalize(character) {
  return character.replace(/[ʼ’‘＇]/g, "'");
}

function describe(character) {
  if (character === '\n') return 'Enter';
  return character === ' ' || character === '\u00a0' ? 'пробіл' : '«' + character + '»';
}

function showNext() {
  const next = phrase[position];
  if (next) hint.textContent = 'Далі введи ' + describe(next) + '.';
}

function showMistake(entered, expected) {
  const differentAlphabet =
    (/^[a-z]$/i.test(entered) && /\p{Script=Cyrillic}/u.test(expected)) ||
    (/\p{Script=Cyrillic}/u.test(entered) && /^[a-z]$/i.test(expected));
  hint.textContent = 'Введено ' + describe(entered) + ', очікується ' + describe(expected) + '.' +
    (differentAlphabet ? ' Перемкни розкладку на пристрої.' : '');
}

function keepActiveLineVisible() {
  const active = letters[position];
  if (!active) return;

  const viewport = prompt.getBoundingClientRect();
  const line = active.getBoundingClientRect();
  const margin = 12;
  if (line.bottom > viewport.bottom - margin) {
    prompt.scrollTop += line.bottom - viewport.bottom + margin;
  } else if (line.top < viewport.top + margin) {
    prompt.scrollTop -= viewport.top + margin - line.top;
  }
}

function update(wrong = false) {
  const elapsed = startedAt ? (finishedAt || performance.now()) - startedAt : 0;
  const seconds = Math.floor(elapsed / 1000);
  byId('time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  byId('speed').textContent = elapsed >= 1000 ? Math.round(position * 12000 / elapsed) : '0';
  byId('accuracy').textContent = attempts ? Math.round(100 * position / attempts) + '%' : '—';
  byId('count').textContent = position + ' / ' + phrase.length;
  progress.value = position;

  for (const [index, letter] of letters.entries()) {
    letter.className = index < position ? 'typed' : index === position ? (wrong ? 'current wrong' : 'current') : '';
  }
  for (const key of keys.values()) key.classList.remove('next');
  const next = phrase[position];
  if (next) {
    const lowercase = next.toLowerCase();
    const shiftedComma = language === 'uk' && next === ',';
    keys.get(shiftedComma ? '.' : lowercase)?.classList.add('next');
    if (next !== lowercase || shiftedComma) {
      keys.get('Shift').classList.add('next');
    }
  }
}

prompt.parentElement.addEventListener('click', () => input.focus({preventScroll: true}));

keyboardToggle.addEventListener('click', () => {
  keyboard.hidden = !keyboard.hidden;
  keyboardToggle.setAttribute('aria-expanded', String(!keyboard.hidden));
  keyboardToggle.textContent = keyboard.hidden ? 'Показати клавіатуру' : 'Сховати клавіатуру';
  keepActiveLineVisible();
  input.focus({preventScroll: true});
});

input.addEventListener('focus', () => {
  if (!finishedAt) showNext();
});

input.addEventListener('beforeinput', event => {
  if (event.inputType === 'insertFromPaste' || event.inputType === 'insertFromDrop') event.preventDefault();
});

input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) {
    if (finishedAt) {
      event.preventDefault();
      byId('reset').click();
    } else if (collection === 'lessons') {
      event.preventDefault();
    }
  }
});

input.addEventListener('input', event => {
  if (event.isComposing || finishedAt || !input.value) return;
  const characters = input.value;
  input.value = '';
  if (!startedAt) {
    startedAt = performance.now();
    timer = setInterval(() => update(letters[position]?.classList.contains('wrong')), 250);
  }
  let wrong = false;
  for (const character of characters) {
    attempts++;
    const expected = phrase[position];
    wrong = normalize(character) !== normalize(expected);
    if (wrong) {
      showMistake(character, expected);
    } else {
      position++;
    }
    if (position === phrase.length) {
      finishedAt = performance.now();
      clearInterval(timer);
      input.readOnly = true;
      markCompleted();
      hint.textContent = 'Готово! Натисни Enter або вибери нову вправу.';
      break;
    }
  }
  if (!wrong && !finishedAt) showNext();
  update(wrong);
  keepActiveLineVisible();
});

byId('shuffle').addEventListener('click', () => {
  const exercises = activeLessons();
  // Select uniformly from the remaining positions.
  for (let index = exercises.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [exercises[index], exercises[other]] = [exercises[other], exercises[index]];
  }
  lessonIndex[collection][language] = 0;
  reset(true);
});

byId('clear-progress').addEventListener('click', () => {
  if (!window.confirm('Скинути позначки пройдених вправ у цій збірці для вибраної мови?')) return;

  for (const exercise of activeLessons()) completed[language].delete(exercise);
  saveProgress();
  renderLessons();
});

byId('reset').addEventListener('click', () => {
  lessonIndex[collection][language] = (lessonIndex[collection][language] + 1) % activeLessons().length;
  reset(true);
});
for (const button of buttons) {
  button.addEventListener('click', () => {
    if (language === button.dataset.lang) {
      input.focus({preventScroll: true});
      return;
    }
    language = button.dataset.lang;
    for (const option of buttons) option.setAttribute('aria-pressed', String(option === button));
    reset(true);
  });
}
for (const button of collectionButtons) {
  button.addEventListener('click', () => {
    if (collection === button.dataset.collection) {
      input.focus({preventScroll: true});
      return;
    }
    collection = button.dataset.collection;
    for (const option of collectionButtons) option.setAttribute('aria-pressed', String(option === button));
    reset(true);
  });
}
reset(true);
