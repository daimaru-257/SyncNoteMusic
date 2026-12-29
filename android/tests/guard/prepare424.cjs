const fs=require('fs'),base='build/filetest/',root=base+'app/src/main/',java=root+'java/com/syncnote/music/',ns='com.syncnote.filetest424'
const read=f=>fs.readFileSync(f,'utf8'),save=(f,x)=>fs.writeFileSync(f,x)
fs.mkdirSync(base,{recursive:true})
for(const dir of ['app','demo'])fs.cpSync(dir,base+dir,{recursive:true})
save(base+'build.ps1',read('build.ps1').replace(/SyncNoteMusic-Android-[\d.]+apk/g,'FileTest.apk'))
for(const name of fs.readdirSync(java).filter(f=>f.endsWith('.java'))){
 let txt=read(java+name).replaceAll('com.syncnote.music',ns)
 if(name==='MainActivity.java')txt=txt.replace('Updates.resume(this);','').replace('Updates.render(this);','').replace('final class Bridge{',read('tests/guard/file420.java.txt').replaceAll('com.syncnote.filetest420','com.syncnote.filetest424'))
 if(name==='Playback.java')txt=txt.replace('player.setVolume(g,g);','player.setVolume(0f,0f);').replace('loop.track.setVolume(g);','loop.track.setVolume(0f);').replace('nextPlayer.setVolume(n,n);','nextPlayer.setVolume(0f,0f);').replace('p.setDataSource(this,Uri.parse(t.playbackUri()));','{p.setVolume(0,0);p.setDataSource(this,Uri.parse(t.playbackUri()));}')
 save(java+name,txt)
}
let manifest=read(root+'AndroidManifest.xml').replaceAll('com.syncnote.music',ns).replace('android:label="SyncNote Music"','android:label="SyncNote File QA"').replace(/.*(?:permission\.(?:INTERNET|ACCESS_NETWORK_STATE|REQUEST_INSTALL_PACKAGES|UPDATE_PACKAGES_WITHOUT_USER_ACTION|RECEIVE_BOOT_COMPLETED)|android.intent.action.VIEW).*\n/g,'').replace('</application>','<provider android:name=".MainActivity$Files420" android:authorities="'+ns+'.files" android:exported="false"/></application>')
if(!manifest.includes('MainActivity$Files420')||manifest.includes('permission.INTERNET')||!read(java+'Playback.java').includes('player.setVolume(0f,0f)'))throw Error('fixture')
save(root+'AndroidManifest.xml',manifest)
fs.appendFileSync(root+'assets/mobile.js','\n'+read('tests/guard/file420.js'))

