package com.syncnote.music;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.*;
import android.net.Uri;
import android.os.SystemClock;
import java.nio.*;
import java.io.IOException;
import java.util.function.BooleanSupplier;

/** Sample a bounded region, using presentation timestamps so codec pre-roll is excluded. */
class Pcm {
    final int[] peaks;
    long count;
    double sum;
    Pcm(int bins){peaks=new int[bins];}
    void accept(ByteBuffer data, int encoding, int channels, int hz, long pts, long start, long duration)throws IOException{
        int bytes=encoding==AudioFormat.ENCODING_PCM_FLOAT?4:encoding==AudioFormat.ENCODING_PCM_16BIT?2:0;
        if(bytes==0||channels<1||hz<=0)throw new IOException();
        data.order(ByteOrder.LITTLE_ENDIAN);
        long frame=0;
        while(data.remaining()>=bytes*channels){
            long offset=pts-start+(frame++*1000000L)/hz;
            if(offset>=duration)break;
            if(offset<0){data.position(data.position()+channels*bytes);continue;}
            int bin=(int)(offset*peaks.length/duration);
            for(int c=0;c<channels;c++){
                double sample=bytes==4?data.getFloat():data.getShort()/32768.0;
                if(!Double.isFinite(sample))continue;
                if(peaks.length==0)sum+=sample*sample;
                else peaks[bin]=Math.max(peaks[bin],(int)(Math.min(1,Math.abs(sample))*32768));
                count++;
            }
        }
    }
    static Pcm read(Context ctx,Catalog.Song song,long startMs,int durationMs,int bins,BooleanSupplier cancel)throws Exception{
        return decode(ctx,song,startMs,durationMs,new Pcm(bins),cancel);
    }
    static Pcm decode(Context ctx,Catalog.Song song,long startMs,int durationMs,Pcm result,BooleanSupplier cancel)throws Exception{
        MediaExtractor ex=new MediaExtractor();
        MediaCodec codec=null;
        long start=1000L*startMs,span=1000L*durationMs;
        try{
            if(song.uri.isEmpty()){
                try(AssetFileDescriptor fd=ctx.getAssets().openFd("demo"+song.id.substring(1)+".wav")){
                    ex.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
                }
            }else ex.setDataSource(ctx,Uri.parse(song.playbackUri()),null);
            MediaFormat format=null;String mime="";
            for(int i=0;i<ex.getTrackCount();i++){
                MediaFormat f=ex.getTrackFormat(i);String m=f.getString(MediaFormat.KEY_MIME);
                if(m!=null&&m.startsWith("audio/")){ex.selectTrack(i);format=f;mime=m;break;}
            }
            if(format==null||span<=0)throw new IOException();
            boolean streaming=result instanceof StreamLoop;
            ex.seekTo(streaming?Math.max(0,start-300000):start,MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
            boolean raw="audio/raw".equals(mime),eof=false,done=false;
            ByteBuffer buf=raw?ByteBuffer.allocateDirect(524288):null;
            if(!raw){codec=MediaCodec.createDecoderByType(mime);codec.configure(format,null,null,0);codec.start();}
            MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
            long until=SystemClock.elapsedRealtime()+15000;
            MediaFormat pcm=format;
            while(!done){
                if(cancel.getAsBoolean()||SystemClock.elapsedRealtime()>until)throw new IOException();
                int index=-1;long pts;
                if(raw){
                    buf.clear();pts=ex.getSampleTime();
                    if(pts<0||pts>=start+span)break;
                    int n=ex.readSampleData(buf,0);if(n<0)break;
                    buf.position(0);buf.limit(n);ex.advance();
                }else{
                    int input=eof?-1:codec.dequeueInputBuffer(1500);
                    if(input>=0){
                        long time=ex.getSampleTime();
                        int n=time<0||time>=start+span?-1:ex.readSampleData(codec.getInputBuffer(input),0);
                        eof=n<0;
                        codec.queueInputBuffer(input,0,Math.max(0,n),Math.max(0,time),eof?MediaCodec.BUFFER_FLAG_END_OF_STREAM:0);
                        if(!eof)ex.advance();
                    }
                    index=codec.dequeueOutputBuffer(info,2500);
                    if(index==MediaCodec.INFO_OUTPUT_FORMAT_CHANGED)pcm=codec.getOutputFormat();
                    if(index<0)continue;
                    pts=info.presentationTimeUs;buf=codec.getOutputBuffer(index);
                    done=(info.flags&MediaCodec.BUFFER_FLAG_END_OF_STREAM)!=0;
                }
                int encoding=pcm.containsKey(MediaFormat.KEY_PCM_ENCODING)?pcm.getInteger(MediaFormat.KEY_PCM_ENCODING):AudioFormat.ENCODING_PCM_16BIT;
                if(buf!=null)result.accept(buf,encoding,pcm.getInteger(MediaFormat.KEY_CHANNEL_COUNT),pcm.getInteger(MediaFormat.KEY_SAMPLE_RATE),pts,start,span);
                // Streaming waits for bounded sink space. Watch for no progress,
                // rather than expiring during a valid multi-minute pass.
                if(streaming&&buf!=null&&buf.hasRemaining())until=SystemClock.elapsedRealtime()+15000;
                if(index>=0)codec.releaseOutputBuffer(index,false);
            }
            if(result.count==0)throw new IOException();
            return result;
        }finally{if(codec!=null)codec.release();ex.release();}
    }
}
