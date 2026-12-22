const names34=t=>[...new Set([...(t.performers?.length?t.performers:[t.artist]),t.albumArtist].filter(Boolean))];
function artist34(name){showPage('artists',{name,key:name})}
function detail34(data){
 const box=$('detail34');box.replaceChildren();box.hidden=!data.length;if(!data.length)return;
 const t=data.find(v=>v.cover)||data[0],artist=page==='artists',name=subPage.name;
 const hero=make('div','hero34',''),artwork=make('span','cover',''),info=make('div','meta34','');
 art(artwork,t);hero.style.setProperty('--color34',palette(t));
 const ordered=data.slice().sort((a,b)=>stats(b).plays-stats(a).plays||stats(b).ms-stats(a).ms||Number(likes.has(b.id))-Number(likes.has(a.id)));
 const albums=new Map(data.map(t=>[albumKey(t),t]));
 const collaborations=data.filter(v=>names34(v).length>1);
 const genres=[...new Set(data.flatMap(t=>(t.genre||'').split(';').map(x=>x.trim()).filter(Boolean)))];
 const discs=new Set(data.map(t=>t.disc||1));
 const summary=artist?[albums.size+'개 앨범','참여곡 '+collaborations.length+'곡']:[t.year?t.year+'년':'',discs.size+'개 디스크',genres.slice(0,2).join(' · ')];
 info.append(make('span','',artist?'아티스트':t.albumArtist||t.artist),make('h2','',name),make('div','',[...summary,data.length+'곡'].filter(Boolean).join('  ·  ')),make('div','',data.reduce((n,t)=>n+stats(t).plays,0)+'회 재생  ·  '+spanTime(data.reduce((n,t)=>n+stats(t).ms,0))+' 감상'));
 hero.append(artwork,info);box.append(hero);
 const links=make('div','links34','');
 const link=(s,fn)=>links.append(elementButton('',s,fn));
 if(artist){
  link('대표곡  ·  '+ordered[0].title,()=>playSet34(ordered));
  if(collaborations.length)link('참여곡 듣기',()=>playSet34(collaborations));
  for(const [key,a] of albums)link('앨범  ·  '+a.album,()=>showPage('albums',{name:a.album,key}));
 }else{
  for(const singer of new Set(data.flatMap(names34)))link(singer,()=>artist34(singer));
  if(discs.size>1)for(const disc of discs)link('디스크 '+disc+' 듣기',()=>playSet34(data.filter(t=>(t.disc||1)===disc)));
 }
 box.append(links);
}
let selecting34=false,anchor34='',chosen34=new Set();
function clearSelection34(){
 selecting34=false;anchor34='';chosen34.clear();$('batch34').hidden=true;
 $('select34').classList.remove('picked');
}
function markRow34(row){
 const picked=chosen34.has(row.dataset.song34);
 row.classList.toggle('chosen34',picked);
 const button=row.querySelector('.entryMain');
 if(selecting34)button.setAttribute('aria-pressed',String(picked));else button.removeAttribute('aria-pressed');
}
function selectOrPlay34(e,t,data,index){
 if(!selecting34&&!e.ctrlKey&&!e.shiftKey){anchor34=t.id;return playItem(t,data)}
 selecting34=true;
 const start=data.findIndex(t=>t.id===anchor34);
 if(e.shiftKey&&start>=0){
  if(!e.ctrlKey)chosen34.clear();
  for(let j=Math.min(index,start);j<=Math.max(index,start);j++)chosen34.add(data[j].id);
 }else{
  if(chosen34.has(t.id))chosen34.delete(t.id);else chosen34.add(t.id);anchor34=t.id;
 }
 selectionBar34(false);
}
function selectionBar34(grouped){
 const bar=$('batch34');$('select34').hidden=grouped;
 if(grouped)clearSelection34();
 if(!selecting34){bar.hidden=true;$('select34').classList.remove('picked');for(const row of all('#shelf [data-song34]'))markRow34(row);return}
 const visible=new Set(listing.map(t=>t.id));
 for(const id of chosen34)if(!visible.has(id))chosen34.delete(id);
 $('select34').classList.toggle('picked',selecting34);
 bar.hidden=!selecting34;
 for(const row of all('#shelf [data-song34]'))markRow34(row);
 if(!selecting34)return;
 const items=()=>listing.filter(t=>chosen34.has(t.id));
 bar.replaceChildren(make('b','',chosen34.size+'곡 선택'));
 function add(s,fn,needs=true){const b=elementButton('',s,fn);b.disabled=needs&&!chosen34.size;bar.append(b)}
 add('전체',()=>{chosen34=visible;selectionBar34(false)},false);
 add('재생',()=>playSet34(items()));
 add('대기열',()=>insertSongs(items(),true));
 const liked=chosen34.size&&[...chosen34].every(id=>likes.has(id));
 add(liked?'좋아요 해제':'좋아요',()=>{
  for(const id of chosen34)if(liked)likes.delete(id);else likes.add(id);
  storePref('likes',[...likes]);fill();hearts()
 });
 add('목록 · 더 보기',()=>options(items(),listing,!$('search').value&&typeof page==='number'?playlists[page]:null));
 add('완료',()=>{clearSelection34();selectionBar34(false)},false);
}
async function playSet34(items,at=0){
 if(!items.length)return false;
 if(live(items[0])){seek(at);start()}else if(!await choose(items[0],true,at))return false;
 changeQueue(items,items[0]);return true;
}
// Random input within artist buckets. Prefer unplayed artists and defer recently heard tracks.
function smartDeck34(items,first){
 const pool=new Map(),recent=Date.now()-86400000;
 const key=t=>(t?.performers?.[0]||t?.artist||'').trim().toLocaleLowerCase();
 for(const t of items){
  if(t.id===first?.id)continue;
  const k=key(t);if(!pool.has(k))pool.set(k,[[],[]]);
  pool.get(k)[stats(t).last>=recent?1:0].push(t);
 }
 const bins=[[],[]],result=first?[first]:[];
 function put(k){const b=pool.get(k);if(b[0].length||b[1].length)bins[b[0].length?0:1].push(k)}
 for(const k of pool.keys())put(k);
 let prev=key(first);
 while(bins[0].length||bins[1].length){
  let bin=bins.find(b=>b.length>1||b.length&&b[0]!==prev)||bins.find(b=>b.length);
  const k=bin[0]===prev&&bin.length>1?bin[1]:bin[0];
  const idx=k===bin[0]?0:1;bin[idx]=bin.at(-1);bin.pop();
  const b=pool.get(k);result.push((b[0].length?b[0]:b[1]).pop());put(k);prev=k;
 }
 return result;
}
