package com.syncnote.music;

import java.util.Random;

/** Exercise cumulative rounding and both faces of every internal block join. */
public final class LongLoopTest {
    private static long first(long ms,int hz){return (ms*hz+999)/1000;}
    private static void test(int hz,int channels,int ms,float speed){
        int a=7431,b=a+ms,blocks=0;
        long total=0,source=0;
        Random rand=new Random(179);
        for(int at=a;at<b;){
            int end=b-at<2000?b:at+1000;
            int n=(int)(first(end,hz)-first(at,hz));
            long to=Math.round((first(end,hz)-first(a,hz))/(double)speed);
            short[] in=new short[n*channels];
            for(int i=0;i<n;i++){
                short v=(short)(rand.nextInt(50001)-25000);
                in[i*channels]=v;
                if(channels==2)in[2*i+1]=(short)-v;
            }
            short[] out=LoopAudio.part(in.clone(),channels,hz,(int)(to-total),at==a,end==b,()->false);
            if(out.length!=(to-total)*channels)throw new AssertionError("length");
            for(int c=0;c<channels;c++){
                if(out[c]!=(at==a?0:in[c]))throw new AssertionError("start");
                if(out[out.length-1-c]!=(end==b?0:in[in.length-1-c]))throw new AssertionError("end");
            }
            if(speed==1&&at>a&&end<b&&!java.util.Arrays.equals(in,out))throw new AssertionError("interior");
            if(channels==2)for(int i=0;i<out.length;i+=2)
                if(Math.abs(out[i]+out[i+1])>1)throw new AssertionError("stereo");
            source+=n;total+=out.length/channels;at=end;blocks++;
        }
        if(total!=Math.round(source/(double)speed)||blocks!=ms/1000||source!=first(b,hz)-first(a,hz))throw new AssertionError("drift");
        System.out.println("PASS "+hz+"Hz ch="+channels+" length="+ms+" speed="+speed+" blocks="+blocks+" frames="+total);
    }
    public static void main(String[] args){
        for(int ms:new int[]{30001,31999,60000,82043})
            for(float speed:new float[]{0.5f,1,1.25f,1.5f,2})test(22050,1,ms,speed);
        for(float speed:new float[]{0.5f,1,1.17f,1.5f,2})test(48000,2,61127,speed);
        test(96000,2,30001,1.5f);
        test(192000,2,30001,2);
        test(8000,1,600001,1.5f);
    }
}
