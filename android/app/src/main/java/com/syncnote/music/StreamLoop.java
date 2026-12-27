package com.syncnote.music;

import android.media.*;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.concurrent.CancellationException;

/**
 * Queue a bounded amount of PCM ahead of the playback head. The decoder can
 * restart at A while B is still queued. Neither the UI nor a timer performs
 * a seek at the audible boundary.
 */
final class StreamLoop extends LoopBuffer {
    private final int startMs;
    private final boolean repeating;
    private volatile boolean closed;
    private AudioTrack sink;
    boolean started;
    private boolean posted;
    private long startFrame,period,queued;
    private int next,passStart;
    private LoopBuffer block;
    private Playback owner;

    StreamLoop(int a,int b,float rate,int start,boolean repeat){
        super(a,b,rate);
        startMs=start;
        repeating=repeat;
    }
    @Override long frameCount(){return period;}
    @Override long head(){return startFrame+super.head();}
    @Override int position(){
        long pos=head()%period;
        return a+Math.min(b-a-1,(int)(pos*(double)(b-a)/period));
    }
    private long outputAt(int ms){
        return Math.round((first(ms,hz)-first(a,hz))/(double)rate);
    }
    private boolean cancelled(){return closed||owner.loop!=this;}

    void pump(Playback service,Catalog.Song song,AudioAttributes attrs,int session){
        owner=service;attributes=attrs;sessionId=session;
        try{
            int whole=(b-a)/1000;
            // Always reconstruct the same source block when seeking. Merge a
            // partial final second into its predecessor, even for B-1 ms.
            passStart=a+Math.min((startMs-a)/1000,whole-1)*1000;
            while(!cancelled()){
                next=passStart;block=null;count=0;
                Pcm.decode(service,song,passStart,b-passStart,this,this::cancelled);
                if(next!=b)throw new IOException("incomplete streaming loop");
                if(!repeating){
                    // A very late rehearsal seek may leave less than the
                    // device's start threshold. Only pad beyond the finite end.
                    short[] tail=new short[Math.max(1,hz/20)*channels];
                    while(!cancelled())enqueue(tail,0);
                    return;
                }
                passStart=a;
            }
        }catch(Exception e){
            if(!cancelled())service.h.post(()->{
                if(service.loop==this){
                    if(track!=null)service.initial=position();
                    service.fallbackLoop();
                }
            });
        }finally{
            synchronized(this){
                if(sink!=null&&track==null){sink.release();sink=null;}
            }
        }
    }
    private AudioAttributes attributes;
    private int sessionId;
    private synchronized void open(int ch,int sampleRate)throws IOException{
        if(cancelled())throw new CancellationException();
        channels=ch;hz=sampleRate;
        period=outputAt(b);
        startFrame=Math.min(period-1,(long)Math.ceil((startMs-a)*(double)period/(b-a)));
        AudioFormat format=new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(hz).setChannelMask(channels==1?AudioFormat.CHANNEL_OUT_MONO:AudioFormat.CHANNEL_OUT_STEREO).build();
        int min=AudioTrack.getMinBufferSize(hz,format.getChannelMask(),format.getEncoding());
        if(min<=0)throw new IOException("unsupported stream");
        sink=new AudioTrack.Builder().setAudioAttributes(attributes).setAudioFormat(format)
            .setSessionId(sessionId).setTransferMode(AudioTrack.MODE_STREAM)
            .setBufferSizeInBytes(Math.max(2*min,3*hz*channels)).build();
    }

    @Override void accept(ByteBuffer data,int encoding,int ch,int sampleRate,long pts,long start,long span)throws IOException{
        if(cancelled())throw new CancellationException();
        if(next==b||!data.hasRemaining())return;
        if(ch<1||ch>2||sampleRate<8000||sampleRate>192000)throw new IOException("format");
        if(hz==0)open(ch,sampleRate);
        if(hz!=sampleRate||ch!=channels)throw new IOException("format changed");
        long packetEnd=Math.round(pts*hz/1000000.0)+data.remaining()/(channels*(encoding==AudioFormat.ENCODING_PCM_FLOAT?4:2));
        while(next<b&&packetEnd>first(next,hz)){
            if(block==null)block=new LoopBuffer(next,b-next<2000?b:next+1000,rate);
            block.accept(data.duplicate(),encoding,ch,hz,pts,start,span);
            if(block.filled!=block.frames)break;
            long from=outputAt(block.a),to=outputAt(block.b);
            short[] pcm=LoopAudio.part(block.samples,ch,hz,(int)(to-from),block.a==a,block.b==b,this::cancelled);
            int skip=queued==0?(int)Math.max(0,startFrame-from):0;
            if(skip<to-from)enqueue(pcm,skip*ch);
            count+=block.filled;
            next=block.b;block=null;
        }
    }

    private void enqueue(short[] pcm,int at)throws IOException{
        while(at<pcm.length){
            int n;
            synchronized(this){
                if(cancelled())throw new CancellationException();
                n=sink.write(pcm,at,pcm.length-at,AudioTrack.WRITE_NON_BLOCKING);
            }
            if(n<0)throw new IOException("stream write "+n);
            if(n==0){android.os.SystemClock.sleep(10);continue;}
            at+=n;queued+=n/channels;
            if(!posted&&queued>=hz/3){
                posted=true;
                owner.h.post(()->{
                    if(cancelled())return;
                    try{
                        track=sink;
                        track.addOnRoutingChangedListener(router->{if(owner.loop==this)owner.updateRoute();},owner.h);
                        owner.runBuffer(false);owner.publish();owner.signal();
                    }catch(RuntimeException problem){owner.fallbackLoop();}
                });
            }
        }
    }
    @Override synchronized void close(){
        closed=true;
        if(sink!=null){
            if(sink.getPlayState()==AudioTrack.PLAYSTATE_PLAYING)sink.pause();
            sink.flush();sink.release();sink=null;
        }
        track=null;
    }
}
