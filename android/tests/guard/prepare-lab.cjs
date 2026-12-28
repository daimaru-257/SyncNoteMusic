'use strict';
const fs=require('node:fs'),read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n'),write=(f,s)=>fs.writeFileSync(f,s);
const root='build/labstorage/',ns='com.syncnote.labcheck410',native='app/src/main/java/com/syncnote/music/MainActivity.java',assets='app/src/main/assets/';
const setup=read('tests/prepare-device4310.cjs').replace('fs.readdirSync(base+j)','fs.readdirSync(j)').replaceAll('build/persist4310/','build/labstorage/').replaceAll('com.syncnote.persistqa4310',ns);
write('build/prepare-lab.cjs',setup);require('../../build/prepare-lab.cjs');
let main=read(root+native).replace('final class Bridge{',[
 'private volatile boolean injectFailure,observedFailure;',
 'final class Bridge{',
 '@JavascriptInterface public String qaCase(){return getIntent().getStringExtra("suite");}',
 '@JavascriptInterface public void qaCodec(){runOnUiThread(()->CodecProbe.run(service));}',
 '@JavascriptInterface public boolean qaCodecActive(){return service!=null&&service.ready&&service.want&&service.id.equals("cccccccccccccccccccccccccccccccc");}',
 '@JavascriptInterface public void qaTracing(){runOnUiThread(()->service.qaTracing=true);}',
 '@JavascriptInterface public boolean qaVtt(String s){return LyricInput.searchable(s).contains(LyricInput.searchable("R&B"));}',
 '@JavascriptInterface public void qaReadd(){runOnUiThread(()->startActivityForResult(new Intent().setClassName("com.syncnote.labui410","com.syncnote.labui410.Probe").putExtra("suite","pick"),AUDIO));}',
 '@JavascriptInterface public void qaFailOnce(){injectFailure=true;}',
 '@JavascriptInterface public boolean qaFailed(){return observedFailure;}'].join('\n'))
 .replace('if(msg.length()<512)try{','if(!"loops".equals(qaCase())&&msg.length()<512)try{')
 .replace('backup.merge(parts);','backup.merge(parts);if(injectFailure){injectFailure=false;observedFailure=true;throw new IOException("QA rollback");}')
 .replace('super.onCreate(state);','super.onCreate(state);getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);')
 .replace('android.util.Log.i("SyncData4310",s)','android.util.Log.i("SNStorage410",s)');
if(!main.includes('QA rollback')||!main.includes('SNStorage410')||!main.includes('!"loops".equals(qaCase())'))throw Error('Bridge mismatch');
write(root+native,main);
write(root+native.replace('MainActivity','CodecProbe'),read('tests/guard/CodecProbe.java.txt'));
require('./native-extra.cjs')(root);
const suites=[432,433,434,439,4310];
let extra='\n;switch(String(Android.qaCase())){\n';
for(const v of suites){
 let body=read('tests/device'+v+'.js');
 if(v===432||v===433){
  // Since 4.3.7 a draft based on a different document requires an explicit comparison.
  body=body.replaceAll("choose('모두 찍고 편집본에 적용');","choose('모두 찍고 편집본에 적용');if(sheetType==='compare'){log('PASS review before replacing different document');choose('변경 적용')}");
 }
 extra+='case "'+v+'":{\n'+body+'\n;break}\n';
}
if(fs.existsSync('tests/guard/android-extra.js'))extra+='case "extra":{\n'+read('tests/guard/android-extra.js')+'\n;break}\n';
extra+='case "deep":{\n'+read('tests/guard/deep.js')+'\n;break}\n';
extra+='case "external":{\n'+read('tests/guard/external.js')+'\n;break}\n';
extra+='case "trace":{\n'+read('tests/guard/trace.js')+'\n;break}\n';
extra+='case "loops":{\n'+read('tests/guard/loops.js')+'\n;break}\n';
extra+='case "codec":{\n'+read('tests/guard/codec.js')+'\n;break}\n';
const seed="if(Android.qaCase()==='deep'&&!localStorage.deep){localStorage.setItem('draft.d2','{bad');localStorage.setItem('lists',JSON.stringify([{name:'Normal',ids:['d0']}]));}";
write(root+assets+'mobile.js',read(assets+'mobile.js').replace('\nhydrateRecords();','\n'+seed+'\nhydrateRecords();')+extra+'}\n');
const manifest=read(root+'app/src/main/AndroidManifest.xml');
if(!manifest.includes(ns)||/permission.(INTERNET|REQUEST_INSTALL_PACKAGES)|android.intent.action.VIEW/.test(manifest))throw Error('Expected isolated offline QA package');
const ui='build/labui/';
fs.mkdirSync(ui,{recursive:true});
const probe=read('tests/motion428/Probe.java').replaceAll('com.syncnote.motionqa428','com.syncnote.labui410').replaceAll('SyncMotion428','SNUI410')
.replace('try{checkCatalog();}', 'String suite=getIntent().getStringExtra("suite");if("426".equals(suite)||"extra".equals(suite))try{checkCatalog();}')
.replaceAll('16044','160044').replace('16036','160036').replace('0x61746164).putInt(16000)','0x61746164).putInt(160000)')
.replace('File old=new File(dir,first+',[
 'int count=songs.size();android.media.MediaPlayer silent=new android.media.MediaPlayer();',
 'try{silent.setDataSource(this,uri);silent.setVolume(0f,0f);silent.prepare();silent.start();for(int wait=0;wait<60&&silent.getCurrentPosition()<=0;wait++)Thread.sleep(50);',
 ' if(silent.getCurrentPosition()<=0)throw new IOException("fixture not advancing");',
 ' Log.i(tag,"NATIVE PASS 220-01 content URI played with advancing clock");',
 ' String again=(String)add.invoke(cat,uri,"qa.wav",null);save.invoke(cat);',
 ' if(!second.equals(again)||songs.size()!=count||!silent.isPlaying())throw new IOException("duplicate or stopped");',
 ' Log.i(tag,"NATIVE PASS 220-02 same URI twice during playback retains key and count");',
 '}finally{silent.release();}',
 'File old=new File(dir,first+'].join('\n'))
.replace('if("426".equals(suite)',[
 'if("external".equals(suite)||"pick".equals(suite)){',
 ' boolean open="external".equals(suite);if(open)try{checkCatalog();}catch(Exception e){Log.e(tag,"FAIL catalog "+e);return;}',
 ' android.content.Intent reply=new android.content.Intent(android.content.Intent.ACTION_VIEW).setDataAndType(android.net.Uri.parse("content://com.syncnote.labui410.fixture/qa.wav"),"audio/wav").addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION);',
 ' if(open)startActivity(reply.setClassName("com.syncnote.labcheck410","com.syncnote.labcheck410.MainActivity").putExtra("suite","external"));',
 ' else setResult(RESULT_OK,reply.addFlags(android.content.Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION));',
 ' finish();return;}',
 'if("426".equals(suite)'].join('\n'))
.replace('setContentView(view);','if("landscape".equals(suite)){float d=getResources().getDisplayMetrics().density;setContentView(view,new ViewGroup.LayoutParams((int)(780*d),Math.round(360*d)));}else setContentView(view);')
.replace('String f=r.getUrl().getLastPathSegment();','String f=r.getUrl().getLastPathSegment(); if("probe.js".equals(f))f="probe"+suite+".js";');
write(ui+'Probe.java',probe);
let init=read('tests/bridge.js').split('async function regression363(')[0].replace('chrome.webview.postMessage(s)','console.log(s)');
for(const v of ['426','427','428','restart']){
 let body=read(v==='restart'?'tests/motion426/restart.js':'tests/motion'+v+'/test.js');
 if(v==='428')body=body.replace("exportList(lists.at(-1));const original=", "exportList(lists.at(-1));if(sheetType==='listExport')choose('확인');const original=");
 write(ui+'probe'+v+'.js',init+body);
}
let recent=read('tests/guard/frame.js.txt').replace('chrome.webview.postMessage(s)','console.log(s)')+read('tests/guard/cases.js.txt').replace('// LIST FIXTURE',read('tests/guard/list.js.txt'))+"\nlog('DONE');}catch(e){log('FAIL '+e.stack)}}})();";
write(ui+'proberecent.js',recent);
write(ui+'probeearly.js',init+require('./early.cjs')(read('tests/bridge.js')));
write(ui+'probelandscape.js',init+read('tests/guard/landscape.js').replace("await snap('landscape');","").replace("log('done')","log('DONE')"));
if(fs.existsSync('tests/guard/ui-extra.js'))write(ui+'probeextra.js',init+read('tests/guard/ui-extra.js'));
let uiBuild=read('tests/motion428/build.ps1').replace('4.2.8.apk','4.3.18.apk').replaceAll('com.syncnote.motionqa428','com.syncnote.labui410').replace('build/motion-device428','build/labui')
.replace(/Copy-Item tests\/motion428\/Probe\.java[\s\S]*?\$z=\[IO.Compression.ZipFile\]/,'Copy-Item "$dir/probe*.js" "$dir/assets"\n$z=[IO.Compression.ZipFile]');
write(ui+'compile.ps1',uiBuild.replace('android:authorities=', 'android:grantUriPermissions="true" android:authorities='));



