async function test(){try{
 const $=k=>document.getElementById(k),tap=k=>$(k).click(),root=$('shelf'),q=s=>root.querySelector(s),list=s=>[...root.querySelectorAll(s)];
 const logCase=(k,v)=>log('CASE '+k+' '+JSON.stringify(v)),home=()=>{closeSheet();chooseView('library');musicGo('home')};
 const repo=Array.from({length:36},(_,i)=>({id:(i+10).toString(16).padStart(32,'0'),file:'t'+i+'.flac',album:'ALB'+i,title:'S'+i,artist:'A'+i,duration:121000,lyrics:false}));
 const stats={},post=window.Android.post,ops=[];let autoStats=true;
 for(const [i,t] of repo.entries()){stats['last.'+t.id]=1730000000000-i*10000;stats['count.'+t.id]=200-i}
 window.Android.post=raw=>{const msg=JSON.parse(raw);ops.push(msg);if(msg.op==='statistics'){if(autoStats)window.receive('statistics',stats);return}post(raw)};
 Object.assign(data,{id:repo[0].id,queue:repo.map(t=>t.id)});window.receive('catalog',{tracks:repo,state:{...data}});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',gestures:true,returnHere:true,sort:0});
 applyPrefs();home();await sleep(130);
 const rail=()=>q('.recentAlbums .musicRail'),feat=()=>q('.features .musicRail'),pos=()=>[feat()?.scrollLeft,rail()?.scrollLeft,root.scrollTop],scroll=async()=>{feat().scrollLeft=525;rail().scrollLeft=705;root.scrollTop=225;await sleep(170)};
const changed=repo.map(t=>({...t}));changed[1].album=changed[0].album;changed[1].artist=changed[1].credit=changed[0].artist;
 window.receive('catalog',{tracks:changed,state:{...data}});home();openDetail(changed[0],'album');savePlace();tap('dest-radio');changeLibraryView({hidden:[repo[0].id]});tap('dest-home');ok(inside.ref===changed[1].id&&displayed.length===1,'remaining song rebound');
 changeLibraryView({hidden:[]});home();openDetail(changed[0],'album');tap('dest-radio');window.receive('catalog',{tracks:changed.slice(1),state:{...data,id:changed[1].id}});tap('dest-home');ok(inside.ref===changed[1].id,'removed song rebound');
 home();autoStats=false;const card=q('.recentAlbums .musicTile'),ptr=type=>card.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,pointerId:9,button:0,isPrimary:true}));ptr('down');window.receive('statistics',{['last.'+repo[8].id]:1900000000000});ptr('cancel');await sleep(560);ok(!sheetType&&q('.recentAlbums .musicTile b').textContent==='ALB8','cancel applies pending order without menu');
log('done');}catch(e){log('FAIL '+e.stack)}}
})();

