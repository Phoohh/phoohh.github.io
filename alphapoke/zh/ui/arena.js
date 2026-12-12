// Read only the replay's visible labels. The original viewer still owns the battle.
import words from './replay-words.js';
const host = document.querySelector('battle-replay');
const frame = host?.querySelector('iframe');
const terms = {
  'Grassy Terrain':'青草场地','Electric Terrain':'电气场地','Psychic Terrain':'精神场地','Misty Terrain':'薄雾场地',
  'Light Screen':'光墙','Reflect':'反射壁','Aurora Veil':'极光幕','Trick Room':'戏法空间',
  'Sun':'晴天','Rain':'雨天','Sandstorm':'沙暴','Snow':'下雪','Tailwind':'顺风',
  'Atk':'攻击','Def':'防御','SpA':'特攻','SpD':'特防','Spe':'速度','Evasion':'闪避','Accuracy':'命中',
  'BRN':'灼伤','SLP':'睡眠','PSN':'中毒','TOX':'剧毒','PAR':'麻痹','FRZ':'冰冻','Taunt':'挑衅',
  'Protosynthesis':'古代活性','Helping Hand':'帮助','Wide Guard':'广域防守','Follow Me':'看我嘛',
  'Costar':'同台共演','Embody Aspect':'面影辉映','Embody Aspect (Wellspring)':'面影辉映',
  'Sword of Ruin':'灾祸之剑','Beads of Ruin':'灾祸之玉',
  'Intimidate':'威吓','Drizzle':'降雨','Drought':'日照','Grassy Surge':'青草制造者',
  'Levitate':'飘浮','Rough Skin':'粗糙皮肤','Water Absorb':'储水','Sand Stream':'扬沙',
  'Justified':'正义之心','Neutralizing Gas':'化学变化气体','Steam Engine':'蒸汽机',
  'Quark Drive':'夸克充能','Booster Energy':'驱劲能量','Weakness Policy':'弱点保险',
  'Focus Sash':'气势披带','Sash':'气势披带','Grassy Seed':'青草种子','Occa Berry':'巧可果',
  'Shuca Berry':'腰木果','Sitrus Berry':'文柚果','White Herb':'白色香草',
  'Protected':'守住了','Protection broken':'守住被破','Blocked':'挡下了','Immune':'无效',
  'Critical hit':'击中要害','Super-effective':'效果绝佳','Resisted':'效果不好','Missed':'没有命中',
  'Failed':'失败','Flinched':'畏缩','Encored':'再来一次','Encore ended':'再来一次结束',
  'Taunted':'受到挑衅','Taunt ended':'挑衅结束','Stats copied':'复制能力变化',
  'Stat drop blocked':'能力没有降低','Restored':'恢复','Faded':'消失','Item knocked off':'道具被拍落',
  'Paralyzed':'麻痹','Burned':'灼伤','Poisoned':'中毒','Asleep':'睡眠','Woke up':'醒来',
  'Already asleep':'已经睡着','Already paralyzed':'已经麻痹','Already burned':'已灼伤',
  'Already poisoned':'已中毒','Confused':'混乱','Substitute':'替身','Protect':'守住','Encore':'再来一次'
};
function clean(s) {return s.replace(/\s+/g,' ').trim()}
function translate(s) {
  if(terms[clean(s)])return terms[clean(s)];
  const name = clean(s).replace(/^.+? \(([^)]+)\)$/, '$1').replace(/-Incarnate$/, '');
  return words[name] || terms[name] || name;
}
function status(s) {
  return translate(clean(s))
    .replace('Perish now','灭歌0').replace('Perish next turn','灭歌1')
    .replace(/Perish in (\d+)/,'灭歌$1').replace('Quark Drive','夸克充能')
    .replace('Throat Chop','深渊突刺').replace(/^already /,'已到极限 ')
    .replace(/\b[A-Za-z]+\b/g,translate).replace(/×\s+/g,'×');
}
const teraTypes = {Dragon:'龙',Electric:'电',Fairy:'妖精',Flying:'飞行',Ghost:'幽灵',Grass:'草',Ground:'地面',Steel:'钢',Water:'水'};
export function enhance(frame) {
  const doc = frame.contentDocument;
  const viewer = doc?.getElementById('viewer');
  if (!viewer || doc.getElementById('hud')) return;
  const battle = doc.querySelector('.battle');
  const el = (tag, cls, text) => {
    const node=doc.createElement(tag);
    if (cls) node.className=cls;
    if (text) node.textContent=text;
    return node;
  };
  const skin=doc.getElementById('arena-skin');
  const link=el('link');
  const styled = new Promise(resolve=>{
    link.addEventListener('load',()=>resolve(true),{once:true});
    link.addEventListener('error',()=>{
      hud.remove();
      fullNote.remove();
      doc.querySelector('#wide')?.remove();
      meter.remove();
      observer.disconnect();
      captions.disconnect();
      size.disconnect();
      document.removeEventListener('fullscreenchange',fit);
      resolve(false);
    },{once:true});
  });
  link.rel='stylesheet';
  link.href=document.querySelector('[data-arena-css]')?.dataset.arenaCss || new URL('arena.css',import.meta.url).href;
  const fullNote=el('div','fullscreen-note');
  const context = frame.closest('dialog')?.querySelector('#film-caption') ?? frame.closest('battle-replay')?.querySelector('[data-comment]');
  function mirrorNote() {
    fullNote.textContent = context && !context.hidden && !context.closest('[hidden]') ? context.innerText : '';
    fit();
  }
  viewer.append(fullNote);
  const captions = new MutationObserver(mirrorNote);
  if(context)captions.observe(context,{subtree:true,characterData:true,childList:true,attributes:true,attributeFilter:['hidden']});
  const hud=el('div');
  hud.id='hud';
  const field=el('div','field-state'), ally=el('div','rail ally'), foe=el('div','rail foe'), action=el('div','action');
  for(const [block,label] of [[foe,'对手'],[ally,'我方'],[field,'场地状态']]){
    block.setAttribute('role','group');
    block.setAttribute('aria-label',label);
  }
  action.setAttribute('role','status');
  hud.append(field,foe,ally,action);
  const stage=doc.getElementById('stage');
  const scene=doc.getElementById('field');
  const hasRails=skin?.textContent.includes('.broadcast.stacked');
  const wrap=el('div','broadcast');
  stage.before(wrap);
  wrap.append(stage);
  scene.append(hud);
  const units = new Map();
  function health(bar) {
    let unit=units.get(bar);
    const strong=bar.querySelector('strong');
    if(!strong) return;
    if(!unit){
      const card=el('div','unit'), head=el('div','unit-head'), name=el('span','unit-name'), hp=el('span','unit-hp'), buffs=el('div','buffs');
      const meter=el('div','meter'), fill=el('i');
      meter.append(fill);
      head.append(name,hp);card.append(head,meter,buffs);
      const near=bar.classList.contains('rstatbar');
      (near?ally:foe).append(card);
      card.style.order=bar.classList.contains(near?'leftstatbar':'rightstatbar')?'1':'2';
      // Double battles mirror the opponent's two slots. Keep the position
      // stable when a switch temporarily leaves only one card on a side.
      card.style.gridColumn=card.style.order==='1'?'2':'3';
      unit={card,name,hp,fill,buffs};units.set(bar,unit);
    }
    const title=clean(strong.firstChild?.textContent||'');
    let label=translate(title);
    if(strong.querySelector('img[alt=mega]')&&!title.includes('Mega')) {
      label='超级'+label;
      if(title==='Charizard'){
        const forms=new Set([...battle.querySelectorAll('img[src*="charizard-mega"]')]
          .filter(img=>img.style.opacity!=='0')
          .map(img=>img.src.match(/charizard-mega([xy])\./)?.[1]).filter(Boolean));
        if(forms.size===1)label+=[...forms][0].toUpperCase();
      }
    }
    if(unit.name.textContent!==label)unit.name.textContent=label;
    unit.name.classList.toggle('long',label.length>5);
    const hp=clean(bar.querySelector('.hptext')?.textContent||'');
    if(unit.hp.textContent!==hp)unit.hp.textContent=hp;
    const value=Number.parseFloat(hp);
    unit.fill.style.width=Number.isFinite(value)?Math.max(0,Math.min(100,value))+'%':'0%';
    unit.fill.className=value<=20?'red':value<=50?'low':'';
    const type=strong.querySelector('img[alt^="Tera-"]')?.alt.slice(5);
    const changes=[...bar.querySelectorAll('.status span')];
    const signature=[type,...changes.map(e=>e.className+e.textContent)].join('|');
    if(unit.status!==signature){
      unit.status=signature;
      const badges=changes.map(e=>el('span',e.className,status(e.textContent)));
      if(type&&teraTypes[type])badges.unshift(el('span','tera','太晶·'+teraTypes[type]));
      unit.buffs.replaceChildren(...badges);
    }
  }
  // Only relabel the transient visual effect. Do not touch the battle log.
  const translated = new WeakSet();
  function effects(){
    // The HUD already exposes each combatant, its HP and active conditions.
    for(const sprite of battle.querySelectorAll('img:not([alt])'))sprite.alt='';
    for(const e of battle.querySelectorAll('.result strong')){
      if(translated.has(e))continue;
      translated.add(e);
      if(e.childElementCount || !/[a-z]/i.test(e.textContent))continue;
      const label=status(e.textContent);
      if(label!==e.textContent)e.textContent=label;
    }
  }
  let lastMessage='';
  function update(){
    const bars=[...battle.querySelectorAll('.statbar')].filter(e=>e.style.display!=='none'&&e.style.opacity!=='0');
    for(const [bar,unit] of units)if(!bars.includes(bar)){unit.card.remove();units.delete(bar)}
    bars.forEach(health);
    const n=viewer.dataset.turn;
    const labels=[];
    viewer.style.setProperty('--position',(100*Number(n||0)/Number(viewer.dataset.total))+'%');
    const weather=battle.querySelector('.weather+.weather em');
    if(weather)for (const node of weather.childNodes){
      if(node.nodeType!==3||!clean(node.textContent))continue;
      const raw=clean(node.textContent);
      const effect=translate(raw.replace(/^Foe's /,''));
      const badge=el('span','',(raw.startsWith("Foe's ")?'对手·':'')+effect);
      const duration=node.nextSibling;
      if(duration?.tagName==='SMALL'){
        const remaining=clean(duration.textContent).replace(/turns?/,'回合').replace(' or ',' 或 ');
        badge.title=badge.textContent+' '+remaining;
        badge.setAttribute('aria-label',badge.title);
      }
      labels.push(badge);
    }
    const description=labels.map(b=>b.title||b.textContent).join('，');
    if(field.dataset.state!==description){
      field.dataset.state=description;
      field.replaceChildren(...labels);
    }
    const messages=battle.querySelector('.messagebar');
    const visible=messages&&messages.style.display!=='none'&&messages.style.opacity!=='0';
    const message=visible ? messages.textContent : '';
    if(message===lastMessage)return;
    lastMessage=message;
    action.replaceChildren();
    if(!message)return;
    for(const line of [...messages.querySelectorAll('p')].reverse()){
      const text=clean(line.textContent).replace(/^\[[^\]]+\]\s*/,'').replace(/^\(/,'');
      const item=text.match(/^(?:The opposing )?(.+?) used its (.+?)(?: to activate its .+?)?!/);
      if(item){
        if(translate(item[2])!==item[2])action.append(translate(item[1])+' · ',el('b','',translate(item[2])));
        break;
      }
      const match=text.match(/^(?:The opposing )?(.+?) used (.+?)!/);
      if(match){
        action.append(translate(match[1])+' · ',el('b','',translate(match[2])));
        break;
      }
      const swap=text.match(/^(?:Go! |Opponent sent out )(.+?)!/);
      if(swap){action.append('换上 ',el('b','',translate(swap[1])));break}
    }
  }
  let scheduled=false;
  function schedule(){
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(()=>{scheduled=false;update()});
  }
  // Battle animations fade labels via inline styles, without changing their text.
  const observer=new MutationObserver(records=>{
    // Relabel short-lived effects in the mutation microtask, before paint.
    if(records.some(r=>r.type==='childList'&&r.addedNodes.length))effects();
    if(records.some(r=>r.type!=='attributes'||r.target.matches('.statbar,.messagebar,#viewer')))schedule();
  });
  observer.observe(battle,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['style']});
  observer.observe(viewer,{attributes:true,attributeFilter:['data-turn']});
  const toolbar=viewer.querySelector('.toolbar');
  const speed=toolbar.querySelector('#rate');
  function syncSpeed(){
    speed.setAttribute('aria-label','播放速度 '+speed.textContent);
  }
  syncSpeed();
  speed.addEventListener('click',syncSpeed);
  toolbar.insertBefore(toolbar.querySelector('.jump'),toolbar.querySelector('#next'));
  // Escape in an embedded document does not propagate to the parent dialog.
  doc.addEventListener('keydown',event=>{
    if(event.defaultPrevented || event.key!=='Escape' || document.fullscreenElement)return;
    const dialog=frame.closest('dialog[open]');
    if(dialog){
      event.preventDefault();
      dialog.close();
    }
  });
  function fit(){
    const full = document.fullscreenElement===frame;
    viewer.classList.toggle('full',full);
    const windowHeight=innerHeight;
    const isHighlight=!!frame.closest('dialog');
    const enoughSpace=!isHighlight || (innerWidth<=420 && innerHeight>=720) || innerHeight>=810;
    const expanded=!!hasRails && frame.clientWidth>0 && frame.clientWidth<=520 &&
      (full?frame.clientHeight:windowHeight)>=650 &&
      (full?frame.clientHeight:windowHeight)>frame.clientWidth &&
      (full || (innerHeight>=innerWidth && enoughSpace));
    const extra=expanded?156:0;
    if(wrap.classList.contains('stacked')!==expanded){
      wrap.classList.toggle('stacked',expanded);
      (expanded?wrap:scene).append(hud);
    }
    const outer=frame.parentElement;
    if(outer && !full){
      const value=expanded?'calc(56.25% + 210px)':'calc(56.25% + 54px)';
      if(outer.style.paddingTop!==value)outer.style.paddingTop=value;
    }
    if(full){
      const safeWidth = Math.min(frame.clientWidth, (frame.clientHeight - toolbar.offsetHeight - fullNote.offsetHeight - extra) * 16 / 9);
      doc.getElementById('stage').style.width = Math.max(1, safeWidth) + 'px';
    } else doc.getElementById('stage').style.width='';
  }
  // ResizeObserver fires during layout. Wait for the next frame before
  // changing the outer height, which also resizes this observer's target.
  let fitRequest=0;
  function scheduleFit(){
    if(!fitRequest)fitRequest=requestAnimationFrame(()=>{
      fitRequest=0;
      if(frame.isConnected)fit();
    });
  }
  const size = new ResizeObserver(scheduleFit);
  document.addEventListener('fullscreenchange',fit);
  mirrorNote();
  size.observe(frame);
  window.addEventListener('resize',scheduleFit);
  frame.contentWindow.addEventListener('pagehide',()=>{
    document.removeEventListener('fullscreenchange',fit);
    captions.disconnect();
    size.disconnect();
    window.removeEventListener('resize',scheduleFit);
    cancelAnimationFrame(fitRequest);
    observer.disconnect();
  },{once:true});
  viewer.querySelector('.jump').title='选择回合';
  const meter=el('span','turn-progress');
  meter.setAttribute('aria-hidden','true');
  toolbar.append(meter);
  if(frame.requestFullscreen && document.fullscreenEnabled){
    const wide=el('button');
    wide.id='wide';wide.type='button';wide.setAttribute('aria-label','切换全屏');
    wide.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9V3H9M15 3h6v6M21 15v6h-6M9 21H3v-6"/></svg>';
    wide.onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else frame.requestFullscreen().catch(()=>{})};
    viewer.querySelector('.toolbar').append(wide);
  }
  effects();
  update();
  if (skin) {
    skin.media='all';
    fit();
    return Promise.resolve(true);
  }
  doc.head.append(link);
  return styled;
}
if(frame){
  frame.addEventListener('load',()=>enhance(frame));
  enhance(frame);
}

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
  const controls = [...toolbar.querySelectorAll('button')];
  const original = replay.querySelector('[data-standalone]');
  const origin = new URL(original.href).origin;
  let current = Number(new URL(location.href).searchParams.get('turn')) || 0;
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
    if(e.source!==player.contentWindow||e.origin!==origin||panel.open||e.data?.type!=='alphapoke-replay-state')return;
    if(Number.isInteger(e.data.turn))show(e.data.turn);
  });
  function choose(hd) {
    if(panel.open===hd)return;
    const turn=current;
    const playing=hd?player.contentDocument?.getElementById('viewer')?.dataset.playing==='true':!film.paused;
    panel.open=hd;
    controls.forEach(c=>c.setAttribute('aria-pressed',String((c.dataset.view==='film')===hd)));
    if(hd){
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
  panel.querySelector('summary').hidden=true;
  toolbar.hidden=false;
  replay.classList.add('arena-ready');
  show(current);
}
if(frame)present(host,frame);
