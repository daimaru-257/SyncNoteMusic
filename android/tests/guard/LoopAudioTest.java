package com.syncnote.music;
import java.util.concurrent.CancellationException;
import java.nio.file.*;
import java.nio.*;

public final class LoopAudioTest {
    static void check(boolean b,String label){if(!b)throw new AssertionError(label);}
    public static void main(String[] args)throws Exception{
        int cases=0;
        double worst=0;
        for(int hz:new int[]{8000,22050,44100,48000,96000,192000})
        for(int ch:new int[]{1,2})
        for(float rate:new float[]{.5f,.75f,.99f,1f,1.01f,1.25f,1.5f,2f}){
            int size=hz+1;
            short[] a=new short[size*ch];
            for(int i=0;i<size;i++){
                short v=(short)Math.round(16000*Math.cos(2*Math.PI*440*i/hz));
                a[i*ch]=v;if(ch==2)a[i*ch+1]=(short)-v;
            }
            short[] b=LoopAudio.render(a.clone(),ch,hz,rate,()->false);
            int n=b.length/ch;
            check(n==Math.round(size/(double)rate),"length");
            check(b[0]==0&&b[b.length-1]==0,"edge");
            int crossings=0;
            for(int i=1;i<n;i++){
                if(b[i*ch- ch]<=0&&b[i*ch]>0)crossings++;
                if(ch==2)check(Math.abs(b[2*i]+b[2*i+1])<=1,"phase");
                if(rate==1f&&i>hz/400&&i<n-hz/400)check(a[i*ch]==b[i*ch],"unmodified interior");
            }
            double pitch=crossings*(double)hz/n;
            worst=Math.max(worst,Math.abs(pitch-440));
            check(Math.abs(pitch-440)<5,"pitch "+hz+" "+rate+" "+pitch);
            cases++;
        }
        try{LoopAudio.render(new short[22050],1,22050,2f,()->true);throw new AssertionError("cancel");}
        catch(CancellationException expected){}
        System.out.println("PASS tone "+cases+" maxHzError="+worst+" + cancellation");
        if(args.length==0)return;
        ByteBuffer wav=ByteBuffer.wrap(Files.readAllBytes(Paths.get(args[0]))).order(ByteOrder.LITTLE_ENDIAN);
        for(int a:new int[]{28448,28431})for(int ms:new int[]{300,1000})for(float v:new float[]{1,1.25f,1.5f}){
            int start=(a*22050+999)/1000,end=((a+ms)*22050+999)/1000;
            short[] src=new short[end-start];wav.position(44+start*2);wav.asShortBuffer().get(src);
            int step=Math.abs(src[src.length-1]-src[0]);
            short[] out=LoopAudio.render(src,1,22050,v,()->false);
            int z=0,longest=0,peak=0;
            for(int k=0;k<out.length;k++){
                z=Math.abs(out[k])<33?z+1:0;longest=Math.max(z,longest);
                peak=Math.max(peak,Math.abs(out[k]));
            }
            check(peak>2000&&longest<220&&out[0]==out[out.length-1]&&out[0]==0,"audio");
            System.out.println("PASS demo "+a+" +"+ms+" x"+v+" frames="+out.length+" jump="+step+"->0 quiet="+longest);
        }
    }
}
