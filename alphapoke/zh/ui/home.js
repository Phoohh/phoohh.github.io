const assets = new URL('../../', import.meta.url);
const stories = [...document.querySelectorAll('[data-story]')];
const switches = [...document.querySelectorAll('[data-case]')];

function showStory(id) {
  for (const story of stories) story.hidden = story.dataset.story !== id;
  for (const button of switches) button.setAttribute('aria-pressed', String(button.dataset.case === id));
}
// Let the back button and a copied URL lead to the same unsolved puzzle.
// A link never includes the reader's own choice.
function chooseStory(id) {
  const scene = stories.find(item=>item.dataset.story===id);
  if (!scene) return;
  showStory(id);
  const hash = '#'+scene.id;
  if (hash === location.hash) return;
  const inside = stories.some(node => node.contains(document.getElementById(location.hash.slice(1))));
  try {
    if (inside || ['#case-studies','#turn-study','#featured-replays','#quickplay'].includes(location.hash)) {
      history.replaceState(history.state,'',hash);
    } else history.pushState(history.state,'',hash);
  } catch { location.hash=hash; }
  window.dispatchEvent(new Event('ap:story'));
}
switches.forEach((button,i) => {
  button.addEventListener('click', () => chooseStory(button.dataset.case));
  button.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const n=switches.length;
    const dest={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[event.key];
    if (!Number.isInteger(dest)) return;
    event.preventDefault();
    switches[dest].focus({preventScroll:true});
    chooseStory(switches[dest].dataset.case);
  });
});
for (const next of document.querySelectorAll('[data-next]')) {
  next.hidden = false;
  next.addEventListener('click', () => {
    const id = next.dataset.next;
    const tab = switches.find(item => item.dataset.case === id);
    if (!tab) return;
    chooseStory(id);
    tab.focus({preventScroll: true});
    document.getElementById('turn-study').scrollIntoView({block:'start', behavior:'instant'});
  });
}
document.querySelector('.replay-tabs').hidden = false;
showStory(location.hash === '#target-study' ? 'read' : 'pivot');

// A direct URL or a saved bookmark may refer to an item inside a disclosure.
function restoreFragment() {
  const id = location.hash.slice(1);
  if (['case-studies','turn-study','featured-replays','quickplay'].includes(id)) showStory('pivot');
  if (!id) return;
  const item = document.getElementById(id);
  if (!item) return;
  // The timelines are secondary to the worked example. Expose their exact
  // location to readers coming in through a dated bookmark or old link.
  const historySection = item.closest('details.rank-read');
  const revealHistory = historySection && !historySection.open && item!==historySection;
  if (revealHistory) historySection.open=true;
  const parent = item.closest('details.fold');
  const target = item.closest('[data-story]');
  if (parent) parent.open = true;
  if (id === 'third-result') item.open = true;
  if (target) {
    showStory(target.dataset.story);
    if (id.startsWith('why-') || item.matches('.turn-answer')) target.querySelector('details').open = true;
  }
  if (parent || target || revealHistory) requestAnimationFrame(() => item.scrollIntoView({block: 'start', behavior: 'instant'}));
}
window.addEventListener('hashchange', restoreFragment);
restoreFragment();

// Both choices reflect alternatives from the recorded opening. No vote is saved or sent.
function enhancePrediction() {
  const group = document.querySelector('.forecast');
  const reveal = document.querySelector('.answer-sheet');
  const live = document.querySelector('[data-announce-prediction]');
  if (!group || !reveal || !live) return;
  const buttons = group.querySelectorAll('[data-prediction]');
  const responses = reveal.querySelectorAll('[data-response]');
  function mark(choice) {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(choice === button.dataset.prediction));
    }
    for (const label of responses) label.hidden = label.dataset.response !== choice;
  }
  function showOpening() {
    requestAnimationFrame(() => {
      if (!reveal.open) return;
      const bar = document.querySelector('.ap-header').getBoundingClientRect().bottom + 12;
      const limit = document.documentElement.clientHeight - 18;
      const frame = group.getBoundingClientRect();
      const label = group.querySelector('button[aria-pressed="true"]') || group.querySelector('button');
      const first = reveal.querySelector('.reaction + p').getBoundingClientRect();
      const end = reveal.getBoundingClientRect().bottom;
      // Keep the artwork if it fits. On a short screen keep the chosen label
      // and the answer together, even if the portraits have to scroll away.
      const whole = Math.min(end - limit, frame.top - bar);
      const opening = Math.min(first.bottom - limit, label.getBoundingClientRect().top - bar - 4);
      const offset = Math.max(whole, opening);
      if (offset > 0) window.scrollBy({top: offset, behavior: 'instant'});
    });
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      mark(button.dataset.prediction);
      reveal.open = true;
      live.textContent = reveal.querySelector('.reaction').innerText;
      showOpening();
    });
  }
  reveal.addEventListener('toggle', () => {
    if (reveal.open) {
      if (!group.querySelector('[aria-pressed="true"]')) showOpening();
    } else {
      mark('');
      live.textContent = '';
    }
  });
  group.classList.add('enhanced');
  for (const button of buttons) button.hidden = false;
}
enhancePrediction();

// The recording stays the same for both choices. Keep the reader's pick
// only in this page, and always leave a native disclosure for direct reading.
for (const story of stories) {
  const group = story.querySelector('.read-choice');
  const panel = story.querySelector('.turn-answer');
  if (!group || !panel) continue;
  const buttons = [...group.querySelectorAll('[data-guess]')];
  const replies = [...panel.querySelectorAll('[data-reply]')];
  const voice = story.querySelector('[data-choice-status]');
  function mark(pick) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.guess === pick));
    for (const line of replies) line.hidden = line.dataset.reply !== pick;
    voice.textContent = pick ? replies.find(line=>!line.hidden).textContent : '';
  }
  function fitAnswer(from) {
    requestAnimationFrame(()=>{
      if (!panel.open || story.hidden || !from.isConnected) return;
      const top = (document.querySelector('.ap-header')?.getBoundingClientRect().bottom || 0) + 12;
      const anchor = from.getBoundingClientRect();
      const first = panel.querySelector('.answer-copy p + p').getBoundingClientRect();
      const spare = document.documentElement.clientHeight - 16;
      const offset = Math.min(first.bottom - spare, anchor.top - top);
      if (offset > 0) window.scrollBy({top:offset,behavior:'instant'});
    });
  }
  for (const button of buttons) button.addEventListener('click',()=>{
    mark(button.dataset.guess);
    panel.open = true;
    fitAnswer(button);
  });
  const summary = panel.querySelector('summary');
  summary.addEventListener('click',()=>{ if (!panel.open) fitAnswer(summary); });
  panel.addEventListener('toggle',()=>{ if (!panel.open) mark(''); });
  story.addEventListener('keydown',e=>{
    if (e.key!=='Escape' || !panel.open) return;
    const back = group.querySelector('[aria-pressed="true"]') || summary;
    panel.open = false;
    back.focus();
  });
  group.hidden = false;
}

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
  stopTransport();
  revealVideo();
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
  if(!modal.open || (opening.hidden && !video.hasAttribute('src')) || (video.paused && video.readyState>=2) || video.readyState>=3)return;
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
let high;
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
let mode='auto';
// The lightweight stream uses the same video samples as the MP4. Its two-second
// fragments can start with the action the reader chose, even on a slow connection.
const opening = modal.querySelector('[data-opening]');
const automatic = quality.querySelector('[value=auto]');
let playback, openingTime, openingFrame, automaticTimer, streamTimer;
let preferSmall = Boolean(navigator.connection?.saveData ||
  ['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType));
const useHD = () => mode === 'auto' ? !preferSmall : mode === 'high';
function stopTransport(){
  clearTimeout(automaticTimer);
  clearTimeout(streamTimer);
  if (openingFrame!=null) video.cancelVideoFrameCallback?.(openingFrame);
  openingFrame=undefined;
  const previous=playback;
  playback=undefined;
  previous?.destroy();
  video.onloadeddata=null;
}
function waitingButtons(paused){
  const label=paused?'继续播放':'重看';
  restart.textContent=label;
  restart.setAttribute('aria-label',label+'第 '+selectedTurn+' 回合');
  if(!opening.hidden) opening.querySelector('span').textContent=paused?'已暂停':opening.dataset.label;
}
function revealVideo(){
  clearTimeout(automaticTimer);
  clearTimeout(streamTimer);
  opening.hidden=true;
  if(restart.textContent==='继续播放')waitingButtons(false);
  opening.style.removeProperty('background-image');
  video.removeAttribute('aria-busy');
}
function waitingForPicture(slug,target,at,resume,request){
  openingTime=target;
  opening.hidden=false;
  video.setAttribute('aria-busy','true');
  const first = Math.abs(target - start) < .25;
  const still = new URL('zh/ui/before-'+slug+'.jpg',assets);
  opening.style.backgroundImage=first?'url("'+still.href+'")':'none';
  const turn=first?selectedTurn:at?.turn;
  opening.dataset.label=turn ? '正在载入第 '+turn+' 回合' : '正在载入原录像';
  waitingButtons(!resume);
  if(video.requestVideoFrameCallback){
    const draw=(_,meta)=>{
      if(request!==filmRequest || opening.hidden || !modal.open)return;
      // WebKit can initially present the first frame of the file on a deep seek.
      if(!video.seeking && meta.mediaTime>=target-.16 && video.currentTime>=target-.16){
        revealVideo();
        updateCommentary();
      }else openingFrame=video.requestVideoFrameCallback(draw);
    };
    openingFrame=video.requestVideoFrameCallback(draw);
  }
  if(resume) armAutomatic(request);
}
// While no frame is available the media clock still says 0:00. Keep the
// requested turn and the viewer's pause independent of that temporary time.
function armAutomatic(request) {
  clearTimeout(automaticTimer);
  if(!high || mode!=='auto' || opening.hidden || !modal.open)return;
  automaticTimer=setTimeout(()=>{
    if(request!==filmRequest || !modal.open || mode!=='auto' || opening.hidden || video.paused)return;
    preferSmall=true;
    loadFilm(false,{...loadingPosition,play:true});
  },6000);
}
video.addEventListener('pause',()=>{
  if(!modal.open || opening.hidden || !video.paused || video.error ||
     !video.hasAttribute('src') || !loadingPosition)return;
  clearTimeout(automaticTimer);
  loadingPosition.play=false;
  waitingButtons(true);
});
video.addEventListener('play',()=>{
  if(!modal.open || opening.hidden || video.paused || !loadingPosition)return;
  loadingPosition.play=true;
  waitingButtons(false);
  armAutomatic(filmRequest);
});
// A paused seek, or a browser without frame callbacks, can finish at a still.
function readyPicture(){
  if(opening.hidden || !modal.open || video.readyState<2 || video.seeking ||
     (video.requestVideoFrameCallback && !video.paused) || video.currentTime < openingTime-.16)return;
  revealVideo();
  updateCommentary();
}
for(const event of ['loadeddata','seeked','playing','timeupdate'])video.addEventListener(event,readyPicture);
async function smallStream(slug,target,request) {
  const fallback=()=>{
    if(request!==filmRequest || !modal.open)return;
    const at=opening.hidden?position():loadingPosition;
    loadFilm(false,at,false);
  };
  streamTimer=setTimeout(fallback,8500);
  monitorBuffer();
  try{
    const {default:Hls}=await import('./segments.js');
    if(request!==filmRequest || !modal.open)return;
    if(!Hls.isSupported())return fallback();
    playback=new Hls({
      enableWorker:false, startPosition:target, startFragPrefetch:true,
      maxBufferLength:6, maxMaxBufferLength:8, maxBufferSize:1500000, backBufferLength:6
    });
    // If this host blocks the playlist or an individual segment, the MP4
    // can still be usable. Avoid waiting through several player retries.
    playback.on(Hls.Events.ERROR,(_,info)=>{
      if(info.fatal || info.type===Hls.ErrorTypes.NETWORK_ERROR)queueMicrotask(fallback);
    });
    playback.on(Hls.Events.MEDIA_ATTACHED,()=>{
      if(request===filmRequest && modal.open && loadingPosition?.play)playFilm();
    });
    playback.attachMedia(video);
    playback.loadSource(new URL('media/matches/'+slug+'/index.m3u8', assets).href);
  }catch{fallback()}
}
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
function loadFilm(hd, at, allowStream=true) {
  if (!currentArticle || !modal.open) return;
  const still = currentArticle.querySelector('[data-video]');
  const slug = still.dataset.video;
  filmRequest++;
  stopTransport();
  releaseLocalTrack();
  high = hd;
  stopBuffer();
  video.hidden = false;
  modal.style.removeProperty('--film-ratio');
  automatic.textContent=(mode==='auto')?(hd?'自动 · 高清':'自动 · 省流'):'自动';
  quality.value=mode==='auto'?'auto':(hd?'high':'low');
  const cue = Number(hd ? still.dataset.hd : still.dataset.time);
  // Both cuts of each excerpt start with a sliding label from the previous
  // turn. Cue the teaser just after it settles, leaving the source video,
  // subtitle timings and exact full-replay links alone.
  start = cue + 13 / 30;
  const times=clock(hd);
  const resume=at?.play ?? true;
  const target=at ? times[at.turn]+(times[at.turn+1]-times[at.turn])*at.fraction : start;
  loadingPosition = at ?? {turn:selectedTurn, fraction:(start-cue)/(times[selectedTurn+1]-cue), play:resume};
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
  const stream=allowStream && !hd && mode==='auto' && window.MediaSource?.isTypeSupported?.('video/mp4; codecs="avc1.64001f"');
  if(stream){
    video.removeAttribute('src');
    video.load();
  }
  waitingForPicture(slug,target,at,resume,filmRequest);
  if(stream){
    updateCommentary();
    void smallStream(slug,target,filmRequest);
    return;
  }
  video.src = assets + (hd ? 'media/films/' : 'media/matches/') + slug + '.mp4#t=' + target;
  // WebKit reports zero at loadedmetadata even when it is about to apply
  // the URL's time fragment. Two seeks can leave a resumed play() pending.
  // Use the first decoded frame to detect a genuinely ignored fragment.
  const request = filmRequest;
  video.onloadeddata = () => {
    video.onloadeddata=null;
    if (request === filmRequest && modal.open && !video.seeking &&
        Math.abs(video.currentTime - target) > .5) {
      video.currentTime = Math.min(target, video.duration);
    }
  };
  updateCommentary();
  if (resume) playFilm();
  else video.load();
}
quality.addEventListener('change',()=>{
  mode = quality.value;
  if (useHD()===high && filmError.hidden && (video.hasAttribute('src')||!opening.hidden)){
    if(!video.paused)armAutomatic(filmRequest);
    return;
  }
  const at=opening.hidden?position():loadingPosition;
  loadFilm(useHD(),at);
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
  if (!opening.hidden || !video.readyState || video.seeking) {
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
    if (error.name==='NotAllowedError'){revealVideo();return}
    if (error.name!=='AbortError')unavailable();
  });
}
if (typeof modal.showModal === 'function') {
  video.textTracks.addEventListener('change', updateCommentary);
  // Some original, smaller recordings are 960 × 664 rather than 16:9.
  video.addEventListener('loadedmetadata', () => {
    if(video.videoWidth && video.videoHeight)
      modal.style.setProperty('--film-ratio', String(video.videoWidth / video.videoHeight));
  });
  video.addEventListener('timeupdate', updateCommentary);
  video.addEventListener('seeked', updateCommentary);
  document.addEventListener('fullscreenchange', () => onFullscreen(document.fullscreenElement === video));
  video.addEventListener('webkitbeginfullscreen', () => onFullscreen(true));
  video.addEventListener('webkitendfullscreen', () => onFullscreen(false));
  jump.addEventListener('click', () => { video.currentTime = Number(jump.dataset.start); playFilm(); video.focus(); });
  for (const link of document.querySelectorAll('[data-film]')) {
    link.hidden = false;
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.button) return;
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
      loadFilm(useHD());
    });
  }
  video.addEventListener('error', () => {
    if (!modal.open || !video.hasAttribute('src')) return;
    const at=opening.hidden?position():loadingPosition;
    if (high)loadFilm(false,at);
    else if(playback)loadFilm(false,at,false);
    else unavailable();
  });
  restart.addEventListener('click', () => {
    if (!filmError.hidden) return loadFilm(useHD());
    if (!opening.hidden && !loadingPosition?.play) {
      loadingPosition.play=true;
      waitingButtons(false);
      if(video.hasAttribute('src'))playFilm();
      return;
    }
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
    stopTransport();
    revealVideo();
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
const slices = [...chart.querySelectorAll('[data-sequence]')];
const announcePoint = chart.querySelector('[data-chart-announcement]');
const segmentStops = new Map();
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
  'top-five': ['11/29', '01:15 到 01:27，积分涨了 3 分，名次反而退了一位。08:34 追到第五。', -1],
  summit: ['12/05', '06:55 到 08:09，前后查了 17 次榜，次次都是第五。10:12 登顶。', 154]
};
let groups, group, period, selected, width, plottedHeight;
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
  for (const button of segmentStops.get(period) || []) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.step) === i));
  }
  plot.querySelector('.cursor').setAttribute('transform', 'translate(' + point.x + ' 0)');
  plot.querySelectorAll('.cursor circle').forEach(c => c.setAttribute('cy', point.y));
}
function draw() {
  if (!group || stage.hidden) return;
  width = stage.clientWidth;
  const height = stage.clientHeight;
  plottedHeight = height;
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
  for (const row of slices) row.hidden = row.dataset.sequence !== key || !segmentStops.has(key);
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
function showReading(){
  if (announcePoint) announcePoint.textContent = caption.textContent;
  const bar = document.querySelector('.ap-header').getBoundingClientRect().bottom;
  if (caption.getBoundingClientRect().top < bar)
    chart.scrollIntoView({block:innerHeight<=510?'start':'center',behavior:'instant'});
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
      showReading();
    });
  }
  const breaks = points.map((p,i) => i && p.t - points[i-1].t > 86400000 ? i : -1).filter(i => i > 0);
  groups = {all:{points,breaks}};
  for (const segment of data[1].periods) {
    groups[segment.id] = {points:segment.points.map(([time,elo,rank])=>({t:Date.parse(time),elo,rank})), breaks:segment.breakBefore};
  }
  // Never attach a caption to the wrong reading when a cached file differs.
  for (const row of slices) {
    const key = row.dataset.sequence;
    const markers = [...row.querySelectorAll('[data-step]')];
    const matches = button => {
      const point = groups[key]?.points[Number(button.dataset.step)];
      return point && point.t === Date.parse(button.querySelector('time').dateTime) &&
        point.elo === Number(button.dataset.elo) && (point.rank ?? null) ===
        (button.hasAttribute('data-place') ? Number(button.dataset.place) : null);
    };
    if (!markers.length || !markers.every(matches)) throw new Error('The recorded time and score no longer match.');
    segmentStops.set(key, markers);
    for (const button of markers) button.addEventListener('click', () => {
      if (key !== period) return;
      observeAt(Number(button.dataset.step));
      showReading();
    });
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
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (stage.clientWidth !== width || stage.clientHeight !== plottedHeight) draw(); }).observe(stage);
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
  for (const row of slices) row.hidden = true;
  stage.hidden = true;
  chart.querySelector('.chart-options').hidden = true;
  chart.querySelector('#chart-alt').hidden = false;
  description.textContent = '查看下方积分数据和榜单来源。';
});

// Four dates, preserved as ordinary anchors if the page is read offline.
// A date change within the same chart replaces just that step in history.
function readFourDays() {
  const area=document.getElementById('pursuit');
  if(!area) return;
  const sheets=[...area.querySelectorAll('[data-leaf]')];
  const tabs=[...area.querySelectorAll('[data-date]')];
  const index=key=>sheets.findIndex(leaf=>key==='#'+leaf.id||key==='#day-title-'+leaf.dataset.leaf);
  const nav=area.querySelector('.day-titles');
  const note=area.querySelector('[data-dates-note]');
  if(!nav||!note||tabs.length!==sheets.length||!tabs.every((a,i)=>index(a.hash)===i))return;
  let current=-1;
  function scrollToDate(force=false){
    const bar=document.querySelector('.ap-header')?.getBoundingClientRect().bottom||0;
    const pos=nav.getBoundingClientRect();
    if(force||pos.top<bar-1||pos.bottom>innerHeight-52)
      nav.scrollIntoView({block:'start',behavior:'instant'});
  }
  function show(i,announce){
    if(i<0||current===i)return;
    current=i;
    tabs.forEach((a,n)=>{
      if(n===i)a.setAttribute('aria-current','step');
      else a.removeAttribute('aria-current');
      sheets[n].hidden=i!==n;
    });
    if(announce)note.textContent=tabs[i].textContent+'。'+sheets[i].querySelector('h3').innerText;
  }
  function goto(i,focus){
    if(i<0||i>=sheets.length)return;
    const hash=tabs[i].hash;
    if(location.hash!==hash){
      const sameStep=location.hash==='#pursuit'||index(location.hash)!==-1;
      try{
        if(sameStep)history.replaceState(history.state,'',hash);
        else history.pushState(history.state,'',hash);
      }catch{location.hash=hash}
    }
    // pushState does not emit hashchange. Keep translations aligned even
    // when the reader scrolls straight to a date from another section.
    window.dispatchEvent(new Event('ap:date'));
    show(i,true);
    scrollToDate();
    if(focus==='date')tabs[i].focus({preventScroll:true});
    if(focus==='next'){
      const next=sheets[i].querySelector('.day-controls a');
      const box=next.getBoundingClientRect();
      const bar=document.querySelector('.ap-header')?.getBoundingClientRect().bottom||0;
      const canFocusNext=box.top>=bar+4&&box.bottom<=innerHeight-4;
      (canFocusNext?next:tabs[i]).focus({preventScroll:true});
    }
  }
  function restore(){
    const n=index(location.hash);
    if(n<0&&location.hash!=='#pursuit')return;
    show(Math.max(0,n),false);
    if(n>=0)requestAnimationFrame(()=>scrollToDate(true));
  }
  area.addEventListener('click',e=>{
    const a=e.target.closest('.day-titles a,.next-leaf');
    if(!a||e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey||e.button)return;
    const n=index(a.hash);
    if(n<0)return;
    e.preventDefault();
    goto(n,a.matches('.next-leaf')?'next':'date');
  });
  nav.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const i=tabs.indexOf(e.target);
    if(i<0)return;
    const n={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key];
    if(n===undefined)return;
    e.preventDefault();
    goto((n+tabs.length)%tabs.length,'date');
  });
  // A horizontal swipe is optional. Keep vertical scrolling, screen-edge
  // navigation, zoom and the ordinary links available on the same page.
  let finger=null;
  area.addEventListener('touchstart',event=>{
    finger=null;
    if(event.touches.length!==1||!event.target.closest('.day-plot'))return;
    const t=event.touches[0];
    if(t.clientX<28||t.clientX>innerWidth-28)return;
    finger={x:t.clientX,y:t.clientY,id:t.identifier};
  },{passive:true});
  area.addEventListener('touchcancel',()=>{finger=null},{passive:true});
  area.addEventListener('touchend',event=>{
    const start=finger;finger=null;
    if(!start||event.touches.length!==0||event.changedTouches.length!==1)return;
    const t=event.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;
    if(t.identifier===start.id&&Math.abs(dx)>50&&Math.abs(dx)>2.5*Math.abs(dy))
      goto(current+(dx<0?1:-1),'swipe');
  },{passive:true});
  area.setAttribute('data-ready','');
  show(Math.max(0,index(location.hash)),false);
  window.addEventListener('hashchange',restore);
  window.addEventListener('popstate',restore);
  window.addEventListener('pageshow',restore);
  if(index(location.hash)>=0)restore();
}
readFourDays();

// Keep the first line of the answer alongside the question, even when the
// reader opened the fold from the very bottom of a small screen.
for(const fold of document.querySelectorAll('.day-source')){
  fold.addEventListener('toggle',()=>{
    if(!fold.open)return;
    const rect=fold.querySelector('summary').getBoundingClientRect();
    const bar=document.querySelector('.ap-header')?.getBoundingClientRect().bottom||0;
    if(rect.bottom+140>innerHeight||rect.top<bar)
      fold.scrollIntoView({behavior:'instant',block:'start'});
  });
}

// The map is the single source of locations. Give its small red dots an
// equivalent, larger target without a second data request or a visitor total.
function indexLocations() {
  const section=document.getElementById('visitor-map');
  const map=section?.querySelector('visitor-atlas[data-ready]');
  const layer=map?.querySelector('[data-points]');
  const list=section?.querySelector('[data-atlas-index]');
  if (!map || !layer || !list || !window.MutationObserver) return;
  const pin=code=>layer.querySelector('[data-code="'+code+'"]');
  function attach(button) {
    const code=button.dataset.regionKey;
    const hover=on=>pin(code)?.dispatchEvent(new Event(on?'pointerenter':'pointerleave'));
    button.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse') hover(true); });
    button.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse') hover(false); });
    button.addEventListener('focus',()=>{ if(button.matches(':focus-visible')) hover(true); });
    button.addEventListener('blur',()=>hover(false));
    button.addEventListener('click',()=>pin(code)?.dispatchEvent(new MouseEvent('click',{bubbles:true})));
    button.addEventListener('keydown',e=>{
      if (e.key==='Escape') pin(code)?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
    });
  }
  function reflect() {
    for(const item of list.querySelectorAll('button')) {
      const mark=pin(item.dataset.regionKey);
      item.setAttribute('aria-pressed',mark?.getAttribute('aria-pressed') || 'false');
      item.toggleAttribute('data-pointed',!!mark?.hasAttribute('data-active'));
    }
  }
  function reconcile() {
    const old=[...list.querySelectorAll('[data-region-key]')];
    const focused=old.indexOf(document.activeElement);
    for (const item of old) if (!pin(item.dataset.regionKey)) item.parentNode.remove();
    const marks=[...layer.querySelectorAll('[data-code]')];
    list.hidden=!marks.length;
    for (const mark of marks) {
      const code=mark.getAttribute('data-code');
      if (!/^[A-Z]{2}$/.test(code)) continue;
      const item=list.querySelector('[data-region-key="'+code+'"]');
      if (item?.tagName==='BUTTON') continue;
      const target=document.createElement('button');
      target.type='button';
      target.dataset.regionKey=code;
      target.textContent=mark.getAttribute('aria-label');
      attach(target);
      if (item) item.replaceWith(target);
      else {
        const row=document.createElement('li');
        row.append(target);list.append(row);
      }
    }
    reflect();
    // A fresh list may remove the region a keyboard reader was on.
    if(focused>=0&&!old[focused].isConnected) {
      const items=list.querySelectorAll('button');
      const next=items[Math.min(focused,items.length-1)]||section.querySelector('h2');
      if(!items.length) next.tabIndex=-1;
      next.focus({preventScroll:true});
    }
  }
  reconcile();
  new MutationObserver(changes=>{
    if(changes.some(c=>c.type==='childList'))reconcile();
    else reflect();
  }).observe(layer,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','data-active']});
}
if ('customElements' in window && document.querySelector('[data-atlas-index]')) {
  customElements.whenDefined('visitor-atlas').then(indexLocations);
}
