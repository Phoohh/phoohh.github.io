const assets = new URL('../../', import.meta.url);
const stories = [...document.querySelectorAll('[data-story]')];
const switches = [...document.querySelectorAll('[data-case]')];

function showStory(id) {
  for (const story of stories) story.hidden = story.dataset.story !== id;
  for (const button of switches) button.setAttribute('aria-pressed', String(button.dataset.case === id));
}
switches.forEach(button => button.addEventListener('click', () => showStory(button.dataset.case)));
for (const next of document.querySelectorAll('[data-next]')) {
  next.hidden = false;
  next.addEventListener('click', () => {
    const id = next.dataset.next;
    const tab = switches.find(item => item.dataset.case === id);
    if (!tab) return;
    showStory(id);
    tab.focus({preventScroll: true});
    document.getElementById('turn-study').scrollIntoView({block:'start', behavior:'instant'});
  });
}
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
  if (target) {
    showStory(target.dataset.story);
    if (id.startsWith('why-')) target.querySelector('details').open = true;
  }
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
let currentArticle, opener;
const buffer = commentary.querySelector('[data-buffer]');
const lighter = buffer.querySelector('[data-lighter]');
let bufferTimer;
function stopBuffer(){
  clearTimeout(bufferTimer);
  buffer.hidden=true;
}
function monitorBuffer(){
  clearTimeout(bufferTimer);
  if(!modal.open || player || !video.hasAttribute('src') || video.paused || video.readyState>=3)return;
  bufferTimer=setTimeout(()=>{
    if(!modal.open || player || video.paused || video.readyState>=3 || video.error)return;
    buffer.querySelector('span').textContent=high ? '高清原片还在缓冲。' : '原片还在缓冲。';
    lighter.textContent=high ? '切到省流' : '切到中文观战';
    buffer.hidden=false;
    updateCommentary();
  },4000);
}
function resumeCommentary(){
  stopBuffer();
  if(modal.open && !player)updateCommentary();
}
lighter.addEventListener('click',()=>{
  quality.value=high?'low':'arena';
  quality.dispatchEvent(new Event('change'));
  quality.focus({preventScroll:true});
});
for(const event of ['waiting','seeking','play'])video.addEventListener(event,monitorBuffer);
for(const event of ['canplay','playing','pause','error'])video.addEventListener(event,resumeCommentary);
const quality = modal.querySelector('[data-quality]');
let high = !navigator.connection?.saveData && !['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType);
const arena = modal.querySelector('.arena-host');
const comments = JSON.parse(modal.dataset.commentary);
const clocks = JSON.parse(modal.dataset.clocks);
let player, timeout, selectedTurn, arenaTurn, loadingPosition;
function clock(hd) {
  const game = currentArticle.querySelector('[data-video]').dataset.video;
  return clocks[game][hd ? 'hd' : 'low'];
}
function position() {
  if(player) {
    const state = player.contentDocument?.getElementById('viewer')?.dataset;
    return {turn:arenaTurn, fraction:0, play:player.dataset.loading ? player.dataset.resume==='true' : state?.playing !== 'false'};
  }
  if(!video.readyState || (video.seeking && video.currentTime===0 && loadingPosition?.turn>0))return loadingPosition;
  const times=clock(high);
  const turn=Math.min(times.length-2, times.reduce((n,t,i)=>t <= video.currentTime+.005 ? i : n,0));
  const fraction=Math.max(0, (video.currentTime-times[turn])/(times[turn+1]-times[turn]));
  return {turn,fraction,play:!video.paused};
}
let mode = navigator.connection?.saveData ? 'low' : 'arena';
function stopArena() {
  stopBuffer();
  clearTimeout(timeout);
  player?.stopListening?.();
  player?.remove();
  player = null;
  arena.hidden = true;
}
// Give viewers a reason to watch the play before reading the full analysis.
const prompts = {
  pivot: '对面两只都可能用「守住」。轰擂金刚猩的「急速折返」要打谁，才能换下场？',
  read: '三首恶龙怕「月亮之力」。如果它换下场，谁会接下「闪焰冲锋」？',
  loss: '赛富豪还满血。先看钢铠鸦身上的强化，再决定要不要用「诡计」。'
};
function highlightNote(turn, text) {
  return Number(turn) === selectedTurn && !currentArticle.querySelector('details[open]')
    ? prompts[currentArticle.dataset.story] || text : text;
}
function arenaCaption(turn) {
  const game = currentArticle.querySelector('[data-video]').dataset.video;
  const records = comments[game];
  const cue = records.find(([n]) => n === turn);
  const next = records.find(([n]) => n > turn);
  commentary.hidden = false;
  jump.hidden = !!cue;
  note.hidden = !cue;
  if(cue) {
    note.querySelector('strong').textContent = '第 '+turn+' 回合';
    note.querySelector('span').textContent = highlightNote(turn, cue[1]);
  } else {
    jump.dataset.turn = next?.[0] || selectedTurn;
    jump.textContent = next ? '跳到第 '+next[0]+' 回合讲解' : '回到精彩回合';
  }
}
function seekArena(turn) {
  if(!player)return;
  if(player.dataset.loading){
    arenaTurn=turn;
    player.dataset.resume='true';
    return;
  }
  player.contentWindow.postMessage({type:'alphapoke-replay-seek',turn,play:true},location.origin);
}
window.addEventListener('message',e=>{
  if(!player || !modal.open || e.source!==player.contentWindow || e.origin!==location.origin)return;
  if(!player.dataset.loading && e.data?.type==='alphapoke-replay-state' && Number.isInteger(e.data.turn)){
    arenaTurn=e.data.turn;
    arenaCaption(arenaTurn);
  }
});
async function showArena(at) {
  stopArena();
  const still=currentArticle.querySelector('[data-video]');
  const slug=still.dataset.video;
  selectedTurn=Number(new URL(still.href).searchParams.get('turn'));
  arenaTurn=at?.turn ?? selectedTurn;
  arena.hidden=false;
  const status=arena.querySelector('p');
  status.hidden=false;
  // Use the exact chapter still only at the bookmarked turn.
  status.style.backgroundImage=arenaTurn===selectedTurn ? 'url("'+still.querySelector('img').src+'")' : '';
  status.textContent=arenaTurn ? '正在载入第 '+arenaTurn+' 回合…' : '正在载入赛前预览…';
  video.hidden=true;
  filmError.hidden=true;
  quality.value='arena';
  const frame=document.createElement('iframe');
  player=frame;
  video.pause();video.removeAttribute('src');video.replaceChildren();video.load();
  frame.title=modal.querySelector('h2').textContent;
  frame.allow='fullscreen';frame.allowFullscreen=true;
  frame.style.visibility='hidden';
  frame.dataset.loading='true';
  frame.dataset.resume=String(at?.play!==false);
  frame.src=assets+'zh/ui/arena-player.html?v=5#game='+slug+'&lang=zh&turn='+arenaTurn+'&play=0';
  function fallback(){
    if(frame===player&&modal.open)loadFilm(false, at);
  }
  timeout=setTimeout(fallback,12000);
  const module=import(document.querySelector('[data-arena]').dataset.arena).catch(()=>null);
  // A ready scene can be drawn while the replay is still loading its bench.
  // Do not start the turn until every visible sprite has a decoded frame.
  let started=false;
  async function begin(){
    if(started || frame!==player || !modal.open)return;
    started=true;
    window.removeEventListener('message',onReady);
    const api=await module;
    if(frame!==player || !modal.open)return;
    if(!api||!frame.contentDocument?.querySelector('[data-ready=true]'))return fallback();
    try {
      const doc=frame.contentDocument;
      const visible=[...doc.querySelectorAll('.battle img[src*="/sprites/ani"],.battle img[src*="/sprites/gen5/"],.battle img[src*="/sprites/gen5-back/"]')]
        .filter(img=>img.getBoundingClientRect().width>10 && Number(getComputedStyle(img).opacity)>0);
      const entrant=doc.getElementById('first-replacement');
      if(entrant)visible.push(entrant);
      await Promise.all(visible.map(img=>img.decode()));
      if(frame!==player || !modal.open)return;
      const ready=await api.enhance(frame);
      if(frame!==player || !modal.open)return;
      if(!ready)return fallback();
      clearTimeout(timeout);
      delete frame.dataset.loading;
      status.hidden=true;
      status.style.backgroundImage='';
      frame.style.visibility='visible';
      // Resume the prepared scene directly. A delayed seek would override
      // an immediate keyboard or touch selection made on the first frame.
      const state=doc.getElementById('viewer').dataset;
      if(frame.dataset.resume==='true'){
        if(Number(state.turn)!==arenaTurn)seekArena(arenaTurn);
        else if(state.playing!=='true')doc.getElementById('play').click();
      }
      arenaCaption(Number(frame.contentDocument.getElementById('viewer').dataset.turn ?? arenaTurn));
    } catch {fallback()}
  }
  function onReady(e){
    if(e.origin===location.origin && e.source===frame.contentWindow && e.data?.type==='alphapoke-replay-ready')begin();
  }
  window.addEventListener('message',onReady);
  frame.addEventListener('load',begin,{once:true});
  frame.stopListening=()=>window.removeEventListener('message',onReady);
  arena.append(frame);
  arenaCaption(arenaTurn);
}
function loadFilm(hd, at) {
  if (!currentArticle || !modal.open) return;
  const still = currentArticle.querySelector('[data-video]');
  const slug = still.dataset.video;
  high = hd;
  stopArena();
  video.hidden = false;
  quality.value = hd ? 'high' : 'low';
  start = Number(hd ? still.dataset.hd : still.dataset.time);
  const times=clock(hd);
  const resume=at?.play ?? true;
  const target=at ? times[at.turn]+(times[at.turn+1]-times[at.turn])*at.fraction : start;
  loadingPosition = at ?? {turn:times.indexOf(start), fraction:0, play:resume};
  lastCue = undefined;
  const track = document.createElement('track');
  track.kind = 'captions';
  track.srclang = 'zh';
  track.label = '中文讲解';
  track.src = hd ? assets+'zh/ui/'+slug+'.vtt' : assets+'media/matches/'+slug+'.zh.vtt';
  track.addEventListener('load', updateCommentary);
  track.track.addEventListener('cuechange', updateCommentary);
  video.replaceChildren(track);
  track.track.mode = 'hidden';
  filmError.hidden = true;
  commentary.hidden = true;
  video.src = assets + (hd ? 'media/films/' : 'media/matches/') + slug + '.mp4#t=' + target;
  video.onloadedmetadata = () => {
    if (modal.open && Math.abs(video.currentTime - target) > .5)
      video.currentTime = Math.min(target, video.duration);
  };
  if (resume) playFilm();
  else video.load();
}
quality.addEventListener('change',()=>{
  mode = quality.value;
  const at=position();
  if(mode==='arena')showArena(at);
  else loadFilm(mode==='high', at);
});
// Show the timed notes below the action. The native caption track remains
// available for fullscreen playback and the browser's own subtitle menu.
function updateCommentary() {
  if (player) return;
  if(!buffer.hidden && modal.open){
    commentary.hidden=false;
    note.hidden=true;
    jump.hidden=true;
    lastCue=undefined;
    return;
  }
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
    note.querySelector('span').textContent = highlightNote(label.match(/[0-9]+/)?.[0], body.join(' '));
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
  jump.addEventListener('click', () => { if(player)return seekArena(+jump.dataset.turn); video.currentTime = Number(jump.dataset.start); playFilm(); video.focus(); });
  for (const link of document.querySelectorAll('[data-film]')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const article = stories.find(item => item.dataset.story === link.dataset.film);
      const still = article.querySelector('[data-video]');
      if (!still) return;
      event.preventDefault();
      currentArticle = article;
      selectedTurn = Number(new URL(still.href).searchParams.get('turn'));
      opener=link;
      showStory(link.dataset.film);
      const title = article.querySelector('h3').textContent;
      const turn = article.querySelector('.film-time').textContent.split(' / ')[0];
      const titleNode=modal.querySelector('h2');
      const marker=document.createElement('span');
      marker.className='film-marker';
      marker.textContent=turn+' · ';
      titleNode.replaceChildren(marker);
      const parts=title.split('，');
      parts.forEach((part,i)=>{
        const phrase=document.createElement('span');
        phrase.className='film-phrase';
        phrase.textContent=part+(i<parts.length-1?'，':'');
        titleNode.append(phrase);
      });
      restart.setAttribute('aria-label','重看' + turn);
      modal.querySelector('[data-watch]').href = still.href;
      video.poster = still.querySelector('img').src;
      modal.showModal();
      modal.querySelector('h2').setAttribute('tabindex', '-1');
      modal.querySelector('h2').focus({preventScroll:true});
      if(mode==='arena')showArena();
      else loadFilm(mode==='high');
    });
  }
  video.addEventListener('error', () => {
    if (!modal.open || !video.hasAttribute('src')) return;
    if (high) loadFilm(false,position());
    else filmError.hidden = false;
  });
  restart.addEventListener('click', () => {if(player)return seekArena(selectedTurn); video.currentTime = start; playFilm();});
  modal.querySelector('[data-explain]').addEventListener('click', () => {
    if (!currentArticle) return;
    const heading = currentArticle.querySelector('h3');
    const details = currentArticle.querySelector('details');
    modal.close();
    details.open = true;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  modal.querySelector('[data-close]').addEventListener('click', () => modal.close());
  modal.addEventListener('click', event => { if (event.target === modal) modal.close(); });
  modal.addEventListener('close', () => {
    if (modal.open) return;
    stopArena();
    currentArticle = undefined;
    if(opener && (document.activeElement===document.body || modal.contains(document.activeElement)))opener.focus({preventScroll:true});
    opener=undefined;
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
