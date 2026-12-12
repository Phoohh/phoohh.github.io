const assets = new URL('../../', import.meta.url);
const stories = [...document.querySelectorAll('[data-story]')];
const switches = [...document.querySelectorAll('[data-case]')];

function showStory(id) {
  for (const story of stories) story.hidden = story.dataset.story !== id;
  for (const button of switches) button.setAttribute('aria-pressed', String(button.dataset.case === id));
}
switches.forEach(button => button.addEventListener('click', () => showStory(button.dataset.case)));
document.querySelector('.replay-tabs').hidden = false;
showStory(location.hash === '#target-study' ? 'read' : 'pivot');

// A direct URL or a saved bookmark may refer to an item inside a disclosure.
function restoreFragment() {
  const id = location.hash.slice(1);
  if (!id) return;
  const item = document.getElementById(id);
  if (!item) return;
  const parent = item.closest('details.fold');
  const target = item.closest('[data-story]');
  if (parent) parent.open = true;
  if (target) showStory(target.dataset.story);
  if (parent || target) requestAnimationFrame(() => item.scrollIntoView({block: 'start', behavior: 'instant'}));
}
window.addEventListener('hashchange', restoreFragment);
restoreFragment();

// Video and captions are only requested when the visitor opens a highlight.
const modal = document.getElementById('film-modal');
const video = modal.querySelector('video');
const restart = modal.querySelector('[data-restart]');
const filmError = modal.querySelector('.film-error');
const commentary = modal.querySelector('.film-commentary');
const note = commentary.querySelector('p');
const jump = commentary.querySelector('[data-jump]');
let start = 0;
let lastCue;
// Show the timed notes below the action. The native caption track remains
// available for fullscreen playback and the browser's own subtitle menu.
function updateCommentary() {
  const track = video.textTracks[0];
  commentary.hidden = !modal.open || track?.mode !== 'hidden' || !track.cues?.length;
  if (commentary.hidden) return;
  const cues = Array.from(track.cues);
  // At a seek boundary the browser can briefly report the preceding cue.
  // Match the current frame against the MP4's own VTT timestamps.
  const now = video.currentTime + 0.01;
  const cue = cues.find(c => c.startTime <= now && now < c.endTime);
  const next = cue ? null : cues.find(c => c.startTime > now);
  const key = [cue?.startTime, next?.startTime].join('/');
  if (key === lastCue) return;
  lastCue = key;
  note.hidden = !cue;
  jump.hidden = !!cue;
  if (cue) {
    const [label, ...body] = cue.text.split('\n');
    note.querySelector('strong').textContent = label;
    note.querySelector('span').textContent = body.join(' ');
  } else {
    jump.dataset.start = next ? next.startTime : start;
    jump.textContent = next ? '跳到下一段讲解 · ' + next.text.split('\n')[0] : '回到精彩回合';
  }
}
function onFullscreen(active) {
  const track = video.textTracks[0];
  if (track && track.mode !== 'disabled') track.mode = active ? 'showing' : 'hidden';
  updateCommentary();
}
function playFilm() {
  const result = video.play();
  if (result) result.catch(error => {
    if (modal.open && error.name !== 'AbortError' && error.name !== 'NotAllowedError') filmError.hidden = false;
  });
}
if (typeof modal.showModal === 'function') {
  video.textTracks.addEventListener('change', updateCommentary);
  video.addEventListener('timeupdate', updateCommentary);
  video.addEventListener('seeked', updateCommentary);
  document.addEventListener('fullscreenchange', () => onFullscreen(document.fullscreenElement === video));
  video.addEventListener('webkitbeginfullscreen', () => onFullscreen(true));
  video.addEventListener('webkitendfullscreen', () => onFullscreen(false));
  jump.addEventListener('click', () => { video.currentTime = Number(jump.dataset.start); playFilm(); video.focus(); });
  for (const link of document.querySelectorAll('[data-film]')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const article = stories.find(item => item.dataset.story === link.dataset.film);
      const still = article.querySelector('[data-video]');
      if (!still) return;
      event.preventDefault();
      showStory(link.dataset.film);
      const {video:slug,time} = still.dataset;
      start = Number(time);
      lastCue = undefined;
      const title = article.querySelector('h3').textContent;
      const turn = article.querySelector('.film-time').textContent.split(' / ')[0];
      modal.querySelector('h2').textContent = turn + ' · ' + title;
      restart.textContent = '重看' + turn;
      modal.querySelector('[data-watch]').href = still.href;
      video.poster = still.querySelector('img').src;
      const track = document.createElement('track');
      track.kind = 'captions';
      track.srclang = 'zh';
      track.label = '中文讲解';
      track.src = assets + 'media/matches/' + slug + '.zh.vtt';
      track.addEventListener('load', updateCommentary);
      track.track.addEventListener('cuechange', updateCommentary);
      video.replaceChildren(track);
      track.track.mode = 'hidden';
      filmError.hidden = true;
      commentary.hidden = true;
      modal.showModal();
      video.src = assets + 'media/matches/' + slug + '.mp4#t=' + time;
      playFilm();
    });
  }
  video.addEventListener('loadedmetadata', () => {
    if (modal.open && Math.abs(video.currentTime - start) > 0.5) video.currentTime = start;
  });
  video.addEventListener('error', () => { if (modal.open && video.hasAttribute('src')) filmError.hidden = false; });
  restart.addEventListener('click', () => {video.currentTime = start; playFilm();});
  modal.querySelector('[data-close]').addEventListener('click', () => modal.close());
  modal.addEventListener('click', event => { if (event.target === modal) modal.close(); });
  modal.addEventListener('close', () => {
    video.pause();
    commentary.hidden = true;
    video.removeAttribute('src');
    video.removeAttribute('poster');
    video.replaceChildren();
    video.load();
  });
}

// The x-axis represents elapsed time, including gaps. Never join observations
// across a gap in the evidence. All display times use Beijing time (UTC+8).
const chart = document.querySelector('.climb-chart');
const plot = chart.querySelector('svg');
const stage = chart.querySelector('.chart-stage');
const slider = chart.querySelector('input');
const caption = chart.querySelector('output');
const description = document.getElementById('chart-desc');
const buttons = [...chart.querySelectorAll('[data-period]')];
const legacyPeriods = new Map();
for (const button of buttons) {
  const { period } = button.dataset;
  if (!button.id) continue;
  for (const id of [button.id, 'plot-title-' + period, 'plot-desc-' + period]) {
    legacyPeriods.set('#' + id, period);
  }
}
const settings = {
  all: ['11/12 – 12/05', '四段实线之间是超过 24 小时的记录空档。', 177],
  opening: ['11/12 – 11/13', '第一夜，积分一度从 1230 跌到 1074，收在 1262 分。', 33],
  'top-five': ['11/29', '早上 8:34，AlphaPoké 首次以 1819 分进入前五。', -1],
  summit: ['12/05', '10:12 首次登顶，积分 1926。11:24 仍排第一，积分 1948。', 154]
};
let groups, group, period, selected, width;
const left = 45, right = 14, top = 14, bottom = 28;
const pad = n => String(n).padStart(2, '0');
const date = time => {
  const d = new Date(time + 8 * 3600000);
  return [pad(d.getUTCMonth() + 1) + '/' + pad(d.getUTCDate()), pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes())];
};
function observeAt(index) {
  const {points} = group;
  const i = Math.max(0, Math.min(index, points.length - 1));
  const point = points[i];
  const when = date(point.t).join(' ');
  const label = when + ' · ' + point.elo + ' Elo' + (point.rank ? ' · #' + point.rank : '');
  caption.textContent = label;
  slider.setAttribute('aria-valuetext', label);
  slider.value = i;
  selected = i;
  plot.querySelector('.cursor').setAttribute('transform', 'translate(' + point.x + ' 0)');
  plot.querySelectorAll('circle').forEach(c => c.setAttribute('cy', point.y));
}
function draw() {
  if (!group || stage.hidden) return;
  width = stage.clientWidth;
  const height = stage.clientHeight;
  const innerW = width - left - right, innerH = height - top - bottom;
  if (innerW < 1 || innerH < 1) return;
  plot.setAttribute('viewBox','0 0 ' + width + ' ' + height);
  const data = group.points;
  const start = data[0].t, duration = data.at(-1).t - start;
  const max = Math.max(...data.map(p => p.elo)), min = Math.min(...data.map(p => p.elo));
  const step = ({all:250,opening:100,'top-five':40,summit:50})[period];
  const yMin = Math.floor(min / step) * step, yMax = Math.ceil(max / step) * step;
  const yAt = val => top + (yMax - val) * innerH / (yMax - yMin);
  let markup = '<defs><linearGradient id="ap-fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".27"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>';
  for (let val = yMin; val <= yMax; val += step) {
    const y = yAt(val);
    markup += '<path class="gridline" d="M' + left + ' ' + y + 'h' + innerW + '"/><text x="0" y="' + (y+4) + '">' + val + '</text>';
  }
  const count = Math.max(2, Math.min(5, Math.floor(innerW / 81)));
  for (let j = 0; j <= count; j++) {
    const pos = left + (innerW * j / count);
    const anchor = j === 0 ? 'start' : j === count ? 'end' : 'middle';
    const stamp = date(start + duration * j / count)[period === 'all' ? 0 : 1];
    markup += '<text text-anchor="'+anchor+'" x="'+pos+'" y="'+(height-4)+'">' + stamp + '</text>';
  }
  const segments = [];
  data.forEach((point, idx) => {
    point.x = left + (point.t - start) * innerW / duration;
    point.y = yAt(point.elo);
    if (!idx || group.breaks.includes(idx)) segments.push([]);
    segments.at(-1).push(point);
  });
  for (const segment of segments) {
    const line = segment.map((p,i) => (i ? 'L' : 'M') + p.x.toFixed(2)+' '+p.y.toFixed(2)).join('');
    const fill = line + ' V' + (top + innerH) + ' H' + segment[0].x + 'Z';
    markup += '<path d="' + fill + '" fill="url(#ap-fill)"/><path class="series" d="' + line + '"/>';
  }
  markup += '<g class="cursor"><path d="M0 '+top+'v'+innerH+'"/><circle r="10" opacity=".2"/><circle r="5"/></g>';
  plot.innerHTML = markup;
  observeAt(selected);
}
function selectPeriod(key) {
  if (!groups?.[key]) return;
  period = key;
  group = groups[key];
  slider.max = group.points.length - 1;
  const [label, note, index] = settings[key];
  selected = index < 0 ? group.points.length - 1 : Math.min(index, group.points.length - 1);
  plot.setAttribute('aria-label', label + '，' + group.points[0].elo + ' 至 ' + group.points.at(-1).elo + ' Elo。' + note);
  description.textContent = label + ' · 北京时间。' + note;
  for (const btn of buttons) btn.setAttribute('aria-pressed', String(btn.dataset.period === key));
  draw();
}
function selectByPosition(event) {
  if (!group) return;
  const x = event.clientX - stage.getBoundingClientRect().left;
  let best = 0;
  for (const [i, point] of group.points.entries()) {
    if (Math.abs(x - point.x) < Math.abs(x - group.points[best].x)) best = i;
  }
  observeAt(best);
}
async function initClimb() {
  const data = await Promise.all(['ladder-climb','ladder-periods'].map(async slug => {
    const response = await fetch(assets + 'evidence/' + slug + '.json');
    if (!response.ok) throw new Error('No chart data');
    return response.json();
  }));
  const points = data[0].points.map(({time,elo,rank}) => ({t:Date.parse(time),elo,rank}));
  const breaks = points.map((p,i) => i && p.t - points[i-1].t > 86400000 ? i : -1).filter(i => i > 0);
  groups = {all:{points,breaks}};
  for (const segment of data[1].periods) {
    groups[segment.id] = {points:segment.points.map(([time,elo,rank])=>({t:Date.parse(time),elo,rank})), breaks:segment.breakBefore};
  }
  buttons.forEach(btn => btn.addEventListener('click', () => selectPeriod(btn.dataset.period)));
  stage.hidden = false;
  chart.querySelector('.chart-options').hidden = false;
  chart.querySelector('#chart-alt').hidden = true;
  selectPeriod(legacyPeriods.get(location.hash) || 'all');
  slider.addEventListener('input', () => observeAt(+slider.value));
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    slider.focus({preventScroll: true});
    selectByPosition(event);
  });
  stage.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' || stage.hasPointerCapture(event.pointerId)) selectByPosition(event);
  });
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (stage.clientWidth !== width) draw(); }).observe(stage);
  else window.addEventListener('resize', draw);
  function onHash() {
    const key = legacyPeriods.get(location.hash);
    if (key) {
      selectPeriod(key);
      chart.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  window.addEventListener('hashchange', onHash);
  onHash();
}
initClimb().catch(() => {
  stage.hidden = true;
  chart.querySelector('.chart-options').hidden = true;
  chart.querySelector('#chart-alt').hidden = false;
  description.textContent = '查看下方积分数据和榜单来源。';
});
