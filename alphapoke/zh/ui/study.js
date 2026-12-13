// The browser selects a verified row. It neither simulates a battle nor
// contacts a model. Keep the original HTML if the enhancement fails.
for (const study of document.querySelectorAll('[data-comparison]')) {
  const table = JSON.parse(study.dataset.comparison);
  const tools = study.querySelector('.swap-tools');
  const button = tools.querySelector('button');
  const field = tools.querySelector('input,select');
  const part = key=>study.querySelector('[data-'+key+']');
  const label = (key,value)=>{part(key).textContent=value;};
  const maximum = Math.max(...table.map(item=>item.hp));
  let delayed = false;
  const draw = () => {
    const layers = field.type==='checkbox' ? Number(field.checked) : Number(field.value);
    const v = table.find(row=>row.delayed===delayed && row.layers===layers);
    if(!v) return;
    const sash = v.full ? '气势披带可以触发' : '气势披带无法触发';
    const fieldName = ['没有毒菱','一层毒菱','两层毒菱'][layers];
    study.toggleAttribute('data-full',v.full);
    label('first',v.first);
    label('second',v.second);
    label('tick',v.cost ? '−'+v.cost+' 点' : '0 点');
    label('hp',v.hp);
    label('sash',sash);
    part('life').style.width = v.hp/maximum*100+'%';
    label('spoken',fieldName+'。先上'+v.first+'，再上'+v.second+'。古剑豹还剩'+v.hp+'点体力，'+sash+'。');
    label('why',v.note);
  };
  button.addEventListener('click',()=>{delayed=!delayed;draw();});
  field.addEventListener('change',draw);
  window.addEventListener('pageshow',draw);
  draw();
  study.querySelector('.swap-static').hidden=true;
  tools.hidden=false;
}