'use strict';
// From the Android project root, run node tests/prepare-device434.cjs, then build/persist434/build.ps1.
// This prepares an offline package with two compressed history fixtures.
// Use a fresh QA installation. It never targets the regular app's data.
const fs=require('node:fs'),a='app/src/main/assets/',j='app/src/main/java/com/syncnote/music/';
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const base="build/persist434/";
fs.mkdirSync(base,{recursive:true});
for(const f of ['app','demo','build.ps1'])fs.cpSync(f,base+f,{recursive:true});
const ns='com.syncnote.persistqa434';
for(const f of fs.readdirSync(base+j).filter(x=>x.endsWith('.java'))){
 let txt=read(j+f).replaceAll('com.syncnote.music',ns);
 if(f==='MainActivity.java')txt=txt.replace('case "writeList":{','case "writeList":{if(j.has("text")){qaPaths=0;for(String row:j.getString("text").split("\\n"))if(!row.trim().isEmpty()&&!row.startsWith("#"))qaPaths++;return;}').replace("    final class Bridge{","    private volatile int qaReady,qaPaths;\n    final class Bridge{\n        @JavascriptInterface public void qaLog(String s){android.util.Log.i(\"SyncData434\",s);}\n        @JavascriptInterface public int qaReady(){return qaReady;}\n        @JavascriptInterface public int qaCount(){return qaPaths;}\n        @JavascriptInterface public String qaDates(){return backup.dates().toString();}\n        @JavascriptInterface public int qaCountHistory(){\n            int n=0;for(int i=0;i<6;i++)n+=new Revisions(library,\"d\"+i).files().length;\n            return n;\n        }\n        @JavascriptInterface public void qaHistory(String json){\n            Catalog.WORK.execute(()->{\n                try{\n                    char[] text=new char[1900000];java.util.Arrays.fill(text,'z');\n                    String raw=new String(text);\n                    for(int half=0;half<2;half++){\n                        for(int i=0;i<6;i++){\n                            Revisions revisions=new Revisions(library,\"d\"+i);\n                            revisions.clear();if(i/3!=half)continue;\n                            for(int k=0;k<12;k++)revisions.install(new JSONObject().put(\"raw\",raw).put(\"delta\",0).put(\"when\",1700000000000L+k));\n                        }\n                        backup.save(new JSONObject(json));\n                    }\n                    qaReady=1;\n                }catch(Exception e){android.util.Log.e(\"SyncData434\",\"fixture\",e);qaReady=-1;}\n            });\n        }").replace('Updates.resume(this);','').replace('Updates.render(this);','');
 fs.writeFileSync(base+j+f,txt)
}
const manifest='app/src/main/AndroidManifest.xml';
fs.writeFileSync(base+manifest,read(manifest).replace('com.syncnote.music',ns).replace('android:label="SyncNote Music"','android:label="SyncNote QA Storage"').replace(/.*(?:permission\.(?:INTERNET|ACCESS_NETWORK_STATE|REQUEST_INSTALL_PACKAGES|UPDATE_PACKAGES_WITHOUT_USER_ACTION|RECEIVE_BOOT_COMPLETED)|android.intent.action.VIEW).*\n/g,''));
fs.writeFileSync(base+a+'mobile.js',read(a+'mobile.js')+'\n'+read('tests/device434.js'));
fs.writeFileSync(base+'build.ps1',read('build.ps1').replaceAll("SyncNoteMusic-Android-4.3.4.apk","StorageProbe.apk"));
if(!read(base+manifest).includes('package="'+ns+'"')||!read(base+j+'MainActivity.java').includes('qaHistory'))throw Error('unexpected test configuration');
