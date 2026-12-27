package com.syncnote.music;

import android.media.*;
import java.io.IOException;
import java.nio.*;
import java.util.concurrent.*;

/** Decode [A,B) once. The mixer can wrap without a Java callback or a decoder seek. */
class LoopBuffer extends Pcm {
    static final ExecutorService WORK=Executors.newSingleThreadExecutor();
    static final int STATIC_MS=30000, MAX_SAMPLES=4*1024*1024;
    final int a,b;
    final float rate;
    int hz,channels,frames,filled;
    short[] samples;
    AudioTrack track;
    int offset;
    long cycles;
    private long epoch,last;
    LoopBuffer(int start,int end,float speed){super(0);a=start;b=end;rate=speed;}

    @Override void accept(ByteBuffer data,int encoding,int ch,int rate,long pts,long start,long span)throws IOException{
        boolean floats=encoding==AudioFormat.ENCODING_PCM_FLOAT;
        if((!floats&&encoding!=AudioFormat.ENCODING_PCM_16BIT)||ch<1||ch>2||rate<8000||rate>192000)throw new IOException("PCM format");
        if(samples==null){
            channels=ch;hz=rate;
            // Use the half-open interval on the source sample grid.
            frames=(int)(first(b,hz)-first(a,hz));
            if(frames<=0||(long)frames*ch>MAX_SAMPLES)throw new IOException("PCM size");
            samples=new short[frames*ch];
        }
        if(rate!=hz||ch!=channels)throw new IOException("PCM format changed");
        int bytes=floats?4:2;
        long at=Math.round(pts*hz/1_000_000.0)-first(a,hz);
        long skip=Math.max(0,filled-at);
        int available=data.remaining()/(bytes*ch);
        if(skip>=available||filled==frames)return;
        if(at>filled+1)throw new IOException("PCM gap");
        data.order(ByteOrder.LITTLE_ENDIAN);
        data.position(data.position()+(int)skip*bytes*ch);
        int n=Math.min(frames-filled,available-(int)skip);
        int begin=filled*ch,end=begin+n*ch;
        if(floats){
            for(int i=begin;i<end;i++)samples[i]=(short)Math.max(-32768,Math.min(32767,Math.round(data.getFloat()*32768f)));
        }else data.asShortBuffer().get(samples,begin,n*ch);
        filled+=n;count=filled;
    }
    static long first(int ms,int hz){return (ms*(long)hz+999)/1000;}

    void render(java.util.function.BooleanSupplier cancelled){
        if(filled!=frames||frames==0)throw new IllegalStateException("incomplete audio");
        samples=LoopAudio.render(samples,channels,hz,rate,cancelled);
        frames=samples.length/channels;
    }
    void prepare(AudioAttributes attrs,int session){
        AudioFormat format=new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(hz).setChannelMask(channels==1?AudioFormat.CHANNEL_OUT_MONO:AudioFormat.CHANNEL_OUT_STEREO).build();
        track=new AudioTrack.Builder().setAudioAttributes(attrs).setAudioFormat(format)
            .setSessionId(session).setBufferSizeInBytes(samples.length*2).setTransferMode(AudioTrack.MODE_STATIC).build();
        if(track.write(samples,0,samples.length)!=samples.length)throw new IllegalStateException("short write");
        samples=null;
    }
    void reset(int ms,boolean repeat){
        resetFrame((int)Math.max(0,Math.min(frames-1,((ms-(long)a)*frames+(b-a)-1)/(b-a))),repeat);
    }
    // A paused AudioTrack may still advance by one mixer burst. Freeze the
    // frame, not rounded milliseconds, for the session, UI, exit and resume.
    private int pausedFrame=-1;
    private boolean looping;
    void pause(){
        if(track.getPlayState()!=AudioTrack.PLAYSTATE_PLAYING)return;
        int at=(int)(head()%frames);
        track.pause();
        pausedFrame=at;
    }
    private void resetFrame(int at,boolean repeat){
        track.stop();
        offset=at;looping=repeat;pausedFrame=-1;
        if(track.setLoopPoints(0,frames,repeat?-1:0)!=AudioTrack.SUCCESS||
           track.setPlaybackHeadPosition(offset)!=AudioTrack.SUCCESS)throw new IllegalStateException("loop points");
        epoch=last=cycles=0;
    }
    void play(){
        if(pausedFrame>=0)resetFrame(pausedFrame,looping);
        track.play();
    }
    // Android's frame counter is unsigned and keeps increasing across wraps.
    long frameCount(){return frames;}
    long head(){
        long raw=Integer.toUnsignedLong(track.getPlaybackHeadPosition());
        if(raw<last&&last-raw>0x80000000L)epoch+=0x100000000L;
        last=raw;
        return epoch+raw+offset;
    }
    int position(){
        long at=pausedFrame>=0?pausedFrame:head()%frames;
        return a+(int)(at*(b-a)/frames);
    }
    void close(){if(track!=null){track.release();track=null;}samples=null;}
}
