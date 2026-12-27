'use strict';
// The maps in mobile.js are shared with backup, label filters and the catalog renderer.
function updateCatalogLabels(next,changedRules=null){
 if(!writeRecords(changedRules?{labels:next,rules:changedRules}:{labels:next}))return false;
 for(const k of Object.keys(labels))delete labels[k];
 Object.assign(labels,next);shelfCache=null;
 if(changedRules){
  // Keep references held by other tabs and nested history alive.
  changedRules.forEach((rule,i)=>Object.assign(rules[i],rule));
 }
 scheduleBackup();renderLibrary(true);return true;
}
function labelTargets(keys){
 const selected=playbackKeys(keys);
 const targets=new Map();
 for(const key of selected){
  const related=registrationGroups.get(recordingId(key))||[key];
  for(const k of related)if(k===key||visibleEntry(lookup(k)))targets.set(k,key)
 }
 return {selected,targets}
}
function batchLabels(keys,draft=null){
 const {selected,targets}=labelTargets(keys);
 const linked=targets.size>selected.length;
 const box=sheet(selected.length+'곡 · 별점과 태그','batchLabels',[...targets.keys()]);
 if(linked)box.append(node('p','','같은 파일의 표시된 등록에도 별점 변경과 태그 제거를 적용합니다. 새 태그는 선택한 등록에만 추가합니다. 가사와 편집본은 유지됩니다.'));
 const rate=node('select'),add=node('input'),remove=node('input');
 rate.setAttribute('aria-label','일괄 별점');rate.append(new Option('기존 별점 유지',-1),new Option('별점 지우기',0));
 for(let n=1;n<=5;n++)rate.append(new Option('★'.repeat(n)+'  '+n+'점',n));
 add.placeholder='추가할 태그 · 쉼표로 구분';remove.placeholder='제거할 태그 · 쉼표로 구분';
 box.append(node('h3','','별점'),rate,node('h3','','태그 추가'),add,node('h3','','태그 제거'),remove);
 const chips=node('div','chips');box.append(chips);
 pageActions(chips,tagChoices(selected.map(lookup).filter(Boolean)),name=>{
  const b=btn('#'+name,()=>{
   const values=splitTags(remove.value),idx=values.findIndex(t=>normalizeTerm(t)===normalizeTerm(name));
   if(idx<0)values.push(name);else values.splice(idx,1);remove.value=values.join(', ');remove.oninput();
  });b.dataset.tag=normalizeTerm(name);chips.append(b);
 });
 remove.oninput=()=>{
  const drop=new Set(splitTags(remove.value).map(normalizeTerm));
  for(const chip of chips.querySelectorAll('[data-tag]'))markPick(chip,drop.has(chip.dataset.tag));
 };
 if(draft){
  rate.value=draft.rate;add.value=draft.add;remove.value=draft.remove;remove.oninput()
 }
 // A refresh may split or merge files without removing a single id.
 // Validate both the affected registration and which selected song owns it.
 function stable(){
  const live=labelTargets(keys).targets;
  if(live.size===targets.size&&[...targets].every(([k,owner])=>live.get(k)===owner))return true;
  if(keys.every(k=>lookup(k)))batchLabels(keys,{rate:rate.value,add:add.value,remove:remove.value});
  else closeSheet();
  toast('보관함이 바뀌었습니다. 변경할 곡을 다시 확인해 주세요.');return false
 }
 group(box).append(btn('취소',closeSheet),btn('변경 확인',()=>{
  if(!stable())return;
  const plus=splitTags(add.value),drop=new Set(splitTags(remove.value).map(normalizeTerm));
  if(plus.some(s=>drop.has(normalizeTerm(s))))return toast('같은 태그를 추가하고 제거할 수 없습니다.');
  const next={},modified=new Set(),changed=new Set();let edits=0;
  for(const [k,chosen] of targets){
   const prev=labels[k]||{rating:0,tags:[]};
   const tags=splitTags([...prev.tags,...(k===chosen?plus:[])].join(',')).filter(s=>!drop.has(normalizeTerm(s)));
   const rating=+rate.value<0?prev.rating:+rate.value;
   if(!validLabel({tags,rating}))return toast('곡당 24개, 태그당 30자를 넘는 항목이 있습니다.');
   if(prev.rating===rating&&tags.join()===prev.tags.join())continue;
   if(tags.length||rating)next[k]={rating,tags};else delete next[k];
   modified.add(k);changed.add(chosen);edits++;
  }
  const count=changed.size;
  if(!count)return toast('변경되는 곡이 없습니다.');
  confirmSheet(count+(linked?'곡의 등록 '+edits+'개':'곡')+'에 다음 변경을 적용할까요?\n'+[+rate.value<0?'':+rate.value?rate.value+'점':'별점 삭제',plus.length?'추가  '+plus.join(', '):'',drop.size?'제거  '+remove.value:''].filter(Boolean).join('\n'),()=>{
   if(!stable())return;
   const merged={...labels};
   for(const k of modified){
    if(next[k])merged[k]=next[k];else delete merged[k]
   }
   if(updateCatalogLabels(merged))toast(count+'곡을 수정했습니다.');
  });
 },'check','accent'));
}
function manageTags(){
 const box=sheet('태그 관리','tags'),names=splitTags([...tagChoices(tracks),...rules.flatMap(r=>r.tags)].join(',')).sort(collator.compare);
 box.append(node('p','',names.length?'이름을 변경할 태그를 선택하세요. 기존 태그 이름을 입력하면 하나로 합칩니다. 스마트 목록의 태그 조건도 바뀝니다.':'곡 옆 더 보기에서 태그를 먼저 추가하세요.'));
 pageActions(box,names,t=>action(box,'#'+t,'pen',()=>renameTag(t,names)));
}
// Only rewrite explicit tag references. Leave free-text queries untouched.
function retargetTag(old,name,retag){
 const seen=new Set();
 function visit(page){
  if(!page||seen.has(page))return;
  seen.add(page);
  if(page.discovery==='tag'&&normalizeTerm(page.term)===old){
   page.term=name;page.name='#'+name
  }
  if(page.advanced?.tag)page.advanced.tag=retag(splitTags(page.advanced.tag)).join(', ');
  visit(page.inside);visit(page.parent);visit(page.category);visit(page.listParent);
  if(page.feed==='all'&&page.parent?.inside?.discovery==='tag')page.name=page.parent.inside.name
 }
 visit(snapshotShelf());for(const s of librarySlots.values())visit(s);
 renderLibrary(true);savePlace()
}
function renameTag(from,names){
 const old=normalizeTerm(from),box=sheet('#'+from+' 변경','renameTag'),field=node('input');
 field.value=from;field.maxLength=30;field.setAttribute('aria-label','새 태그 이름');box.append(field);
 group(box).append(btn('목록',manageTags),btn('변경 확인',()=>{
  const input=splitTags(field.value);
  if(input.length!==1||input[0].length>30)return toast('새 태그 하나를 입력하세요.');
  const existing=names.find(x=>normalizeTerm(x)===normalizeTerm(input[0])&&normalizeTerm(x)!==old);
  const name=existing||input[0],retag=tags=>splitTags(tags.map(x=>normalizeTerm(x)===old?name:x).join(','));
  if(from===name)return toast('이름을 변경해 주세요.');
  const next={...labels};let count=0,affected=0;
  for(const [k,v] of Object.entries(labels))if(v.tags.some(t=>normalizeTerm(t)===old)){
   next[k]={...v,tags:retag(v.tags)};count++;
  }
  const revised=rules.map(r=>{
   if(!r.tags.some(t=>normalizeTerm(t)===old))return r;
   affected++;return {...r,tags:retag(r.tags)};
  });
  confirmSheet(count+'곡과 스마트 목록 '+affected+'개의 #'+from+' 태그를 #'+name+(existing?' 태그로 병합할까요?':' 태그로 변경할까요?'),()=>{
   if(updateCatalogLabels(next,revised)){retargetTag(old,name,retag);manageTags()}
  });
 },'check','accent'));
 box.append(node('h3','','기존 태그로 병합'));
 const chips=node('div','chips');box.append(chips);
 pageActions(chips,names.filter(t=>normalizeTerm(t)!==old),t=>chips.append(btn('#'+t,()=>{field.value=t})));
}
function freezeRule(rule,items){
 const box=sheet('일반 목록으로 저장'),name=node('input'),keys=[...new Set(items.map(t=>t.id))];
 name.value=(rule.name+' 복사본').slice(0,55);name.maxLength=55;
 box.append(name,node('p','',keys.length+'곡을 현재 순서로 복사합니다. 원래 스마트 목록은 유지되고 복사본은 자동으로 갱신되지 않습니다.'));
 action(box,'일반 목록 저장','save',()=>saveList(null,name.value,keys));
}
function positionMatches(keys,term){
 const q=normalizeTerm(term),out=[];
 keys.forEach((k,i)=>{
  const t=lookup(k);if(!q||t&&(trackMatches(t,q)||normalizeTerm(t.file||'').includes(q)))out.push({k,i});
 });
 return out;
}
function queueSheet(query='',offset=null){
 const box=sheet('재생 대기열 · '+queue.length+'곡','queue'),search=node('input'),rows=node('div','manyRows'),hint=node('small','resultCount');
 search.id='queueSearch';search.value=query;search.type='search';search.placeholder='대기열에서 검색';search.setAttribute('aria-label',search.placeholder);
 const status=node('div','orderStatus'),remaining=node('strong'),select=btn('여러 곡 선택',toggle,'check');
 remaining.id='manageTime';select.id='chooseQueue';status.append(remaining,select);box.append(status);paintQueueTime();
 const actions=group(box),normal=node('div');
 actions.append(btn('현재 곡 찾기',()=>{search.value='';draw(true)},'locate'));
 if(queueHistory.length)actions.append(btn('대기열 변경 취소',undoQueue,'undo'));
 if(queue.length)action(normal,'대기열을 새 목록으로 저장','save',()=>createList(null,queue.slice()));
 const selected=new Set(),panel=node('div','orderBatch'),line=group(panel),moves=group(panel);
 let choosing=false,entries=[],matches=[];
 const markAll=btn('',()=>{
  const remove=matches.every(k=>selected.has(k));
  for(const k of matches)if(remove)selected.delete(k);else selected.add(k);
  draw(false,rows.scrollTop)
 });
 markAll.id='matchAll';
 line.append(markAll,btn('모두 해제',()=>{selected.clear();draw(false,rows.scrollTop)}));
 for(const [how,label] of [['next','다음'],['up','위로'],['down','아래로'],['end','끝으로'],['remove','빼기']]){
  const b=btn(label,()=>{
   const next=moveGroup(queue,selected,id,how);
   if(commitOrder(next)){
    queueSheet(search.value,how==='end'?Math.max(0,entries.length-3)*56:rows.scrollTop);
    toast(how==='remove'?'대기열에서만 뺐습니다.':'순서를 바꿨습니다.')
   }else toast('이미 해당 위치에 있습니다.')
  });
  b.dataset.move=how;b.setAttribute('aria-label',how==='next'?'선택한 곡을 현재 곡 다음으로':how==='remove'?'선택한 곡을 대기열에서 빼기':'선택한 곡을 '+label);moves.append(b)
 }
 panel.hidden=true;box.append(normal,search,panel,hint,rows);
 function toggle(){
  choosing=!choosing;selected.clear();
  actions.hidden=normal.hidden=choosing;panel.hidden=!choosing;
  select.textContent=choosing?'선택 취소':'여러 곡 선택';select.setAttribute('aria-pressed',choosing);
  draw(false,rows.scrollTop)
 }
 function counts(){
  if(!choosing){hint.textContent=entries.length+'곡'+(search.value?'  ·  검색을 지우면 한 곡씩 순서를 바꿀 수 있습니다.':'');return}
  hint.textContent=selected.size+'곡 선택 · 현재 곡 제외 · 검색 밖 선택도 유지';
  markAll.textContent=matches.length&&matches.every(k=>selected.has(k))?'결과 해제':'결과 전체 선택';
  markAll.disabled=!matches.length;line.lastChild.disabled=!selected.size;
  for(const b of moves.children)b.disabled=!selected.size
 }
 function draw(locate=false,top=0){
  entries=positionMatches(queue,search.value);
  matches=entries.filter(o=>o.k!==id).map(o=>o.k);
  counts();
  windowRows(rows,entries,({k,i})=>{
   const t=lookup(k);if(!t)return;
   const r=node('div','row'+(k===id?' current':''));r.dataset.key=k;
   if(choosing){
    const b=btn('',()=>{
     if(selected.has(k))selected.delete(k);else selected.add(k);
     mark();counts()
    },null,'track');
    function mark(){
     b.setAttribute('aria-pressed',selected.has(k));r.classList.toggle('picked',selected.has(k));
     b.replaceChildren(svg(k===id?'note':selected.has(k)?'check':'add'),desc((i+1)+'. '+t.title,k===id?'현재 재생곡':t.artist))
    }
    b.disabled=k===id;mark();r.append(b);return r
   }
   const b=btn('',()=>{closeSheet();if(t.missing)reconnect(t);else send('open',{id:k})},null,'track');
   b.append(desc((i+1)+'. '+t.title,t.artist));r.append(b);
   if(!search.value)for(const step of [-1,1]){
    const move=iconBtn(step===1?'down':'up',step===1?'아래로':'위로',()=>{
     const at=queue.indexOf(k);
     if(!r.isConnected||at<0||at+step<0||at+step>=queue.length)return;
     const next=queue.slice();next.splice(at,1);next.splice(at+step,0,k);commitOrder(next);refresh();
    });move.disabled=i+step<0||i+step>=queue.length;r.append(move);
   }
   if(k!==id)r.append(iconBtn('close','대기열에서 빼기',()=>{commitOrder(queue.filter(x=>x!==k));refresh()}));
   return r;
  },locate?Math.max(0,queue.indexOf(id)-2)*56:top);
  if(locate)rows.querySelector('.current')?.scrollIntoView({block:'nearest'});
 }
 function refresh(){queueSheet(search.value,rows.scrollTop)}
 search.refreshQueue=()=>{
  const live=new Set(queue);
  for(const k of selected)if(!live.has(k)||k===id)selected.delete(k);
  $('sheetTitle').textContent='재생 대기열 · '+queue.length+'곡';
  draw(false,rows.scrollTop);
 };
 search.oninput=()=>draw();draw(offset===null,offset||0);
}
function adjustNumber(box,low,high,initial,step,label,format,presets,save){
 const field=node('input'),readout=node('output','numberValue');field.type='range';field.min=low;field.max=high;field.step=1;
 field.setAttribute('aria-label',label);
 const change=n=>{field.value=clamp(n,low,high);readout.textContent=format(+field.value)};
 field.oninput=()=>change(+field.value);change(initial);box.append(readout,field);
 const bar=group(box);for(const n of [-step,-1,1,step])bar.append(btn((n>0?'+':'−')+Math.abs(n),()=>change(+field.value+n)));
 const chips=node('div','chips');box.append(chips);
 for(const n of presets)chips.append(btn(format(n),()=>change(n)));
 group(box).append(btn('취소',closeSheet),btn('적용',()=>save(+field.value),'check','accent'));
}
function volumePanel(t){
 const box=sheet('곡별 음량 보정','trim');
 box.append(node('h3','',titleOf(t)),node('p','','이 곡에만 적용합니다. 양수 보정은 기기 지원이 필요하며, 큰 소리에서는 왜곡될 수 있습니다.'));
 adjustNumber(box,-18,6,trims[t.id]||0,3,'음량 보정',n=>(n>0?'+':'')+n+' dB',[-12,-6,-3,0,3,6],n=>{
  if(setEntry(trims,'trims',t.id,n||null)){send('trims',{values:trims});closeSheet()}
 });
}
function speedPanel(){
 const box=sheet('재생 속도','speed');
 box.append(node('p','','1칸은 0.01×입니다. 크로스페이드는 1×에서 동작합니다.'+(round?' 연습 중에는 다음 회차부터 프리셋 속도로 돌아옵니다.':'')));
 adjustNumber(box,50,200,Math.round(speed*100),5,'재생 속도',n=>(n/100).toFixed(2)+'×',[50,75,90,100,110,125,150,200],n=>{
  send('speed',{value:n/100});closeSheet();
 });
}

// Change only visible text in timed rows. Keep original cue boundaries, spacing and tags.
function replaceText(parsed,find,replacement,scope='both',single=false,reading=false){
 if(!find)throw Error('찾을 문구를 입력하세요.');
 if(/[<>\[\]\r\n|]/.test(replacement))throw Error('시간·서식 태그와 번역 구분자는 원문에서 편집하세요.');
 const needle=find.normalize('NFC');
 let count=0,total=parsed.raw.length;
 const replace=(body,vtt=false)=>{
  let layer=0;
  // Protect actual enhanced LRC timestamps, not visible text in angle brackets.
  const tags=parsed.sub?(vtt?vttMarkup:srtMarkup).source:wordPattern.source.replace('(','(?:');
  const parts=new RegExp('('+tags+'|\\|\\||\\{\\\\[^\\n}]*\\}|\\n)','gi');
  const pieces=body.split(parts),separator=s=>s==='||'||parsed.sub&&s==='\n';
  const breaks=pieces.reduce((n,s,i)=>n+(i%2&&separator(s)?1:0),0);
  const translation=breaks>1?2:reading?Infinity:1;
  return pieces.map((part,i)=>{
   if(i%2){if(separator(part))layer++;return part}
   if(scope==='main'&&layer>0||scope==='translation'&&layer<translation||single&&count)return part;
   const raw=parsed.sub?decodeCue(part):showTimes(part);
   const normalized=raw.normalize('NFC');
   if(!normalized.includes(needle))return part;
   // Match in NFC but splice the original string, retaining untouched NFD.
   let offsets;
   if(normalized!==raw){
    offsets=new Map([[0,0]]);
    let pos=0,n=0;
    for(const cluster of lyricUnits(raw)){
     pos+=cluster.length;n+=cluster.normalize('NFC').length;offsets.set(n,pos);
    }
   }
   let start=0,at,from=0,output='';
   while((at=normalized.indexOf(needle,from))!==-1){
    from=at+needle.length;
    const left=offsets?offsets.get(at):at,right=offsets?offsets.get(from):from;
    if(left==null||right==null)continue;
    total+=replacement.length-(right-left);
    if(total>3000000)throw Error('변경 결과가 너무 큽니다.');
    output+=raw.slice(start,left)+replacement;start=right;count++;
    if(single)break;
   }
   if(!start)return part;
   const result=output+raw.slice(start);
   return parsed.sub?encodeSubtitle(result,vtt):protectTimes(result);
  }).join('');
 };
 const chunks=parsed.sub?parsed.raw.split(/(\n[ \t]*\n+)/): (parsed.editable??parsed.raw).split('\n');
 for(const src of new Set(parsed.rows.map(r=>r.src))){
  const raw=chunks[src];
  if(parsed.sub){
   const lines=raw.split('\n'),head=lines.findIndex(l=>l.includes('-->'))+1;
   const before=count,body=lines.slice(head).join('\n');
   const suffix=body.match(/\n*$/)[0];
   const text=replace(body.slice(0,body.length-suffix.length),parsed.vtt);
   if(before===count)continue;
   const updated=subtitleLines(text.split('\n'),parsed.vtt);
   if(!updated)throw Error('자막의 모든 문구를 지울 수 없습니다. 바꿀 문구를 확인하세요.');
   chunks[src]=lines.slice(0,head).join('\n')+'\n'+updated+suffix;
  }else{
   // Consume only real source timestamps. Bracketed labels are lyrics.
   let pos=0;
   for(;;){
    const tag=raw.slice(pos).match(/^\s*\[([^\]]+)\]\s*/);
    if(!tag||!Number.isFinite(parseTime(tag[1])))break;
    pos+=tag[0].length;
   }
   pos+=raw.slice(pos).match(duetTag)?.[0].length||0;
   chunks[src]=raw.slice(0,pos)+replace(raw.slice(pos));
  }
 }
 const raw=chunks.join(parsed.sub?'':'\n'),after=parseLyrics(raw);
 if(parsed.rows.length!==after.rows.length||after.rows.some((r,i)=>r.start!==parsed.rows[i].start||r.end!==parsed.rows[i].end))
  throw Error('가사 시각이 변경될 수 있어 중단했습니다.');
 return {raw,count};
}
function changedLines(before,after){
 const a=before.split('\n'),b=after.split('\n'),changes=[];
 let i=0,j=0;
 while(i<a.length||j<b.length){
  if(i<a.length&&a[i]===b[j]){i++;j++;continue}
  // Resynchronize nearby unchanged lines without allocating a quadratic diff matrix.
  let del=0,add=0;
  for(let d=1;d<=16&&!del&&!add;d++){
   if(i+d<a.length&&a[i+d]===b[j])del=d;
   else if(j+d<b.length&&b[j+d]===a[i])add=d;
   else if(i+d<a.length&&a[i+d]===b[j+d])break;
  }
  if(!del&&!add){del=Number(i<a.length);add=Number(j<b.length)}
  for(let n=0;n<Math.max(del,add);n++)changes.push({a:n<del?a[i+n]:null,b:n<add?b[j+n]:null,from:i+n+1,to:j+n+1});
  i+=del;j+=add;
 }
 return changes;
}
function comparison(before,after,back,accept=null){
 const box=sheet('편집 전후 비교','compare'),diff=changedLines(before.raw,after.raw);
 box.append(node('p','',diff.length+'개 변경  ·  전체 보정 '+signed(before.delta)+' → '+signed(after.delta)));
 const g=group(box);g.append(btn('돌아가기',back));
 if(accept)g.append(btn('변경 적용',accept,'check','accent'));
 if(!diff.length)box.append(node('p','',before.delta===after.delta?'변경된 내용이 없습니다.':'가사 원문은 같고 전체 보정값이 바뀌었습니다.'));
 pageActions(box,diff,item=>{
  const row=node('div','diffBlock');
  if(item.a!==null)row.append(node('div','oldLine','− '+item.from+'  '+item.a));
  if(item.b!==null)row.append(node('div','newLine','+ '+item.to+'  '+item.b));
  box.append(row);
 });
}
function compareRecent(){
 if(!undo.length)return revisions();
 comparison(undo[undo.length-1],{raw:doc.raw,delta},openEditor);
}
function replacePanel(options={}){
 const box=sheet('가사 찾기 · 바꾸기','replace'),find=node('input'),value=node('input'),scope=node('select');
 find.placeholder='찾을 문구';value.placeholder='바꿀 문구 · 비우면 삭제';
 find.maxLength=value.maxLength=300;find.value=options.find||'';value.value=options.value||'';
 scope.append(new Option('원문과 번역','both'),new Option('원문만','main'),new Option('번역만','translation'));scope.value=options.scope||'both';
 box.append(find,value,scope,node('p','','대소문자를 구분합니다. 시간과 단어 태그는 유지하며 태그를 가로지르는 문구는 바꾸지 않습니다.'));
 const preview=single=>{
  try{
   const args={find:find.value,value:value.value,scope:scope.value};
   const result=replaceText(doc,args.find,args.value,args.scope,single,twoLineReading());
   if(!result.count||result.raw===doc.raw)return toast('변경할 문구가 없습니다.');
   const before={raw:doc.raw,delta},after={raw:result.raw,delta};
   comparison(before,after,()=>replacePanel(args),()=>{
    if(doc.raw!==before.raw||delta!==before.delta)return toast('가사가 바뀌었습니다. 다시 검색하세요.');
    if(setEdit(after.raw,after.delta,{expected:doc.rows.length})){openEditor();toast(result.count+'곳을 바꿨습니다.')}
   });
  }catch(e){toast(e.message)}
 };
 group(box).append(btn('첫 항목 미리보기',()=>preview(true)),btn('전체 미리보기',()=>preview(false),null,'accent'));
}
