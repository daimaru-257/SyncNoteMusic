// Replay targeted historic assertions in the Android WebView.
module.exports=s=>{
 const lines=s.split('\n'),part=(a,b)=>lines.slice(a-1,b).join('\n')+'\n';
 const block=(before,after)=>{const a=s.indexOf(before),b=s.indexOf(after,a+1);if(a<0||b<0)throw Error(before);return s.slice(a,b)};
 const bookmark=s.split('async function regression369(check){')[1];
 return [
 'async function test(){try{',
 "const press=k=>$(k).click(),check=ok,shelf=$('shelf');Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',returnHere:false});window.receive('catalog',{tracks,state:{...data}});applyPrefs();closeSheet();chooseView('library');musicGo('home');",
 part(888,894),part(911,913),
 part(262,263).replace('assert(','ok('),
 "const reapplied=parseLyrics(applyTaps(parseLyrics(gap),['First','Second'],[2000,11000]));ok(reapplied.rows[0].until===4000&&reapplied.raw.includes('[00:13.00]')&&timingLines(reapplied).length===2,'two taps restore shifted gap and end');",
 "musicGo('search');$('query').value='';searchSuggestions();shelf.querySelectorAll('.browseTile')[1].click();press('dest-radio');press('dest-search');",
 part(2147,2148),
 "press('dest-library');if(inside?.hub!=='library')press('dest-library');[...shelf.querySelectorAll('.libraryRows button')].find(b=>b.textContent===mixNames.picks).click();press('dest-radio');press('dest-library');ok(inside?.curated==='picks'&&shelf.querySelectorAll('.mixCard').length===6,'restore picks after radio');",
 "Object.assign(prefs,{editorLayout:true});applyPrefs();switchLibrary(false);",
 '{',part(990,996),'}',
 '{',part(1895,1900),part(1915,1915).replace('mix();',''),part(1916,1947),'}',
 '{',bookmark.slice(bookmark.indexOf('const box='),bookmark.indexOf('changeLibraryView({hidden:[],aliases:[],orders:[]});')+50).split('changeLibraryView(')[0],
 block("closeSheet();chooseView('library');goTab(0);commitOrder([c.id,old.id,b.id]);marks[a.id]","}\nasync function regression370"),
 '}',"log('DONE')}catch(e){log('FAIL '+e.message+' '+e.stack)}}})();"
 ].join('\n')
}
