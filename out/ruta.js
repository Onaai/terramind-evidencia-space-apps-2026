const $=id=>document.getElementById(id);
const storageKey='terramind-ruta-v3';
let stages,items,filter='all',entries=[];
function noStorage(){$('storage').textContent='El almacenamiento no está disponible. Descargá la lista antes de cerrar esta página.';}
function refresh(){
  const done=items.filter(t=>t.done).length;
  $('count').textContent=done+' de '+items.length+' tareas completas';
  $('progress').max=items.length;$('progress').value=done;
  for(const {label,item} of entries)label.hidden=filter!=='all'&&item.done!==(filter==='done');
  for(const section of $('tasks').children)section.hidden=!section.querySelector('label:not([hidden])');
  $('empty').hidden=entries.some(e=>!e.label.hidden);
}
function mount(){
  let saved={};
  try{
    const previous=JSON.parse(localStorage.getItem('terramind-ruta-v2')||localStorage.getItem('terramind-ruta-v1'))??{};
    saved=JSON.parse(localStorage.getItem(storageKey))??Object.fromEntries(items.filter(t=>!t.done&&previous[t.id]).map(t=>[t.id,true]));
  }catch{noStorage();}
  for(const stage of stages){
    const section=document.createElement('section'),h=document.createElement('h2');
    h.textContent=stage.id+' / '+stage.title;section.className='phase';section.append(h);
    for(const item of stage.items){
      if(typeof saved[item.id]==='boolean')item.done=saved[item.id];
      const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');
      input.type='checkbox';input.checked=item.done;
      const title=document.createElement('b'),how=document.createElement('span');
      title.textContent=item.title;how.textContent=item.accept;text.append(title,how);
      label.append(input,text);section.append(label);entries.push({label,item,input});
      input.onchange=()=>{
        item.done=input.checked;
        try{localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(items.map(t=>[t.id,t.done]))));}catch{noStorage();}
        refresh();
        if(label.hidden)(entries.find(e=>!e.label.hidden)?.input??document.querySelector('[data-filter="all"]')).focus();
      };
    }
    $('tasks').append(section);
  }
  const empty=document.createElement('p');empty.id='empty';empty.textContent='No hay tareas para este filtro.';$('tasks').after(empty);
  const buttons=document.querySelectorAll('[data-filter]');
  buttons.forEach(b=>b.onclick=()=>{
    filter=b.dataset.filter;buttons.forEach(el=>el.setAttribute('aria-pressed',String(el===b)));refresh();
  });
  $('save').disabled=false;
  $('save').onclick=()=>{
    const lines=['# TerraMind Global · Lista personal',''];
    for(const stage of stages){
      lines.push('## '+stage.id+' · '+stage.title,'');
      stage.items.forEach(t=>lines.push('- ['+(t.done?'x':' ')+'] **'+t.title+'**  ','  '+t.accept,''));
    }
    const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/markdown;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='TerraMind-tareas.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  };
  refresh();
}
fetch('/roadmap.json').then(r=>r.json()).then(data=>{
  stages=data;items=stages.flatMap(s=>s.items);mount();
}).catch(()=>{$('count').textContent='No pudimos cargar la lista. Podés abrirla en GitHub.';});
