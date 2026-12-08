(() => {
  const byId = (id) => document.getElementById(id);
  const viewer = byId('viewer'), stage = byId('stage'), field = byId('field');
  const play = byId('play'), prev = byId('previous'), next = byId('next'), jump = byId('jump'), rate = byId('rate');
  const query = new URLSearchParams(location.search);
  const language = query.get('lang');
  const tr = (zh, en, ja) => language === 'ja' ? ja : language === 'en' ? en : zh;
  const total = Number(viewer.dataset.total);
  const label = (n) => n === 0 ? tr('赛前预览','Preview','対戦前のプレビュー') : tr('第 '+n+' 回合','Turn '+n,n+'ターン目');
  const protocol = document.querySelector('.battle-log-data').textContent.trim().split('\n');
  const winner = protocol[protocol.length - 1].slice(5);
  const clampTurn = (n) => Math.max(0, Math.min(total, Number.isFinite(Number(n)) ? Math.trunc(Number(n)) : 0));
  function resize() { field.style.transform = 'scale(' + stage.clientWidth / 640 + ')'; }
  resize();
  new ResizeObserver(resize).observe(stage);
  document.documentElement.lang = tr('zh-Hans','en','ja');
  document.title = tr('AlphaPoké · 对局回放', 'AlphaPoké · Match replay','AlphaPoké · 対戦リプレイ');
  document.querySelector('.toolbar').setAttribute('aria-label',tr('回放控制','Replay controls','リプレイの操作'));
  prev.setAttribute('aria-label',tr('上一回合','Previous turn','前のターン'));
  next.setAttribute('aria-label',tr('下一回合','Next turn','次のターン'));
  rate.setAttribute('aria-label',tr('播放速度','Playback speed','再生速度'));
  byId('jump-label').textContent = tr('跳转回合','Go to turn','ターンを選ぶ');
  for(let n=0; n<=total; n++) jump.add(new Option(label(n), String(n)));

  const battle = new Battle({id:'gen9doublesou-'+viewer.dataset.seed,$frame:$('.battle'),$logFrame:$('.battle-log'),log:protocol,isReplay:true,paused:true,autoresize:false});
  battle.setMute(true);
  battle.setViewpoint('p2');
  // The parent can control an embed by turn without mapping frames to seconds.
  const notify = (type, details) => {
    if (parent !== window && location.origin !== 'null') parent.postMessage({type,...details}, location.origin);
  };
  let previousState = '';
  function update(state) {
    const turn = clampTurn(battle.turn), ended = battle.ended && battle.atQueueEnd;
    const final = ended ? (winner === 'QingChampBot' ? tr('QingChampBot 获胜','QingChampBot wins','QingChampBotの勝利') : tr('对手获胜','Opponent wins','対戦相手の勝利')) : '';
    const flags = [turn, ended, battle.paused, state === 'error'].join('/');
    if(flags === previousState) return;
    previousState = flags;
    byId('current').textContent = label(turn);
    byId('outcome').textContent = state === 'error' ? tr('这段动作无法显示','This action could not be rendered','この動作を表示できませんでした') : final;
    play.textContent = ended ? tr('重播','Replay','もう一度見る') : battle.paused ? tr('播放','Play','再生') : tr('暂停','Pause','一時停止');
    jump.value = String(turn); prev.disabled = turn <= 0; next.disabled = turn >= total; play.disabled = jump.disabled = rate.disabled = false;
    viewer.dataset.turn = String(turn); viewer.dataset.ended = String(Boolean(ended)); viewer.dataset.playing = String(!battle.paused && !ended);
    notify('alphapoke-replay-state',{turn,total,playing:!battle.paused && !ended,ended:Boolean(ended)});
  }
  function seek(n, resume) {
    battle.pause(); battle.seekTurn(clampTurn(n));
    if (resume) battle.play();
    update();
  }
  battle.subscribe(update);
  play.onclick = () => {
    if(battle.ended && battle.atQueueEnd) seek(0,true);
    else if(battle.paused) battle.play();
    else battle.pause();
  };
  prev.onclick = () => seek(battle.turn-1, !battle.paused && !battle.atQueueEnd);
  next.onclick = () => seek(battle.turn+1, !battle.paused && !battle.atQueueEnd);
  jump.onchange = () => seek(jump.value,!battle.paused && !battle.atQueueEnd);
  let fast = false;
  rate.onclick = () => {
    fast = !fast; battle.messageShownTime = 1; battle.messageFadeTime = fast ? 50 : 300;
    battle.scene.updateAcceleration(); rate.textContent = fast ? tr('快放','Fast','高速') : '1×'; rate.setAttribute('aria-pressed',String(fast));
  };
  window.addEventListener('message',(event) => {
    if(event.origin !== location.origin || event.source !== parent || event.data?.type !== 'alphapoke-replay-seek') return;
    seek(event.data.turn, event.data.play === true);
  });
  // Official game log stays inside the replay. Navigation uses local controls.
  document.addEventListener('click',(event) => { if(event.target.closest('.battle a')) event.preventDefault(); });
  if(query.has('turn') || query.get('play') === '1') seek(query.get('turn') || 0,query.get('play') === '1');
  update(); viewer.dataset.ready='true';
  notify('alphapoke-replay-ready',{turn:clampTurn(battle.turn),total});
})();
