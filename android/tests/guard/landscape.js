async function test(){
 try{
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',returnHere:false});
 const rows=Array.from({length:24},(_,i)=>({id:(i+12).toString(16).padStart(32,'0'),file:'t'+i+'.flac',album:'Album '+i,title:'Song '+i,artist:'Singer '+i,duration:82000}));
 Object.assign(data,{id:rows[0].id,queue:rows.map(t=>t.id)});
 window.receive('catalog',{tracks:rows,state:{...data}});applyPrefs();closeSheet();chooseView('library');musicGo('home');
 await snap('landscape');await sleep(500);const shelf=$('shelf');
 shelf.scrollTop=shelf.scrollHeight;await sleep(350);
 const mini=$('mini').getBoundingClientRect();
 const labels=[...shelf.querySelectorAll('.musicTile .desc')].map(n=>n.getBoundingClientRect()).filter(r=>r.width&&r.left>=0&&r.left<innerWidth);
 const bottom=Math.max(...labels.map(r=>r.bottom));
 ok(innerWidth===780&&innerHeight===360&&mini.width&&bottom>0&&bottom<=mini.top+1&&shelf.scrollTop>0,'420-08 landscape '+innerWidth+'x'+innerHeight+' bottom '+bottom+' mini '+mini.top+' visible columns '+labels.length);
 log('done')
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
}})();
