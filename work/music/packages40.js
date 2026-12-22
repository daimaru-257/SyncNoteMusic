const actions40=new Map([
 ['search',['고급 검색',()=>open35(0)]],['audit',['누락 검사',()=>open35(1)]],
 ['queue',['재생 대기열',openQueue]],['player',['재생 도구',()=>$('hub34').click()]],
 ['studio',['싱크 스튜디오',()=>open30(0)]],['now',['지금 재생 중',()=>switchTo('now')]],
 ['library',['보관함',()=>switchTo('library')]],['focus',['가사 크게 보기',()=>switchTo('focus')]]
]);
function parsePackage40(src){
 if(typeof src!=='string'||src.length>65536)throw Error('JSON · 64 KB');
 const p=JSON.parse(src);
 const bad=()=>{throw Error(tr40('지원하지 않는 확장 패키지입니다.'))};
 if(!p||p.api!==2||typeof p.name!=='string'||!p.name.trim()||p.name.length>50||typeof p.version!=='string'||!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(p.version)||!Array.isArray(p.items)||!p.items.length||p.items.length>12||Object.keys(p).some(k=>!['api','name','version','items'].includes(k)))bad();
 const names=new Set();
 const items=p.items.map(item=>{
  if(!item||typeof item.name!=='string'||!item.name.trim()||item.name.length>60||names.has(item.name.trim()))bad();
  names.add(item.name.trim());
  if(item.type==='action'){
   if(!actions40.has(item.action)||Object.keys(item).some(k=>!['name','type','action'].includes(k)))bad();
   return {name:item.name.trim(),type:'action',action:item.action};
  }
  if(Object.hasOwn(item,'api'))bad();
  const {api,...v}=validatePlugin31(JSON.stringify({api:1,...item}));return v;
 });
 return {api:2,name:p.name.trim(),version:p.version,items};
}
let packages40=[];
function savePackages40(next){
 localStorage.setItem('packages40',JSON.stringify(next));packages40=next;listPackages40();
}
function runItem40(item){
 if(item.type==='theme'){saveStyle31({...default31,bg:item.bg,accent:item.accent});status40('테마를 적용했습니다.');return}
 if(item.type==='collection'){
  const tracks=pluginTracks31(item);
  if(!tracks.length)return status40('일치하는 곡이 없습니다.');
  $('system40').close();results35(tracks,item.name);return;
 }
 $('system40').close();actions40.get(item.action)[1]();
}
function commands40(){
 return packages40.filter(p=>p.enabled).flatMap(p=>p.spec.items.map(v=>[p.spec.name+' · '+v.name,v.type==='action'?tr40(actions40.get(v.action)[0]):v.type,'grid',()=>runItem40(v)]));
}
function listPackages40(){
 const box=$('packages40');box.replaceChildren();
 for(const p of packages40){
  const card=make('div','pack40',''),buttons=make('div','row40','');
  const add=(s,fn)=>buttons.append(elementButton('',tr40(s),fn));
  card.append(make('b','',p.spec.name+'   v'+p.spec.version),buttons);
  add(p.enabled?'비활성화':'활성화',()=>savePackages40(packages40.map(v=>v===p?{...p,enabled:!p.enabled}:v)));
  add('정의',()=>{$('code40').value=JSON.stringify(p.spec,null,2)});
  add('삭제',()=>{if(confirm(tr40('패키지를 삭제할까요?')))savePackages40(packages40.filter(v=>v!==p))});
  if(p.enabled){
   const row=make('div','row40','');
   for(const v of p.spec.items)row.append(elementButton('',v.name,()=>runItem40(v)));
   card.append(row);
  }
  box.append(card);
 }
}
function installPackage40(){
 const spec=parsePackage40($('code40').value),i=packages40.findIndex(p=>p.spec.name===spec.name);
 if(i>=0&&!confirm(tr40('기존 패키지를 교체할까요?')))return;
 const next=packages40.slice();next[i<0?next.length:i]={spec,enabled:true};savePackages40(next);status40('설치했습니다. Ctrl+P에서 실행할 수 있습니다.');
}
function initPackages40(){
 const prefs=getPref('packages40',[]);
 if(Array.isArray(prefs))for(const p of prefs)try{packages40.push({spec:parsePackage40(JSON.stringify(p.spec)),enabled:p.enabled===true})}catch{}
 on('sample40',()=>{$('code40').value=JSON.stringify({api:2,name:'Night shift',version:'1.0.0',items:[
  {name:'Lavender',type:'theme',bg:'#171524',accent:'#c8b5ff'},{name:'FLAC',type:'collection',rules:[{field:'format',contains:'flac'}]},{name:'Lyrics',type:'action',action:'focus'}]},null,2)});
 on('legacy40',()=>{$('system40').close();openSuite31(5)});
 on('pick40',()=>$('json40').click());
 $('json40').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{if(f.size>65536)throw Error('JSON · 64 KB');const src=await f.text();parsePackage40(src);$('code40').value=src;status40('검사를 통과했습니다.')}catch(e){status40(e.message)}
 };
 on('install40',()=>{try{installPackage40()}catch(e){status40(e.message)}});
 on('exportPackage40',async()=>{try{
  const content=JSON.stringify(parsePackage40($('code40').value),null,2);
  if(await native28('package40',{content}))status40('저장했습니다.');
 }catch(e){status40(e.message)}});
}
