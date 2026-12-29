'use strict';
const facetKinds=['genre','folder','artist','linked','absent','recent'];
const uniqueArray=(a,test)=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(test);
const pinKeyPattern=/^[a-f0-9]{24}$/;
function validCustom(p){
 const v=p.layerView,facets=a=>uniqueArray(a,k=>facetKinds.includes(k));
 return (p.lyricAlign===undefined||['auto','left','center','right'].includes(p.lyricAlign))&&
 ['Flow','Preview','Dock','Undo','Groups','Glass'].every(name=>p['display'+name]===undefined||typeof p['display'+name]==='boolean')&&
 (p.lyricWeight===undefined||[500,700,800].includes(p.lyricWeight))&&
 (p.readColumn===undefined||typeof p.readColumn==='boolean')&&
 (p.density===undefined||['auto','large','compact'].includes(p.density))&&
 (p.facetOrder===undefined||facets(p.facetOrder)&&p.facetOrder.length===facetKinds.length)&&
 (p.hiddenFacets===undefined||facets(p.hiddenFacets))&&
 (p.pinSequence===undefined||uniqueArray(p.pinSequence,k=>{
  if(typeof k!=='string')return false;
  const [kind,ref,...tail]=k.split(':');
  return !tail.length&&(kind==='list'?pinKeyPattern.test(ref):['song','artist','album'].includes(kind)&&idFormat.test(ref));
 }))&&
 (v===undefined||v&&Number.isInteger(v.mask)&&v.mask>0&&v.mask<8&&[0,1,2].includes(v.lead)&&!!(v.mask&(1<<v.lead)))&&
 (p.readingIds===undefined||uniqueArray(p.readingIds,k=>typeof k==='string'&&idFormat.test(k)));
}
function layerPrefs(){
 return prefs.layerView||[{mask:7,lead:0},{mask:1,lead:0},{mask:4,lead:2}][prefs.translation||0]||{mask:7,lead:0}
}
function twoLineReading(){return (prefs.readingIds||[]).includes(id)}
function visibleLayers(row,reading=twoLineReading()){
 const parts=layersOf(row,reading),{mask,lead}=layerPrefs();
 const order=[lead,...[0,1,2].filter(n=>n!==lead)];
 const present=s=>s&&(doc.sub||plain(s).trim());
 const shown=order.filter(n=>(mask&(1<<n))&&present(parts[n]));
 if(!shown.length)shown.push(Math.max(0,parts.findIndex(present)));
 return shown.map(n=>({layer:n,value:parts[n]}))
}
function layerPanel(){
 const box=sheet('가사 표시','layerPanel');
 let saved={...prefs};
 const refresh=versePreview(box,()=>lyricStyles[id]);
 const controls=node('div','layerChoices');box.append(controls);columnSwitch(box);
 function save(){
  if(!store('prefs',prefs)){
   for(const k of ['readingIds','translation','layerView']){if(k in saved)prefs[k]=saved[k];else delete prefs[k]}
   draw();return false
  }
  saved={...prefs};renderLines();hold=0;paint(true);draw();syncPresets();return true
 }
 function draw(){
  refresh();const {mask,lead}=layerPrefs();
  controls.replaceChildren(node('h3','','표시할 줄'));
  const enabled=group(controls),primary=[];
  const available=availableLyricLayers();
  layerNames.forEach((name,i)=>{
   const bit=1<<i,on=!!(mask&bit);
   const b=btn(name,()=>{
    const next=mask^bit;
    if(!available.some((show,n)=>show&&(next&(1<<n))))return toast('표시할 수 있는 줄을 한 개 이상 선택해 주세요.');
    prefs.layerView={mask:next,lead:next&(1<<lead)?lead:[0,1,2].find(n=>next&(1<<n))};save()
   },on?'check':'add',on?'on':'');
   b.hidden=!available[i];b.setAttribute('aria-pressed',on);enabled.append(b);
   const main=btn(name,()=>{prefs.layerView={mask,lead:i};save()},null,lead===i?'on':'');
   main.hidden=!available[i];main.disabled=!on;
   const selected=available[lead]?lead:available.findIndex((show,n)=>show&&(mask&(1<<n)));
   main.classList.toggle('on',i===selected);main.setAttribute('aria-pressed',i===selected);primary.push(main)
  });
  controls.append(node('h3','','크게 표시할 줄'));group(controls).append(...primary);
  if(id&&doc.rows.some(r=>r.text.split('||').length===2)){
   controls.append(node('h3','','이 곡의 두 줄 가사에서 두 번째 줄은'));
   const options=group(controls);
   for(const reading of [true,false]){
    const chosen=reading===twoLineReading();
    const button=btn(reading?'발음':'번역',()=>{
     prefs.readingIds=(prefs.readingIds||[]).filter(k=>k!==id);
     if(reading)prefs.readingIds.push(id);
     save()
    },null,chosen?'on':'');
    button.setAttribute('aria-pressed',chosen);options.append(button)
   }
  }
  if(!available[1]&&!available[2])controls.append(node('p','','이 곡에는 보조 가사가 없습니다.'));
  controls.append(node('p','','원문 || 발음 || 번역 순서로 읽습니다. 선택한 줄이 없으면 원문을 표시합니다.'));
 }
 draw();
 const presets=['모두 보기','원문만 보기','번역 우선 보기'].map((label,i)=>action(box,label,'words',()=>{
  delete prefs.layerView;prefs.translation=i;if(save()&&!backFromSettings())closeSheet()
 }));
 function syncPresets(){
  presets[2].hidden=!doc.rows.some(r=>layersOf(r)[2]&&(!twoLineReading()||r.text.split('||').length>2))
 }
 syncPresets();
 if(!doc.rows.some(r=>r.text.includes('||')))action(box,'가사 편집','pen',openEditor);
}
function moveItem(array,from,to){
 const copy=array.slice();copy.splice(to,0,...copy.splice(from,1));return copy
}
// Only the grip captures touch. Scrolling elsewhere never changes the order.
function moveGrip(label,index,commit){
 const handle=iconBtn('grip',label+' 순서 끌기',()=>{});
 handle.className='moveGrip';
 handle.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  e.preventDefault();e.stopPropagation();
  const row=handle.parentElement,rows=[...row.parentElement.children],box=$('content');
  const y0=e.clientY,scroll=box.scrollTop,bounds=box.getBoundingClientRect();
  let to=index,frame,y=y0;
  handle.setPointerCapture(e.pointerId);
  row.classList.add('moving');
  function draw(){
   const dy=y-y0+box.scrollTop-scroll;
   to=Math.min(rows.length-1,Math.max(0,index+Math.round(dy/row.offsetHeight)));
   row.style.transform='translateY('+dy+'px)';
   rows.forEach((r,i)=>{if(i!==index)r.style.transform='translateY('+(i>index&&i<=to?-100:i<index&&i>=to?100:0)+'%)'});
   const step=y<bounds.top+32?-7:y>bounds.bottom-32?7:0;
   if(step){box.scrollTop+=step;frame=requestAnimationFrame(draw)}
  }
  handle.onpointermove=ev=>{if(ev.pointerId===e.pointerId){y=ev.clientY;cancelAnimationFrame(frame);draw()}};
  handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=ev=>{
   if(ev.pointerId!==e.pointerId)return;
   handle.onpointermove=handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=null;
   cancelAnimationFrame(frame);row.classList.remove('moving');rows.forEach(r=>r.style.transform='');
   if(ev.type==='pointerup'&&to!==index)commit(to);
  }
 };
 return handle
}
function orderEditor(box,getItems,commit){
 const holder=node('div','navEditor sortEditor');box.append(holder);
 function draw(){
  const items=getItems();holder.replaceChildren();
  items.forEach(({name,button},i)=>{
   function move(to){commit(i,to);draw();holder.children[to]?.scrollIntoView({block:'nearest'})}
   const row=node('div','row');
   row.append(button,moveGrip(name,i,move));
   for(const d of [-1,1]){
    const b=iconBtn(d<0?'up':'down',name+(d<0?' 앞으로':' 뒤로'),()=>move(i+d));
    b.disabled=i+d<0||i+d>=items.length;row.append(b)
   }
   holder.append(row)
  });
 }
 draw();return draw
}
const facetOrder=()=>prefs.facetOrder||facetKinds;
const visibleFacets=()=>facetOrder().filter(k=>!prefs.hiddenFacets?.includes(k));
function categoryEditor(){
 const box=sheet('보관함 분류 편집','categoryEditor');
 function refresh(){store('prefs',prefs);renderLibrary(true)}
 box.append(node('h3','','앨범과 탐색 카드 크기'));
 const sizes=group(box);
 for(const [key,name] of [['large','크게'],['auto','자동'],['compact','촘촘하게']]){
  const b=btn(name,()=>{
   prefs.density=key;applyPrefs();syncSize();
  });
  b.dataset.size=key;sizes.append(b)
 }
 function syncSize(){for(const b of sizes.children){
  const on=b.dataset.size===(prefs.density||'auto');b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)
 }}
 syncSize();
 box.append(node('h3','','탐색에 표시할 분류'),node('p','','체크하면 표시됩니다. 손잡이를 끌거나 화살표로 순서를 바꾸세요.'));
 const names=new Map(shelvesFor([]).map(([k,title])=>[k,title]));
 const draw=orderEditor(box,()=>facetOrder().map(k=>{
  const on=visibleFacets().includes(k),name=names.get(k);
  const button=btn(name,()=>{
   const hidden=prefs.hiddenFacets||[];
   prefs.hiddenFacets=on?hidden.concat(k):hidden.filter(v=>v!==k);
   refresh();draw()
  },on?'check':'add','navSwitch'+(on?' on':''));
  button.setAttribute('aria-pressed',on);return {name,button}
 }),(i,to)=>{prefs.facetOrder=moveItem(facetOrder(),i,to);refresh()});
 action(box,'분류와 카드 크기 초기화','undo',()=>{
  delete prefs.facetOrder;delete prefs.hiddenFacets;delete prefs.density;applyPrefs();refresh();syncSize();draw()
 })
}
function songPinButton(box,t){
 if(t)action(box,pinnedRef(t,'song')?'노래 고정 해제':'노래 고정','pin',()=>togglePin(t,'song')).classList.add('songPin')
}
function pinEditor(){
 const box=sheet('고정 항목 편집','pinEditor');
 if(!pinnedItems().length){box.append(node('p','','곡이나 앨범, 아티스트, 목록 메뉴에서 홈에 고정하세요.'));return}
 box.append(node('p','','손잡이를 끌거나 화살표로 순서를 바꾸세요. 홈과 사이드바에 함께 적용됩니다.'));
 orderEditor(box,()=>pinnedItems().map(item=>{
  const button=node('div','pinLabel');button.append(desc(item.name,item.type+(item.type==='노래'?' · '+item.t.artist:'')));
  return {name:item.name,button}
 }),(i,to)=>{
  const items=moveItem(pinnedItems(),i,to);
  const updated=new Map();
  for(const item of items)if(item.list&&!item.list.pinKey){
   item.key='list:'+Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
   updated.set(item.list,item.key.slice(5))
  }
  if(updated.size){
   const next=lists.map(l=>updated.has(l)?{...l,pinKey:updated.get(l)}:l);
   if(!store('lists',next))return;
   updated.forEach((key,list)=>list.pinKey=key)
  }
  const keys=items.map(item=>item.key),present=new Set(keys);
  const rest=(prefs.pinSequence||[]).filter(k=>!present.has(k)&&prefs.pins?.some(p=>p.kind+':'+p.ref===k));
  if(store('prefs',{...prefs,pinSequence:keys.concat(rest)})){
   prefs.pinSequence=keys.concat(rest);renderLibrary(true)
  }
 })
}

function availableLyricLayers(){
 const available=[true,false,false],reading=twoLineReading();
 for(const r of doc.rows){
  const [,a,b]=layersOf(r,reading);
  if(a)available[1]=true;
  if(b)available[2]=true;
  if(available[1]&&available[2])break;
 }
 return available;
}
function quickLyricLayers(){
 const box=sheet('가사 표시','quickLayers'),available=availableLyricLayers();
 const toggles=node('div','layerToggles');box.append(toggles);
 const choices=[];
 function sync(){
  const {mask}=layerPrefs();
  for(const [button,bit] of choices){
   const on=!!(mask&bit);
   button.setAttribute('aria-pressed',String(on));
   button.classList.toggle('on',on);
  }
 }
 for(const i of [1,2]){
  if(!available[i])continue;
  const bit=1<<i;
  const button=btn(layerNames[i],()=>{
   const {lead,mask}=layerPrefs();
   let next=mask^bit;
   if(!available.some((v,n)=>v&&(next&(1<<n))))next|=1;
   const shown=[lead,0,1,2].find(n=>available[n]&&(next&(1<<n)));
   prefs.layerView={mask:next,lead:shown};store('prefs',prefs);
   stopBrowsing();renderLines();paint(true);sync();
  },'check');
  choices.push([button,bit]);toggles.append(button);
 }
 if(!choices.length)toggles.append(node('small','','발음·번역이 없는 가사입니다.'));
 sync();
 action(box,'가사 표시 설정','settings',layerPanel);
 if(!doc.rows.length)action(box,'가사 연결','add',()=>pickLyrics(song));
}
