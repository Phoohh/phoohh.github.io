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
let filmRequest = 0;
function unavailable(){
  stopBuffer();
  video.hidden = true;
  commentary.hidden = true;
  filmError.hidden = false;
  restart.textContent = '重试';
  restart.setAttribute('aria-label','重新载入这一回合');
}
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
  if(!modal.open || !video.hasAttribute('src') || (video.paused && video.readyState>=2) || video.readyState>=3)return;
  bufferTimer=setTimeout(()=>{
    if(!modal.open || (video.paused && video.readyState>=2) || video.readyState>=3 || video.error)return;
    buffer.querySelector('span').textContent=high ? '高清原片还在缓冲。' : '原片还在缓冲。';
    lighter.textContent=high ? '切到省流' : '看文字解析';
    buffer.hidden=false;
    updateCommentary();
  },4000);
}
function resumeCommentary(){
  stopBuffer();
  if(modal.open)updateCommentary();
}
lighter.addEventListener('click',()=>{
  if(!high)return modal.querySelector('[data-explain]').click();
  quality.value='low';
  quality.dispatchEvent(new Event('change'));
  quality.focus({preventScroll:true});
});
for(const event of ['loadstart','waiting','seeking','play'])video.addEventListener(event,monitorBuffer);
for(const event of ['canplay','playing','pause','error'])video.addEventListener(event,resumeCommentary);
const quality = modal.querySelector('[data-quality]');
let high = !navigator.connection?.saveData && !['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType);
const clocks = JSON.parse(modal.dataset.clocks);
let selectedTurn, loadingPosition;
function clock(hd) {
  const game = currentArticle.querySelector('[data-video]').dataset.video;
  return clocks[game][hd ? 'hd' : 'low'];
}
function position() {
  if(!video.readyState || (video.seeking && video.currentTime===0 && loadingPosition?.turn>0))return loadingPosition;
  const times=clock(high);
  const turn=Math.min(times.length-2, times.reduce((n,t,i)=>t <= video.currentTime+.005 ? i : n,0));
  const fraction=Math.max(0, (video.currentTime-times[turn])/(times[turn+1]-times[turn]));
  return {turn,fraction,play:!video.paused};
}
let mode=high?'high':'low';
// Give viewers a reason to watch the play before reading the full analysis.
const prompts = {
  pivot: '对面两只都可能用「守住」。「急速折返」该打谁？',
  read: '三首恶龙要是换下场，谁来接招？',
  loss: '先看钢铠鸦的强化，再看赛富豪的血量。'
};
// Key switches and knockouts are observed in the original replay. The two
// MP4 cuts have their own timeline, so only the video uses second offsets.
const highlights = {
  pivot: {
    offsets:[3,9],
    during:'看轰擂金刚猩的血量。它得先扛住攻击，才能折返。',
    after:'打队友就不怕对手双双「守住」。超级耿鬼回来，用「踩影」封住换人。'
  },
  read: {
    offsets:[2,5],
    during:'换上来的是风妖精。它怕火。',
    after:'「闪焰冲锋」击倒了风妖精。这一手赌的是对手会换人。'
  },
  loss: {
    offsets:[3,6.5],
    during:'「诡计」让特攻翻倍。它得再出手一次才有用。',
    after:'「嚣张」一击打空了血条。赛富豪没能再出手。'
  }
};
function splitHighlight(track){
  if(track.parentElement!==video||!currentArticle||!window.VTTCue)return;
  const id=currentArticle.dataset.story;
  const script=highlights[id];
  const label='第 '+selectedTurn+' 回合';
  const list=track.track;
  const cue=Array.from(list.cues||[]).find(c=>c.text.split('\n')[0]===label);
  if(!cue||!script)return;
  const [a,b]=script.offsets.map(seconds=>cue.startTime+seconds);
  if(b>=cue.endTime)return;
  const mid=new VTTCue(a,b,label+'\n'+script.during);
  const end=new VTTCue(b,cue.endTime,label+'\n'+script.after);
  list.addCue(mid);
  list.addCue(end);
  cue.endTime=a;
  cue.text=label+'\n'+prompts[id];
  lastCue=undefined;
}
// Some networks deliver the MP4 but block the sidecar file. Reuse the
// same editorial notes and turn boundaries without a second network trip.
let localTrackURL;
function releaseLocalTrack(){
  if(localTrackURL)URL.revokeObjectURL(localTrackURL);
  localTrackURL=undefined;
}
function localCaptions(failed, slug, times) {
  if (failed.parentElement!==video || !modal.open) return;
  const timestamp=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23);
  const rows=clocks[slug].notes.map(([turn,text])=>
    timestamp(times[turn])+' --> '+timestamp(times[turn+1])+'\n第 '+turn+' 回合\n'+text
  );
  const file=new Blob(['WEBVTT\n\n'+rows.join('\n\n')+'\n'],{type:'text/vtt;charset=utf-8'});
  const track=document.createElement('track');
  track.kind='captions';
  track.srclang='zh';
  track.label='中文讲解';
  localTrackURL=URL.createObjectURL(file);
  track.src=localTrackURL;
  track.addEventListener('load',()=>{splitHighlight(track);updateCommentary()});
  track.addEventListener('error',updateCommentary);
  track.track.addEventListener('cuechange',updateCommentary);
  const display=failed.track.mode;
  video.replaceChildren(track);
  track.track.mode=display==='showing'?'showing':'hidden';
}
function loadFilm(hd, at) {
  if (!currentArticle || !modal.open) return;
  const still = currentArticle.querySelector('[data-video]');
  const slug = still.dataset.video;
  filmRequest++;
  releaseLocalTrack();
  high = hd;
  restart.textContent = '重看';
  restart.setAttribute('aria-label','重看第 ' + selectedTurn + ' 回合');
  stopBuffer();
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
  track.addEventListener('load',()=>{
    splitHighlight(track);
    updateCommentary();
  });
  track.addEventListener('error',()=>localCaptions(track,slug,times));
  track.track.addEventListener('cuechange', updateCommentary);
  video.replaceChildren(track);
  track.track.mode = 'hidden';
  filmError.hidden = true;
  commentary.hidden = true;
  video.preload = 'metadata';
  video.src = assets + (hd ? 'media/films/' : 'media/matches/') + slug + '.mp4#t=' + target;
  video.onloadedmetadata = () => {
    if (modal.open && Math.abs(video.currentTime - target) > .5)
      video.currentTime = Math.min(target, video.duration);
  };
  updateCommentary();
  if (resume) playFilm();
  else video.load();
}
quality.addEventListener('change',()=>{
  mode = quality.value;
  if ((mode==='high')===high && filmError.hidden && video.hasAttribute('src')) return;
  const at=position();
  loadFilm(mode==='high', at);
});
// Show the timed notes below the action. The native caption track remains
// available for fullscreen playback and the browser's own subtitle menu.
function updateCommentary() {
  if (!filmError.hidden || !modal.open || !currentArticle) {
    commentary.hidden=true;
    return;
  }

  if(!buffer.hidden && modal.open){
    commentary.hidden=false;
    note.hidden=true;
    jump.hidden=true;
    lastCue=undefined;
    return;
  }
  const track = video.textTracks[0];
  // During the initial seek the player may briefly report 0:00. Leave the
  // real question visible until the first frame and its timestamp agree.
  if (video.querySelector('track')?.readyState===3) {
    commentary.hidden=false;
    note.hidden=false;
    jump.hidden=true;
    note.querySelector('strong').textContent='';
    note.querySelector('span').textContent='字幕未能载入，可以点「揭晓这一手」阅读解析。';
    return;
  }
  if (!video.readyState || video.seeking) {
    if(lastCue===undefined && track?.mode!=='showing'){
      commentary.hidden=false;
      note.hidden=false;
      jump.hidden=true;
      note.querySelector('strong').textContent='第 '+selectedTurn+' 回合';
      note.querySelector('span').textContent=prompts[currentArticle.dataset.story];
    }
    return;
  }
  commentary.hidden = track?.mode !== 'hidden' || !track.cues?.length;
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
  const request = filmRequest;
  const result = video.play();
  // A rejected HD play() can arrive after error has started the lighter file.
  // The error listener below owns retries, and stale promises are ignored.
  if (result) result.catch(error => {
    if (request !== filmRequest || !modal.open || video.error) return;
    if (!['AbortError','NotAllowedError'].includes(error.name)) unavailable();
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
      modal.querySelector('[data-watch]').href = still.href;

      modal.showModal();
      modal.querySelector('h2').setAttribute('tabindex', '-1');
      modal.querySelector('h2').focus({preventScroll:true});
      loadFilm(mode==='high');
    });
  }
  video.addEventListener('error', () => {
    if (!modal.open || !video.hasAttribute('src')) return;
    if (high) loadFilm(false,position());
    else unavailable();
  });
  restart.addEventListener('click', () => {
    if (!filmError.hidden) return loadFilm(mode==='high');
    video.currentTime = start;
    playFilm();
  });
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
    stopBuffer();
    filmRequest++;
    currentArticle = undefined;
    if(opener && (document.activeElement===document.body || modal.contains(document.activeElement)))opener.focus({preventScroll:true});
    opener=undefined;
    video.pause();
    commentary.hidden = true;
    video.removeAttribute('src');
    video.preload = 'none';
    video.removeAttribute('poster');
    video.replaceChildren();
    releaseLocalTrack();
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
const milestones = chart.querySelector('.milestones');
const shortcuts = [...milestones.querySelectorAll('button')];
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
  for(const button of shortcuts){
    button.setAttribute('aria-pressed',String(period==='all'&&Number(button.dataset.at)===i));
  }
  plot.querySelector('.cursor').setAttribute('transform', 'translate(' + point.x + ' 0)');
  plot.querySelectorAll('.cursor circle').forEach(c => c.setAttribute('cy', point.y));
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
  if (period === 'all') {
    for (const shortcut of shortcuts) {
      const anchor = data[Number(shortcut.dataset.at)];
      if (anchor) markup += '<circle class="landmark" cx="'+anchor.x+'" cy="'+anchor.y+'" r="4.5"/>';
    }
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
  const focus = key === 'all' ? Number(milestones.querySelector('[data-point=drawdown]')?.dataset.at ?? index) : index;
  selected = focus < 0 ? group.points.length - 1 : Math.min(focus, group.points.length - 1);
  milestones.hidden = key !== 'all';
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
  for(const button of shortcuts){
    const at=data[0].points.findIndex(p=>p.note===button.dataset.point);
    if(at<0){button.disabled=true;continue}
    button.dataset.at=at;
    button.addEventListener('click',()=>{
      selectPeriod('all');
      observeAt(at);
      if (stage.getBoundingClientRect().top < document.querySelector('.ap-header').offsetHeight) chart.scrollIntoView({block:'center'});
    });
  }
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
  // Keep the reader's selected date when a keyboard or tap moves the page.
  let lastMouse;
  stage.addEventListener('pointerleave', () => { lastMouse = null; });
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    slider.focus({preventScroll: true});
    selectByPosition(event);
  });
  stage.addEventListener('pointermove', event => {
    if (stage.hasPointerCapture(event.pointerId)) return selectByPosition(event);
    if (event.pointerType !== 'mouse') return;
    if (lastMouse && lastMouse !== event.clientX) selectByPosition(event);
    lastMouse = event.clientX;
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
  milestones.hidden = true;
  stage.hidden = true;
  chart.querySelector('.chart-options').hidden = true;
  chart.querySelector('#chart-alt').hidden = false;
  description.textContent = '查看下方积分数据和榜单来源。';
});
