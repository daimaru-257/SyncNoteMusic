'use strict';
// From the Android project root, run node tests/prepare-device433.cjs, then build/persist433/build.ps1.
// This prepares an offline package with one simulated failure after ZIP merge.
// Use a fresh QA installation. It never targets the regular app's data.
const fs=require('node:fs'),a='app/src/main/assets/',j='app/src/main/java/com/syncnote/music/';
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const base="build/persist433/";
fs.mkdirSync(base,{recursive:true});
for(const f of ['app','demo','build.ps1'])fs.cpSync(f,base+f,{recursive:true});
const ns='com.syncnote.persistqa433';
for(const f of fs.readdirSync(base+j).filter(x=>x.endsWith('.java'))){
 let txt=read(j+f).replaceAll('com.syncnote.music',ns);
 if(f==='MainActivity.java')txt=txt.replace("    final class Bridge{",`    private volatile boolean injectFailure,observedFailure;
    final class Bridge{
        @JavascriptInterface public void qaLog(String s){android.util.Log.i("SyncData433",s);}
        @JavascriptInterface public void qaFailOnce(){injectFailure=true;}
        @JavascriptInterface public boolean qaFailed(){return observedFailure;}`).replace('backup.merge(parts);','backup.merge(parts);if(injectFailure){injectFailure=false;observedFailure=true;throw new IOException("QA rollback");}').replace('Updates.resume(this);','').replace('Updates.render(this);','');
 fs.writeFileSync(base+j+f,txt)
}
const manifest='app/src/main/AndroidManifest.xml';
fs.writeFileSync(base+manifest,read(manifest).replace('com.syncnote.music',ns).replace('android:label="SyncNote Music"','android:label="SyncNote QA Storage"').replace(/.*(?:permission\.(?:INTERNET|ACCESS_NETWORK_STATE|REQUEST_INSTALL_PACKAGES|UPDATE_PACKAGES_WITHOUT_USER_ACTION|RECEIVE_BOOT_COMPLETED)|android.intent.action.VIEW).*\n/g,''));
fs.writeFileSync(base+a+'mobile.js',read(a+'mobile.js')+'\n'+read('tests/device433.js'));
fs.writeFileSync(base+'build.ps1',read('build.ps1').replaceAll("SyncNoteMusic-Android-4.3.3.apk","StorageProbe.apk"));
if(!read(base+manifest).includes('package="'+ns+'"')||!read(base+j+'MainActivity.java').includes('QA rollback'))throw Error('unexpected test configuration');
