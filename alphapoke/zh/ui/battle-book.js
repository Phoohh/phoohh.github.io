// Filter the original annotated matches without hiding any turns in the source.
const filmTools = document.querySelector('.film-tools');
if (filmTools) {
  const search = filmTools.querySelector('input[type="search"]');
  const scores = document.querySelector('[data-show-outcomes]');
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
        text: normalise(row.textContent), caption: normalise(row.dataset.label || ''), note: normalise(row.dataset.note)};
    });
    const more = element.querySelector('.more-chapters');
    const toggle = more?.querySelector('button');
    const record = {
      element, chapters, more, toggle, expanded: false,
      summary: normalise(copy.textContent + ' ' + (element.dataset.format || '')+' '+(element.dataset.index || '')),
      result: element.dataset.resultLabel
    };
    toggle?.addEventListener('click', () => {
      record.expanded = !record.expanded;
      remember();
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
      const match = !!term && chapters.some(item => item.text.includes(term) || item.note.includes(term) || item.caption.includes(term));
      const hit = (!result || result === outcome) && (!term || summary.includes(term) || match);
      element.hidden = !hit;
      if (!hit) continue;
      visible++;
      for (const {row, extra, text, label, title, hint, note, caption} of chapters) {
        row.hidden = match ? !text.includes(term) && !note.includes(term) && !caption.includes(term) : extra && !expanded;
        if (row.hidden) continue;
        highlight(label, title, term);
        hint.hidden = !match || text.includes(term) || !(note.includes(term) || caption.includes(term));
        if (!hint.hidden) highlight(hint, caption.includes(term) ? row.dataset.label : row.dataset.note, term);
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
      history.replaceState({...history.state, filmIndex: {result, query: search.value, scores: scores?.checked,
        open: records.filter(record=>record.expanded).map(record=>record.element.querySelector('.chapters').id)}}, '');
    } catch {}
  }
  function restore() {
    const saved = history.state?.filmIndex;
    if (saved && Array.from(chips).some(chip => chip.dataset.result === saved.result) && typeof saved.query === 'string') {
      result = saved.result;
      search.value = saved.query;
      if (scores) scores.checked = !!saved.scores;
      if (Array.isArray(saved.open)) {
        for(const record of records) record.expanded = saved.open.includes(record.element.querySelector('.chapters').id);
      }
    }
    filter();
  }
  chips.forEach(chip => chip.addEventListener('click', () => { result = chip.dataset.result; remember(); }));
  search.addEventListener('input', remember);
  scores?.addEventListener('change', remember);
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

// A mobile reader can open the answer while its first line is off-screen.
// Realign on explicit expansion only, without moving keyboard focus.
const answers=document.querySelector('.pair-reveal');
answers?.addEventListener('toggle',()=>{
  if (!answers.open) return;
  const box=answers.querySelector('summary').getBoundingClientRect();
  if (box.top>innerHeight*.54 || box.bottom+105>innerHeight) {
    answers.scrollIntoView({block:'start',behavior:'instant'});
  }
});

// The translation has the same list, without the Chinese track names.
// The common script copies the URL on history changes. Map to a shared
// heading after that pass, including when a reader returns to this page.
const parts = /^#(chapters|start|read)-/;
function linkEditions() {
  const key=location.hash;
  const hash=parts.test(key) ? '#battle-index'
    : ['#battle-index','#main','#film-heading'].includes(key) ? key : '';
  for (const a of document.querySelectorAll('a[data-language-link]')) {
    if (a.hash!==hash) a.hash=hash;
  }
}
for (const event of ['pageshow','popstate','hashchange'])
  window.addEventListener(event,()=>requestAnimationFrame(linkEditions));
document.querySelector('.ap-language')?.addEventListener('toggle',linkEditions);
linkEditions();
