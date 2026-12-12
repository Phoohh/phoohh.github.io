// Keep the native Showdown viewer intact. Chinese notes stay outside it.
const host=document.querySelector('battle-replay');
const frame=host?.querySelector('iframe');
// A script-free visit can jump to the original MP4 timing. With the
// interactive player, retain the regular Showdown link and share target.
for (const a of document.querySelectorAll('battle-replay a[data-replay-href]')) {
  a.href = a.dataset.replayHref;
}

// Some browsers eagerly download images in closed details when scripts
// are disabled. Keep the picture dormant even on those connections.
for (const box of document.querySelectorAll('.turn-still')) {
  const template = box.querySelector('template[data-still]');
  if (!template) continue;
  const show = () => {
    if (!box.open) return;
    box.removeEventListener('toggle', show);
    const img = document.importNode(template.content.querySelector('img'),false);
    const a = template.parentElement;
    img.addEventListener('load', () => a.replaceChildren(img), {once:true});
    // In case of an error leave the direct link available.
    img.src = a.href;
  };
  box.addEventListener('toggle',show);
  show();
}

// Keep paragraph links in reading mode when changing languages. The
// translated editions have a turn list, but no matching paragraph anchors.
function translateReadingLink() {
  const paragraph = location.hash === '#turns-title' ||
    /^#note-\d+$/.test(location.hash) && document.getElementById(location.hash.slice(1));
  if (!paragraph && (location.hash === '#watch' ||
      (!location.hash && new URL(location.href).searchParams.has('turn')))) return;
  for(const lang of document.querySelectorAll('a[data-language-link]')){
    const url=new URL(lang.href);
    url.searchParams.delete('turn');
    url.hash=paragraph?'turns-title':'';
    if(lang.href!==url.href)lang.href=url;
  }
}

// Pair the active turn with a short observation. Full notes stay in the chapter list.
function present(replay, player, initial) {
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
    if(!replay.classList.contains('arena-ready')||document.fullscreenElement||film.webkitDisplayingFullscreen)return;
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
  let current = initial;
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
    // Watch network completion without keeping a retry loop active while reading.
    for(const type of ['load','error'])player.contentDocument.addEventListener(type,e=>{
      if(pending && e.target.matches?.('.battle img')){
        clearTimeout(poll);
        poll=setTimeout(notice,20);
      }
    },true);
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
  // The player's ready message means its controls work. It can arrive much
  // earlier than the artwork. Hold only explicit jumps and the opening scene.
  const readNow = standby.querySelector('[data-read-turn]');
  const sceneTitle = standby.querySelector('[data-scene-title]');
  const send = (turn,play) => player.contentWindow?.postMessage(
    {type:'alphapoke-replay-seek',turn,play}, origin);
  let pending, poll, patience;
  function cancelScene(){
    clearTimeout(patience);
    clearTimeout(poll);
    pending = null;
    standby.hidden = true;
    waiting.hidden = true;
  }
  function openScene(turn,play) {
    cancelScene();
    pending = {turn,play,held:false,slow:false,firstReady:0,lastRequest:0};
    const mark = marks.find(a=>+a.dataset.turn===turn);
    sceneTitle.textContent = mark?.querySelector('strong')?.textContent || (turn ? '第 '+turn+' 回合' : '赛前预览');
    standbyLabel.textContent='正在载入 Showdown 回放…';
    standby.hidden=false;
    backup.hidden=true;
    patience = setTimeout(()=>{
      if(pending){ pending.slow=true; notice(); }
    },3500);
    notice();
  }
  function notice() {
    clearTimeout(poll);
    const want=pending;
    if(!want || panel.open)return;
    const doc=player.contentDocument;
    const view=doc?.getElementById('viewer')?.dataset;
    const loaded=ready();
    let failed=!loaded && (!doc || (doc.readyState==='complete' && doc.URL!=='about:blank'));
    let label = failed ? 'Showdown 回放未能载入' : '正在载入 Showdown 回放…';
    if(loaded) {
      supportTooltips();
      const now=performance.now();
      if(!want.firstReady)want.firstReady=now;
      const aligned=+view.turn===want.turn;
      const characters=[...doc.querySelectorAll('.battle img')].filter(img=>
        /\/sprites\/(?:ani|gen\d+(?:ani)?)(?:-back|-shiny|-back-shiny|-shiny-back)?\//.test(img.src));
      const count=characters.filter(img=>img.complete&&img.naturalWidth>0).length;
      const expected=Math.max(1,doc.querySelectorAll('.battle .statbar').length);
      const complete=characters.length>=expected && count===characters.length;
      // A real scene, including substitutes and transformed forms, is ready.
      if(aligned && complete && !((want.held || !want.play) && view.playing==='true')){
        const focused=standby.contains(document.activeElement);
        cancelScene();
        if(focused)player.focus({preventScroll:true});
        if(want.held && want.play)send(want.turn,true);
        return;
      }
      // The shared player can still be processing its initial seek.
      if(now-want.lastRequest>180 && ((aligned && view.playing==='true') ||
          (!aligned && now-want.firstReady>360))) {
        want.held=true;
        want.lastRequest=now;
        send(want.turn,false);
      }
      failed = aligned && characters.some(img=>img.complete && !img.naturalWidth);
      if(failed) label='部分角色图像未能载入';
      else if(aligned&&characters.length)label='正在载入对战画面 · '+count+' / '+characters.length;
      if(!failed && !want.slow)poll=setTimeout(notice,85);
    }
    backup.hidden=!(want.slow||failed);
    if(standbyLabel.textContent!==label)standbyLabel.textContent=label;
    waiting.hidden=backup.hidden;
    if(!waiting.hidden){
      const message=failed?'原回放暂时不可用，下方保留了逐回合讲解。':
        (want.play?'画面到齐后会从这里开始播放。':'画面到齐后会停在这里。');
      if(waiting.textContent!==message)waiting.textContent=message;
    }
  }
  player.addEventListener('load',notice);
  readNow.addEventListener('click',async()=>{
    const turn=pending?.turn??current;
    if(pending)pending.play=false;
    if(ready())send(turn,false);
    if(document.fullscreenElement===screen)await document.exitFullscreen().catch(()=>{});
    const link=marks.find(a=>+a.dataset.turn===turn) || marks.find(a=>+a.dataset.turn>turn) || marks[0];
    if(link){
      // WebKit re-applies the original #watch fragment while a frame is loading.
      // Give the reader a stable link to this paragraph, without autoplay.
      const target='#'+link.id;
      const tidy=()=>{
        if(location.hash!==target)return;
        const url=new URL(location.href);
        url.searchParams.delete('turn');
        history.replaceState(history.state,'',url);
        returnToReading();
        link.focus({preventScroll:true});
        // Native fragment scrolling can run while the failed viewer still
        // occupies the top of this column. Align after restoring the essay.
        const alignNote=()=>{
          if(location.hash!==target || document.activeElement!==link)return;
          const rect=link.getBoundingClientRect();
          const bar=header?.getBoundingClientRect().bottom||0;
          if(rect.top<bar+1 || rect.top>innerHeight*.5 || rect.bottom>innerHeight)
            link.scrollIntoView({block:'start',behavior:'instant'});
        };
        alignNote();
        requestAnimationFrame(alignNote);
      };
      if(location.hash===target){
        tidy();
      }else{
        window.addEventListener('hashchange',tidy,{once:true});
        location.replace(target);
      }
    }
  });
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
  track.addEventListener('load',()=>show(current));
  track.track.mode='hidden';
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
    queueMicrotask(translateReadingLink);
    // A slow renderer can finish upgrading after the reader has already
    // returned to the text. A late ready message must not restart the scene.
    if(!replay.classList.contains('arena-ready')){
      if(e.data?.type==='alphapoke-replay-ready' ||
         (e.data?.type==='alphapoke-replay-state' && ready() &&
          player.contentDocument.getElementById('viewer').dataset.playing==='true'))send(current,false);
      return;
    }
    if(e.data?.type==='alphapoke-replay-ready')return notice();
    if(panel.open||e.data?.type!=='alphapoke-replay-state')return;
    if(pending){
      notice();
      if(pending || Number(e.data.turn)!==Number(player.contentDocument?.getElementById('viewer')?.dataset.turn))return;
    }
    if(Number.isInteger(e.data.turn) && e.data.turn>=0 && e.data.turn<=Number(replay.dataset.total)) {
      waiting.hidden=true;
      show(e.data.turn);
    }
  });
  function choose(hd) {
    if(panel.open===hd)return;
    const turn=current;
    const playing=hd?(pending?.play ?? (player.contentDocument?.getElementById('viewer')?.dataset.playing==='true')):!film.paused;
    panel.open=hd;
    // The native details toggle runs later. Drop the previous view's error
    // before a frame can paint it over the newly selected view.
    cancelScene();
    controls.forEach(c=>c.setAttribute('aria-pressed',String((c.dataset.view==='film')===hd)));
    if(hd){
      if(film.dataset.poster && !film.hasAttribute('poster'))film.poster=film.dataset.poster;
      if(film.error || film.networkState===film.NETWORK_NO_SOURCE)unavailable();
      send(turn,false);
      film.currentTime=times.find(([n])=>n===turn)?.[1] || 0;
      if(playing)film.play().catch(()=>{});
    }else{
      film.pause();
      // The base player pauses both layers on details.toggle. Resume after
      // it has finished its own handoff so that playback state survives.
      panel.addEventListener('toggle',()=>{
        if(!panel.open){send(turn,playing);openScene(turn,playing)}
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
    if(!panel.open)openScene(+mark.dataset.turn,true);
    show(+mark.dataset.turn);
    if (document.fullscreenElement) return;
    const rect=screen.getBoundingClientRect();
    const top=header?.getBoundingClientRect().bottom || 0;
    if (rect.top < top-1 || rect.top>innerHeight*.4) {
      replay.scrollIntoView({block:'start',behavior:'instant'});
    }
  });
  function returnToReading(){
    const url=new URL(location.href);
    if (url.hash==='#watch' || (!url.hash && url.searchParams.has('turn'))) return;
    cancelScene();
    if (!film.paused)film.pause();
    if (ready() && player.contentDocument.getElementById('viewer').dataset.playing==='true')send(current,false);
    if(url.searchParams.has('turn')){
      url.searchParams.delete('turn');
      history.replaceState(history.state,'',url);
    }
    replay.classList.remove('arena-ready');
    translateReadingLink();
  }
  window.addEventListener('popstate',returnToReading);
  window.addEventListener('hashchange',returnToReading);
  panel.querySelector('summary').hidden=true;
  toolbar.hidden=false;
  replay.classList.add('arena-ready');
  translateReadingLink();
  if(!panel.open)openScene(current, current>0 || location.hash==='#watch');
  show(current);
}

// Opening the essay should never fetch a replay client, battle sprites,
// video poster or captions. Old ?turn=…#watch URLs still start immediately.
if (host && frame) {
  const marks = [...host.querySelectorAll('a[data-turn]')];
  const checkTurn = () => {
    const requested=Number(new URL(location.href).searchParams.get('turn'));
    return Number.isInteger(requested) && requested>0 && requested<=Number(host.dataset.total) ? requested : 0;
  };
  const reader = () => location.hash==='#decision' || location.hash==='#turns-title' ||
    marks.some(a => '#'+a.id===location.hash);
  let launched=false;
  let readingSpot, opener;
  function launch(turn) {
    if (launched) {
      host.classList.add('arena-ready');
      // Forward can restore a paused player without a new state message.
      for(const lang of document.querySelectorAll('a[data-language-link]')){
        const url=new URL(lang.href);
        if(turn) url.searchParams.set('turn',String(turn));
        else url.searchParams.delete('turn');
        url.hash='watch';
        if(lang.href!==url.href)lang.href=url;
      }
      return;
    }
    launched=true;
    if (!frame.hasAttribute('src')) {
      // WebKit records about:blank as a separate history step if an
      // already attached iframe is navigated after the page has loaded.
      // Attach the same node with its initial URL so Back returns to the
      // paragraph instead of a blank player. The shared controller keeps
      // its reference to this node.
      const holder=frame.parentElement;
      frame.remove();
      frame.src=frame.dataset.nativeSrc;
      holder.append(frame);
    }
    present(host,frame,turn);
  }
  function request(event) {
    return event.button===0 && !(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey);
  }

  // Attach during capture so that the first selected chapter, not the next
  // click, is handled by the same two players and subtitles as a deep link.
  host.addEventListener('click',event=>{
    const mark=event.target.closest('a[data-turn]');
    if(!mark || !request(event))return;
    if(!launched || (location.hash!=='#watch' && !checkTurn())){
      const element=opener||mark;
      readingSpot={element,href:location.href,y:element.getBoundingClientRect().top};
      history.pushState(history.state, '', location.href);
    }
    launch(+mark.dataset.turn);
  },true);
  for (const call of document.querySelectorAll('a[data-launch]')) {
    call.addEventListener('click', event=>{
      if(!request(event)||!customElements.get('battle-replay'))return;
      const link=marks.find(a=>a.dataset.turn===call.dataset.launch);
      if(!link)return;
      event.preventDefault();
      opener=call;
      try{link.click()}finally{opener=null}
      const view=host.querySelector('.replay-choice button[aria-pressed="true"]');
      view?.focus({preventScroll:true});
      host.scrollIntoView({behavior:'instant',block:'start'});
    });
  }
  function address() {
    if(reader()){
      translateReadingLink();
      return;
    }
    const wanted=checkTurn();
    if (wanted || location.hash==='#watch') launch(wanted);
  }
  // Back should resume at the same control. Restoring the reading layout
  // before correcting its position avoids a jump of one player's height.
  window.addEventListener('popstate',()=>{
    const spot=readingSpot;
    if(!spot||location.href!==spot.href)return;
    // WebKit may restore the :target link visually while still sending
    // keyboard events into the invisible frame. Re-enter the link only if
    // both documents report focus.
    if(document.activeElement===spot.element && frame.contentDocument?.hasFocus()){
      spot.element.blur();
      spot.element.focus({preventScroll:true});
    }
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(location.href!==spot.href||!spot.element.isConnected)return;
      const el=spot.element,rect=el.getBoundingClientRect();
      const top=(document.querySelector('.ap-header')?.getBoundingClientRect().bottom||0)+4;
      const y=Math.min(Math.max(top,spot.y),Math.max(top,innerHeight-rect.height-6));
      if(Math.abs(rect.top-y)>1)scrollBy({top:rect.top-y,behavior:'instant'});
      el.focus({preventScroll:true});
      translateReadingLink();
    }));
  });
  document.querySelector('.ap-language')?.addEventListener('toggle',translateReadingLink);
  // A History API traversal that also replaces the query may only emit popstate.
  window.addEventListener('popstate',address);
  window.addEventListener('hashchange',address);
  window.addEventListener('pageshow',address);
  address();
  // The page's shared custom element may also upgrade after this module.
  customElements.whenDefined('battle-replay').then(()=>queueMicrotask(translateReadingLink));
}
