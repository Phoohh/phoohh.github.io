// Keep the native Showdown viewer intact. Chinese notes stay outside it.
const host=document.querySelector('battle-replay');
const frame=host?.querySelector('iframe');
// Pair the active turn with a short observation. Full notes stay in the chapter list.
function present(replay, player) {
  const toolbar = replay.querySelector('.replay-top');
  const panel = replay.querySelector('.cn-film');
  if(!panel || !toolbar) return;
  const film = panel.querySelector('video');
  // Rotation can leave the top half of the scene under the sticky header.
  // Only realign an active, partly visible viewer, never a scrolled-away article.
  const orientation=matchMedia('(orientation: landscape)');
  const header=document.querySelector('.ap-header');
  const screen=replay.querySelector('.screen');
  function alignScene(){
    if(document.fullscreenElement||film.webkitDisplayingFullscreen)return;
    const top=header?.getBoundingClientRect().bottom || 0;
    const box=screen.getBoundingClientRect();
    const scene=(panel.open?film:player).getBoundingClientRect();
    const shown=Math.min(innerHeight,scene.bottom)-Math.max(top,scene.top);
    if(shown<Math.min(90,scene.height*.4)||box.top>=top-1)return;
    window.scrollBy({top:box.top-top-10,behavior:'instant'});
  }
  orientation.addEventListener('change',()=>requestAnimationFrame(()=>requestAnimationFrame(alignScene)));
  const track = film.querySelector('track');
  const comment = replay.querySelector('.turn-comment');
  const next = comment.querySelector('[data-skip]');
  const step = comment.querySelector('[data-round]');
  const note = comment.querySelector('[data-comment]');
  const marks = [...replay.querySelectorAll('[data-turn]')];
  const times = Object.entries(JSON.parse(replay.dataset.filmTurns)).map(([n,t])=>[+n,t]);
  const controls = [...toolbar.querySelectorAll('button[data-view]')];
  const original = replay.querySelector('[data-standalone]');
  const origin = new URL(original.href).origin;
  const requested = Number(new URL(location.href).searchParams.get('turn'));
  let current = Number.isInteger(requested) && requested>0 && requested<=Number(replay.dataset.total) ? requested : 0;
  const waiting = comment.querySelector('[data-loading]');
  const ready = () => player.contentDocument?.getElementById('viewer')?.dataset.ready === 'true';
  const standby = replay.querySelector('.native-standby');
  const standbyLabel = standby.querySelector('[data-standby-label]');
  const backup = standby.querySelector('[data-backup]');
  // The original client already supplies readable alternative text. Render
  // that text directly for optional icons absent from the offline bundle.
  const icons = JSON.parse(standby.dataset.localIcons || '{}');
  let attached;
  function supportTooltips(){
    const dex=player.contentWindow?.Dex;
    if(!dex || dex===attached)return;
    attached=dex;
    for(const [method,group] of [['getTypeIcon','types'],['getCategoryIcon','categories']]){
      if(!icons[group] || typeof dex[method]!=='function')continue;
      const original=dex[method];
      dex[method]=function (...args){
        const html=original.apply(this,args);
        const file=html.match(/\/([^/"]+\.png)"/)?.[1];
        const alt=html.match(/\balt="([^"]+)"/)?.[1];
        if(!file || !alt || icons[group].includes(file))return html;
        const text=document.createElement('span');
        text.textContent=alt;
        return text.outerHTML;
      };
    }
  }
  let stalled=false;
  const timeout = window.setTimeout(() => { stalled=true; notice(); },3500);
  function notice() {
    const loaded = ready();
    const doc = player.contentDocument;
    const failed = !loaded && (!doc || (doc.readyState==='complete' && doc.URL!=='about:blank'));
    if(loaded) {
      clearTimeout(timeout);
      supportTooltips();
    }
    standby.hidden = loaded;
    backup.hidden = !stalled && !failed;
    standbyLabel.textContent = failed ? 'Showdown 回放未能载入' : '正在载入 Showdown 回放…';
    waiting.hidden = panel.open || loaded || backup.hidden;
    if (!waiting.hidden) waiting.textContent = '可以切换到原录像，也可以直接阅读关键回合。';
  }
  notice();
  player.addEventListener('load',notice);
  backup.addEventListener('click',() => {
    choose(true);
    film.focus({preventScroll:true});
    film.play().catch(()=>{});
  });
  const expand = toolbar.querySelector('[data-expand]');
  if (document.fullscreenEnabled && screen.requestFullscreen) {
    expand.hidden = false;
    expand.addEventListener('click', async () => {
      try {
        if(document.fullscreenElement === screen) await document.exitFullscreen();
        else await screen.requestFullscreen();
      } catch {
        waiting.textContent='当前浏览器无法全屏。可使用下方的原版播放器。';
        waiting.hidden=false;
      }
    });
    document.addEventListener('fullscreenchange', () => {
      const active = document.fullscreenElement === screen;
      expand.title = active ? '退出全屏' : '全屏观看回放和讲解';
      expand.setAttribute('aria-label',expand.title);
    });
  }
  let lastText = '';
  function show(turn) {
    current = turn;
    const active = marks.find(a=>+a.dataset.turn===turn);
    const later = marks.find(a=>+a.dataset.turn>turn);
    const selected = active ?? later ?? marks[0];
    const cue = Array.from(track.track.cues || []).find(c=>c.text.startsWith('第 '+turn+' 回合\n'));
    const copy = active ? (cue?.text.split('\n').slice(1).join(' ') || active.querySelector('strong').textContent) : '';
    const label = turn ? '第 '+turn+' 回合' : '赛前预览';
    if(lastText===label+copy)return;
    lastText=label+copy;
    step.textContent=label;
    next.hidden=!later;
    if(later) next.textContent='跳到第 '+later.dataset.turn+' 回合 →';
    note.textContent=copy;
    note.hidden=!copy;
    for(const a of marks)a.closest('li').classList.toggle('current-note',a===active);
    if(selected)comment.hidden=false;
  }
  next.addEventListener('click',()=>{
    const target=marks.find(a=>+a.dataset.turn>current);
    if(target)target.click();
  });
  track.track.mode='hidden';
  track.addEventListener('load',()=>show(current));
  film.addEventListener('timeupdate',()=>{
    if(!panel.open||film.seeking||film.readyState<1)return;
    show(times.reduce((n,[k,time])=>time<=film.currentTime+.005?k:n,0));
  });
  function fullscreen(on){track.track.mode=on?'showing':'hidden'}
  document.addEventListener('fullscreenchange',()=>fullscreen(document.fullscreenElement===film));
  film.addEventListener('webkitbeginfullscreen',()=>fullscreen(true));
  film.addEventListener('webkitendfullscreen',()=>fullscreen(false));
  window.addEventListener('message',e=>{
    if(e.source!==player.contentWindow||e.origin!==origin)return;
    if(e.data?.type==='alphapoke-replay-ready')return notice();
    if(panel.open||e.data?.type!=='alphapoke-replay-state')return;
    if(!standby.hidden)notice();
    if(Number.isInteger(e.data.turn) && e.data.turn>=0 && e.data.turn<=Number(replay.dataset.total)) {
      waiting.hidden=true;
      show(e.data.turn);
    }
  });
  function choose(hd) {
    if(panel.open===hd)return;
    const turn=current;
    const playing=hd?player.contentDocument?.getElementById('viewer')?.dataset.playing==='true':!film.paused;
    panel.open=hd;
    notice();
    controls.forEach(c=>c.setAttribute('aria-pressed',String((c.dataset.view==='film')===hd)));
    if(hd){
      if(film.error || film.networkState===film.NETWORK_NO_SOURCE)unavailable();
      player.contentWindow.postMessage({type:'alphapoke-replay-seek',turn,play:false},origin);
      film.currentTime=times.find(([n])=>n===turn)?.[1] || 0;
      if(playing)film.play().catch(()=>{});
    }else{
      film.pause();
      // The base player pauses both layers on details.toggle. Resume after
      // it has finished its own handoff so that playback state survives.
      panel.addEventListener('toggle',()=>{
        if(!panel.open)player.contentWindow.postMessage({type:'alphapoke-replay-seek',turn,play:playing},origin);
      },{once:true});
    }
    show(turn);
  }
  controls.forEach(c=>c.addEventListener('click',()=>choose(c.dataset.view==='film')));
  function unavailable(){
    if (!panel.open) return;
    waiting.textContent='原录像暂时无法播放。可以切回 Showdown，或直接阅读关键回合。';
    waiting.hidden=false;
  }
  film.addEventListener('error',unavailable);
  film.querySelector('source')?.addEventListener('error',unavailable);
  film.addEventListener('playing',()=>{ if(panel.open) waiting.hidden=true; });
  for (const mark of marks) mark.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    show(+mark.dataset.turn);
    if (document.fullscreenElement) return;
    const rect=screen.getBoundingClientRect();
    const top=header?.getBoundingClientRect().bottom || 0;
    if (rect.top < top-1 || rect.top>innerHeight*.4) {
      replay.scrollIntoView({block:'start',behavior:'instant'});
    }
  });
  panel.querySelector('summary').hidden=true;
  toolbar.hidden=false;
  replay.classList.add('arena-ready');
  show(current);
}
if(frame)present(host,frame);
