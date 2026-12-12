// The page works without JS. Enhance native navigation and user preferences.
const doc = document.documentElement;
const header = document.querySelector('.ap-header');
const themeButton = document.querySelector('.ap-mode');
const disclosures = document.querySelectorAll('.ap-menu, .ap-prefs');

function syncTheme() {
  const isLight = doc.dataset.theme === 'light';
  const label = isLight ? '切换到深色模式' : '切换到浅色模式';
  themeButton.title = label;
  themeButton.setAttribute('aria-label', label);
  document.querySelector('meta[name="theme-color"]').content =
    isLight ? '#f8f5eb' : '#141d20';
}
themeButton.hidden = false;
document.querySelector('.ap-sep').hidden = false;
themeButton.addEventListener('click', () => {
  if (doc.dataset.theme === 'light') delete doc.dataset.theme;
  else doc.dataset.theme = 'light';
  try { localStorage.setItem('ap-theme', doc.dataset.theme || 'dark'); } catch {}
  syncTheme();
});
window.addEventListener('storage', (event) => {
  if (event.key !== 'ap-theme') return;
  if (event.newValue !== 'dark') doc.dataset.theme = 'light';
  else delete doc.dataset.theme;
  syncTheme();
});

function closeMenus(outside) {
  for (const menu of disclosures) {
    if (menu.open && !menu.contains(outside)) menu.open = false;
  }
}
for (const menu of disclosures) {
  menu.addEventListener('toggle', () => { if (menu.open) closeMenus(menu); });
}
document.addEventListener('click', (event) => closeMenus(event.target.closest('a') ? null : event.target));
document.addEventListener('focusin', (event) => closeMenus(event.target));
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  for (const menu of disclosures) {
    if (!menu.open) continue;
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});

const contents = [...document.querySelectorAll('.note-contents a[href^="#"]')]
  .map(link => ({link, section:document.getElementById(link.hash.slice(1))}))
  .filter(item => item.section);
let currentSection;
function markSection(atBottom) {
  if (!contents.length) return;
  const at = header.offsetHeight + Math.min(innerHeight * .26, 180);
  let active = contents[0];
  for (const item of contents) {
    if (item.section.getBoundingClientRect().top <= at) active = item;
  }
  // On tall screens a final heading can never scroll up to the reading line.
  // At the bottom preserve the requested heading if it is still in view.
  if (atBottom) {
    const target = contents.find(({link}) => link.hash === location.hash);
    const top = target?.section.getBoundingClientRect().top;
    if (target && top >= header.offsetHeight - 2 && top < innerHeight) active = target;
    else active = contents[contents.length - 1];
  }
  if (active !== currentSection) {
    currentSection?.link.removeAttribute('aria-current');
    active.link.setAttribute('aria-current','location');
    currentSection = active;
  }
}
let scheduled = false;
function updateBar() {
  scheduled = false;
  const top = Math.max(0, window.scrollY);
  const distance = Math.max(1, doc.scrollHeight - window.innerHeight);
  markSection(top > 0 && top + 2 >= distance);
  header.style.setProperty('--progress', String(Math.min(top / distance, 1)));
}
function requestBar() {
  if (!scheduled) requestAnimationFrame(updateBar);
  scheduled = true;
}
for (const name of ['scroll', 'resize', 'pageshow', 'hashchange']) window.addEventListener(name, requestBar, {passive: true});
if ('ResizeObserver' in window) new ResizeObserver(requestBar).observe(document.body);
syncTheme();
updateBar();

// Filter the original annotated matches without hiding any turns in the source.
const filmTools = document.querySelector('.film-tools');
if (filmTools) {
  const search = filmTools.querySelector('input');
  const chips = filmTools.querySelectorAll('[data-result]');
  const count = filmTools.querySelector('[role="status"]');
  const empty = document.querySelector('.film-empty');
  const normalise = text => text.normalize('NFKC').toLowerCase().replace(/[「」『』\s·-]+/g, '');
  function highlight(label, raw, term) {
    label.textContent = raw;
    if (!term) return;
    // Match against normalized text, keeping original punctuation and full-width labels.
    let folded = '';
    const spans = [];
    let start = 0;
    for (const char of raw) {
      const piece = normalise(char);
      folded += piece;
      for (let i = 0; i < piece.length; i++) spans.push([start, start + char.length]);
      start += char.length;
    }
    const index = folded.indexOf(term);
    if (index < 0) return;
    const a = spans[index][0], b = spans[index + term.length - 1][1];
    const mark = document.createElement('mark');
    mark.textContent = raw.slice(a, b);
    label.replaceChildren(raw.slice(0, a), mark, raw.slice(b));
  }
  const records = Array.from(document.querySelectorAll('.film-row'), element => {
    const copy = element.querySelector('.film-copy');
    const chapters = [...element.querySelectorAll('.chapters li[data-note]')].map(row => {
      const label = row.querySelector('a span:last-child');
      const title = label.textContent;
      const hint = document.createElement('small');
      hint.className = 'chapter-hit';
      hint.hidden = true;
      label.after(hint);
      return {row, label, title, hint, extra: row.hasAttribute('data-extra'),
        text: normalise(row.textContent), note: normalise(row.dataset.note)};
    });
    const more = element.querySelector('.more-chapters');
    const toggle = more?.querySelector('button');
    const record = {
      element, chapters, more, toggle, expanded: false,
      summary: normalise(copy.textContent + ' ' + (element.dataset.format || '')),
      result: element.dataset.resultLabel
    };
    toggle?.addEventListener('click', () => {
      record.expanded = !record.expanded;
      filter();
      if (record.expanded) {
        chapters.find(item => item.extra && !item.row.hidden)?.row.querySelector('a').focus();
      } else {
        toggle.focus();
      }
    });
    return record;
  });
  let result = '';
  function filter() {
    const term = normalise(search.value);
    let visible = 0;
    for (const {element, summary, chapters, result: outcome, more, toggle, expanded} of records) {
      const match = !!term && chapters.some(item => item.text.includes(term) || item.note.includes(term));
      const hit = (!result || result === outcome) && (!term || summary.includes(term) || match);
      element.hidden = !hit;
      if (!hit) continue;
      visible++;
      for (const {row, extra, text, label, title, hint, note} of chapters) {
        row.hidden = match ? !text.includes(term) && !note.includes(term) : extra && !expanded;
        if (row.hidden) continue;
        highlight(label, title, term);
        hint.hidden = !match || text.includes(term) || !note.includes(term);
        if (!hint.hidden) highlight(hint, row.dataset.note, term);
        else hint.textContent = '';
      }
      if (more) {
        more.hidden = match;
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.firstChild.textContent = expanded ? '收起更多回合 ' : '另有 ' + toggle.dataset.count + ' 个回合 ';
      }
    }
    for (const chip of chips) chip.setAttribute('aria-pressed', String(result === chip.dataset.result));
    count.textContent = '共 ' + visible + ' 场';
    empty.hidden = visible !== 0;
  }
  function remember() {
    filter();
    // Keep filters in this browser history entry only. Search terms never enter the URL.
    try {
      history.replaceState({...history.state, filmIndex: {result, query: search.value}}, '');
    } catch {}
  }
  function restore() {
    const saved = history.state?.filmIndex;
    if (saved && Array.from(chips).some(chip => chip.dataset.result === saved.result) && typeof saved.query === 'string') {
      result = saved.result;
      search.value = saved.query;
    }
    filter();
  }
  chips.forEach(chip => chip.addEventListener('click', () => { result = chip.dataset.result; remember(); }));
  search.addEventListener('input', remember);
  empty.querySelector('button').addEventListener('click', () => {
    result = '';
    search.value = '';
    remember();
    search.focus();
  });
  restore();
  window.addEventListener('pageshow', restore);
  filmTools.hidden = false;
}
