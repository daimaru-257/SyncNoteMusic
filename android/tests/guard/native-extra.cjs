// Instrument the isolated app only. Do not use the actual update installer or change system volume.
const fs=require('fs');
module.exports=(base)=>{
 const dir=base+'app/src/main/java/com/syncnote/music/';
 const edit=(f,reps)=>{const path=dir+f+'.java';let s=fs.readFileSync(path,'utf8');for(const [a,b] of reps){if(!s.includes(a))throw Error(a);s=s.replace(a,()=>b)}fs.writeFileSync(path,s)};
 edit('MainActivity',[
 ['final class Bridge{',[
 'volatile int qaRecovery=0;',
 'final class Bridge{',
 '@JavascriptInterface public String qaFrames(){LoopBuffer l=service.loop;if(l==null||l.track==null)return null;try{return new org.json.JSONArray().put(android.os.SystemClock.elapsedRealtimeNanos()/1000000.0).put(Integer.toUnsignedLong(l.track.getPlaybackHeadPosition())).put(l.frameCount()).put(l.hz).put(l.track.getBufferSizeInFrames()).put(l.track.getPlayState()).put(l.offset).put(l.rate).put(l.qaCRC).put(l.a).put(l.b).put(service.rehearsal==null?0:service.rehearsal.round).put(service.waitingUntil).put(l.track.getPlaybackParams().getSpeed()).put(l.qaEdge).put(l instanceof StreamLoop).put(l.track.getUnderrunCount()).toString();}catch(Exception e){return null;}}',
 '@JavascriptInterface public void qaStart(){runOnUiThread(()->service.play());}',
 '@JavascriptInterface public void qaStop(){runOnUiThread(()->service.stopPlayback());}',
 '@JavascriptInterface public void qaRange(int ms){runOnUiThread(()->{try{service.qaOvershoot.clear();service.command(new JSONObject().put("op","loop").put("a",2000).put("b",2000+ms));}catch(Exception e){throw new RuntimeException(e);}});}',
 '@JavascriptInterface public String qaTimes(){return new org.json.JSONArray(service.qaOvershoot).toString();}',
 '@JavascriptInterface public boolean qaNext(){return service.nextReady;}',
 '@JavascriptInterface public void qaTransport(int target){service.session.getController().getTransportControls().seekTo(target);}',
 '@JavascriptInterface public long qaPublished(){return service.session.getController().getPlaybackState().getPosition();}',
 '@JavascriptInterface public int qaOutput(){return service.player==null||!service.ready?0:service.player.getAudioSessionId();}',
 '@JavascriptInterface public float qaRate(){return service.outputRate;}',
 '@JavascriptInterface public int qaPlays(){return (int)service.stats.getLong("count."+service.id,0);}',
 '@JavascriptInterface public int qaNow(){return service.position();}',
 '@JavascriptInterface public void qaUpdate(){runOnUiThread(()->Updates.qaTimer(MainActivity.this));}',
 '@JavascriptInterface public long qaDelay(){return Updates.qaElapsed;}',
 '@JavascriptInterface public boolean qaSearch(){return LyricInput.searchable("1\\n00:00:01,000 --> 00:00:03,000\\nR&amp;B").contains(LyricInput.searchable("R&B"));}',
 '@JavascriptInterface public int qaRecoveryState(){return qaRecovery;}',
 '@JavascriptInterface public void qaInterrupt(boolean read){Catalog.WORK.execute(()->{try{',
 ' File f=new File(library.dir,"d5.lrc");',
 ' if(read){qaRecovery=java.util.Arrays.equals(java.nio.file.Files.readAllBytes(f.toPath()),"Local".getBytes("UTF-8"))&&!new File(getFilesDir(),"restore-active").exists()?2:-2;return;}',
 ' java.nio.file.Files.write(f.toPath(),"Local".getBytes("UTF-8"));new RestoreGuard(MainActivity.this,library.dir).begin();',
 ' java.nio.file.Files.write(f.toPath(),"Archived".getBytes("UTF-8"));qaRecovery=1;',
 '}catch(Exception e){qaRecovery=-1;}});}'
 ].join('\n')]]);
 edit('LoopBuffer',[
 ['short[] samples;', 'short[] samples;long qaCRC;boolean qaEdge;'],
 ['samples=LoopAudio.render(', 'java.util.zip.CRC32 sum=new java.util.zip.CRC32();for(short s:samples){sum.update(s);sum.update(s>>>8);}qaCRC=sum.getValue();samples=LoopAudio.render('],
 ['if(track.write(samples,0,samples.length)!=samples.length)', 'qaEdge=true;for(int c=0;c<channels;c++)qaEdge &= samples[c]==0&&samples[samples.length-1-c]==0;if(track.write(samples,0,samples.length)!=samples.length)']
 ]);
 edit('Playback',[
 ['final Runnable loopBoundary=', 'final java.util.List<Integer> qaOvershoot=new java.util.concurrent.CopyOnWriteArrayList<>();\n    final Runnable loopBoundary='],
 ['if(remaining<=0){if(rehearsal', 'if(remaining<=0){if(qaOvershoot.size()<32)qaOvershoot.add(-remaining);if(rehearsal'],
 ['final Runnable loopBoundary=', 'long qaEpoch;boolean qaTracing;void qaTrace(String msg){if(qaTracing)android.util.Log.i("SNStorage410","TRACE "+(SystemClock.elapsedRealtime()-qaEpoch)+" "+msg);}\n    final Runnable loopBoundary='],
 ['int remaining=b-position();','int remaining=b-position();qaTrace("boundary pos="+(b-remaining)+" remaining="+remaining);'],
 ['player.seekTo(initial,MediaPlayer.SEEK_CLOSEST);','qaEpoch=SystemClock.elapsedRealtime();qaTrace("request "+initial);player.seekTo(initial,MediaPlayer.SEEK_CLOSEST);qaTrace("returned");'],
 ['rewinding=false;scheduleLoop();','if(qaTracing)qaTrace("complete pos="+position());rewinding=false;scheduleLoop();'],
 ['loop.track.setVolume(g);','loop.track.setVolume(0f);'],['player.setVolume(g,g);','player.setVolume(0,0);'],['nextPlayer.setVolume(n,n);','nextPlayer.setVolume(0,0);']
 ]);
 edit('Updates',[
 ['private static boolean eligible(Context c){',[
 'static volatile long qaElapsed=-1,qaStart;',
 'static void qaTimer(MainActivity a){qaStart=android.os.SystemClock.elapsedRealtime();stop(a);}',
 'private static boolean eligible(Context c){if(qaStart>0)return !shown&&!playbackBusy;'
 ].join('\n')],
 ['start(c,"apply");','if(qaStart>0){qaElapsed=android.os.SystemClock.elapsedRealtime()-qaStart;qaStart=0;return;}start(c,"apply");'],
 ['String at=android.text.format.DateFormat.format("HH:mm:ss",System.currentTimeMillis()+GRACE_MS)', 'if(qaStart>0)return;String at=android.text.format.DateFormat.format("HH:mm:ss",System.currentTimeMillis()+GRACE_MS)']
 ]);
};


