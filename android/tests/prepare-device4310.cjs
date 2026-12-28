'use strict';
// From the Android project root, run node tests/prepare-device4310.cjs, then build/persist4310/build.ps1.
// This prepares an offline package for editing and playlist checks.
// Use a fresh QA installation. It never targets the regular app's data.
const fs=require('node:fs'),a='app/src/main/assets/',j='app/src/main/java/com/syncnote/music/';
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const base="build/persist4310/";
fs.mkdirSync(base,{recursive:true});
for(const f of ['app','demo','build.ps1'])fs.cpSync(f,base+f,{recursive:true});
const ns='com.syncnote.persistqa4310';
for(const f of fs.readdirSync(base+j).filter(x=>x.endsWith('.java'))){
 let txt=read(j+f).replaceAll('com.syncnote.music',ns);
 if(f==='MainActivity.java')txt=txt.replace("    final class Bridge{","    private volatile int qaReady,qaPaths;\n    final class Bridge{\n        @JavascriptInterface public void qaLog(String s){android.util.Log.i(\"SyncData4310\",s);}\n        @JavascriptInterface public int qaReady(){return qaReady;}\n        @JavascriptInterface public int qaCount(){return qaPaths;}\n        @JavascriptInterface public String qaDates(){return backup.dates().toString();}\n        @JavascriptInterface public int qaCountHistory(){\n            int n=0;for(int i=0;i<6;i++)n+=new Revisions(library,\"d\"+i).files().length;\n            return n;\n        }\n        @JavascriptInterface public void qaHistory(String json){\n            Catalog.WORK.execute(()->{\n                try{\n                    char[] text=new char[1900000];java.util.Arrays.fill(text,'z');\n                    String raw=new String(text);\n                    for(int half=0;half<2;half++){\n                        for(int i=0;i<6;i++){\n                            Revisions revisions=new Revisions(library,\"d\"+i);\n                            revisions.clear();if(i/3!=half)continue;\n                            for(int k=0;k<12;k++)revisions.install(new JSONObject().put(\"raw\",raw).put(\"delta\",0).put(\"when\",1700000000000L+k));\n                        }\n                        backup.save(new JSONObject(json));\n                    }\n                    qaReady=1;\n                }catch(Exception e){android.util.Log.e(\"SyncData4310\",\"fixture\",e);qaReady=-1;}\n            });\n        }").replace('Updates.resume(this);','').replace('Updates.render(this);','');
 if(f==='MainActivity.java')txt=txt.replace("    final class Bridge{",`    private volatile boolean qaBlock;
    private volatile int qaHistoryResult;
    final class Bridge{
        @JavascriptInterface public void qaReject(boolean b){qaBlock=b;}
        @JavascriptInterface public void qaReload(){runOnUiThread(()->{loaded=initialized=false;web.reload();});}
        @JavascriptInterface public int qaResult(){return qaHistoryResult;}
        @JavascriptInterface public void qaCollision(String json){
            Catalog.WORK.execute(()->{
                try{
                    String id="d3";
                    long time=1700000000000L;
                    Revisions h=new Revisions(library,id);
                    JSONObject state=new JSONObject(json);
                    h.install(new JSONObject().put("name","A").put("raw","aaa").put("when",time).put("delta",0));
                    backup.save(state);
                    h.clear();
                    h.install(new JSONObject().put("name","B").put("raw","bbb").put("when",time).put("delta",0));
                    for(int i=0;i<2;i++){
                        backup.prepare(null,0);
                        backup.merge(new JSONObject().put("history",true));
                        if(h.files().length!=2||!"bbb".equals(h.get(time).getString("raw"))||!"aaa".equals(h.get(time+1).getString("raw")))throw new IOException("same timestamp");
                    }
                    h.merge(new JSONObject().put("name","B").put("raw","bbb").put("when",time).put("delta",30));
                    if(h.files().length!=3)throw new IOException("offset collision");
                    h.clear();qaHistoryResult=1;
                }catch(Exception e){android.util.Log.e("SyncData4310","collision",e);qaHistoryResult=-1;}
            });
        }`).replace('public long commitRecords(long expected,String changes){','public long commitRecords(long expected,String changes){if(qaBlock)return -1;');
 if(f==='MainActivity.java')txt=txt.replace("backup.stage(j.getJSONObject", "if(qaFailPoint)throw new IOException();backup.stage(j.getJSONObject")
 .replace("    final class Bridge{",`    private volatile boolean qaFailPoint;
    private volatile String qaText="";
    final class Bridge{
        @JavascriptInterface public void qaFailPoint(boolean b){qaFailPoint=b;}
        @JavascriptInterface public String qaText(){return qaText;}
        @JavascriptInterface public String qaHash(int index){
            try{
                java.io.File file=index>=2?backup.deferred(index):backup.slots[index==0?backup.latest():1-backup.latest()];
                byte[] data=java.nio.file.Files.readAllBytes(file.toPath());
                return android.util.Base64.encodeToString(java.security.MessageDigest.getInstance("SHA-256").digest(data),2);
            }catch(Exception e){return "";}
        }`);
 if(f==='MainActivity.java')txt=txt.replace('    void picker(int code,String type,String name){',"    private volatile int qaZip,qaPair,qaWrites;\n    private int pendingA;\n    void picker(int code,String type,String name){\n        if(code==EXPORT){\n            try{\n                File f=BackupExport.pending(getCacheDir(),backupToken);\n                try(java.util.zip.ZipFile zip=new java.util.zip.ZipFile(f)){\n                    if(zip.getEntry(\"syncnote-1.json\")==null)throw new IOException();\n                }\n                handleResult(code,RESULT_CANCELED,null);\n                qaZip=f.exists()?-1:qaZip+1;\n            }catch(Exception e){qaZip=-1;}\n            return;\n        }\n        if(PlaylistExports.owns(code)){\n            try{\n                File stage=listExports.file(getCacheDir(),code);\n                String m=new String(java.nio.file.Files.readAllBytes(stage.toPath()),StandardCharsets.UTF_8);\n                qaPaths=0;for(String row:m.split(\"\\n\"))if(!row.trim().isEmpty()&&!row.startsWith(\"#\"))qaPaths++;\n                qaText=m;\n                if(m.contains(\"#PLAYLIST:PairA\")){pendingA=code;return;}\n                if(m.contains(\"#PLAYLIST:PairB\")){\n                    final File a=new File(getFilesDir(),\"first.m3u8\"),b=new File(getFilesDir(),\"second.m3u8\");\n                    final File old=listExports.file(getCacheDir(),pendingA);\n                    if(old==null||old.equals(stage))throw new IOException();\n                    Bundle state=new Bundle();listExports.save(state);\n                    PlaylistExports fresh=new PlaylistExports();fresh.restore(state);\n                    if(!stage.equals(fresh.file(getCacheDir(),code))||!old.equals(fresh.file(getCacheDir(),pendingA)))throw new IOException();\n                    handleResult(code,RESULT_OK,new Intent().setData(Uri.fromFile(b)));\n                    handleResult(pendingA,RESULT_OK,new Intent().setData(Uri.fromFile(a)));\n                    Catalog.WORK.execute(()->{\n                        try{\n                            String first=new String(java.nio.file.Files.readAllBytes(a.toPath()),StandardCharsets.UTF_8);\n                            String second=new String(java.nio.file.Files.readAllBytes(b.toPath()),StandardCharsets.UTF_8);\n                            qaPair=first.contains(\"#PLAYLIST:PairA\")&&first.contains(\"Original/Song.flac\")&&second.contains(\"#PLAYLIST:PairB\")&&second.contains(\"Live/Song.flac\")&&!stage.exists()&&!old.exists()?1:-1;\n                        }catch(Exception e){qaPair=-2;}\n                    });\n                    return;\n                }\n                handleResult(code,RESULT_CANCELED,null);\n            }catch(Exception e){qaPair=-3;}\n            return;\n        }")
 .replace('if(deferred)backup.saveDeferred', 'qaWrites++;if(deferred)backup.saveDeferred')
 .replace('    final class Bridge{', '    final class Bridge{\n        @JavascriptInterface public int qaZip(){return qaZip;}\n        @JavascriptInterface public int qaPair(){return qaPair;}\n        @JavascriptInterface public int qaWrites(){return qaWrites;}');
 if(f==='MainActivity.java')txt=txt.replace('    final class Bridge{',`    private volatile String qaRange="{}";
    final class Bridge{
        @JavascriptInterface public String qaLoop(){return qaRange;}
        @JavascriptInterface public String qaFolder(String path){return Catalog.documentFolder(path,"");}
        @JavascriptInterface public boolean qaProtected(){return backup.guarded();}
`).replace('if(msg==null||msg.length()>21*1024*1024)return;',`if(msg==null||msg.length()>21*1024*1024)return;
            if(msg.length()<512)try{
                String op=new JSONObject(msg).optString("op");
                if(op.equals("loop")){qaRange=msg;return;}
                if(op.equals("play"))return;
            }catch(Exception ignored){}`);
 fs.writeFileSync(base+j+f,txt)
}
const manifest='app/src/main/AndroidManifest.xml';
fs.writeFileSync(base+manifest,read(manifest).replace('com.syncnote.music',ns).replace('android:label="SyncNote Music"','android:label="SyncNote QA Storage"').replace(/.*(?:permission\.(?:INTERNET|ACCESS_NETWORK_STATE|REQUEST_INSTALL_PACKAGES|UPDATE_PACKAGES_WITHOUT_USER_ACTION|RECEIVE_BOOT_COMPLETED)|android.intent.action.VIEW).*\n/g,''));
fs.writeFileSync(base+a+'mobile.js',read(a+'mobile.js')+'\n'+read('tests/device4310.js'));
fs.writeFileSync(base+'build.ps1',read('build.ps1').replaceAll("SyncNoteMusic-Android-4.3.23.apk","StorageProbe.apk"));
if(!read(base+manifest).includes('package="'+ns+'"')||!read(base+j+'MainActivity.java').includes('qaHistory'))throw Error('unexpected test configuration');
