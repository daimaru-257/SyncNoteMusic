'use strict';
// Run node tests/records430.js from the Android project root.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync((process.argv[2]||'app/src/main/assets')+'/mobile.js','utf8');
const js=source.match(/const dataKey=.*;/)[0]+'\n'+source.slice(source.indexOf('const durable='),source.indexOf('let round='))+'\nhydrateRecords();';
const edit='edit.d0',draft='draft.d0';
let rev=0,db={},rejected=false;
const Android={
 readRecords(){return JSON.stringify({values:db,revision:rev})},
 commitRecords(version,raw){
  if(rejected||version!==rev)return -1;
  for(const [k,v] of Object.entries(JSON.parse(raw)))if(v===null)delete db[k];else db[k]=v;
  return ++rev
 }
};
class Cache{
 getItem(k){return this[k]??null}
 setItem(k,v){this[k]=v}
 removeItem(k){delete this[k]}
}
function restart(initial){
 const env={window:{Android},Android,localStorage:Object.assign(new Cache(),initial),toast(){},scheduleBackup(){},$:()=>({})};
 vm.runInNewContext(js,env);return env
}
const old={prefs:'{}',[draft]:'"new"',[edit]:'{"raw":"old"}',recentQueries:'[]'};
let page=restart(old);
assert.equal(rev,1);assert.equal(db[draft],old[draft]);assert.ok(!('recentQueries' in db));
const other=restart(old);
const editAndConsume=()=>page.writeRecords({[edit]:{raw:'new'}},[draft]);
rejected=true;assert.equal(editAndConsume(),false);
assert.deepEqual({...page.localStorage},old);
rejected=false;
const set=Cache.prototype.setItem;
Cache.prototype.setItem=()=>{throw Error('quota')};
assert.equal(editAndConsume(),false);assert.deepEqual({...page.localStorage},old);
Cache.prototype.setItem=set;
assert.equal(editAndConsume(),true);assert.equal(rev,2);assert.ok(!(draft in db));
assert.equal(other.store(edit,{raw:'stale'}),false);
page=restart(old);
assert.equal(page.localStorage[edit],'{"raw":"new"}');assert.ok(!(draft in page.localStorage));
assert.ok(page.writeRecords({lists:[{name:'New',ids:[]}],labels:{d0:{tags:['a']}}}));
page=restart({});
assert.equal(JSON.parse(page.localStorage.lists)[0].name,'New');
assert.equal(JSON.parse(page.localStorage.labels).d0.tags[0],'a');
assert.ok(page.writeRecords({prefs:{dark:true}},['lists','labels',edit],false));
assert.deepEqual({...restart(old).localStorage},{prefs:'{"dark":true}',recentQueries:'[]'});
console.log('PASS migration / rejected write / quota / atomic consume / stale revision / replay / cache eviction / restore');
