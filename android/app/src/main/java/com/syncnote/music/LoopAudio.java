package com.syncnote.music;

import java.util.concurrent.CancellationException;
import java.util.function.BooleanSupplier;

/** Offline time scaling for a bounded region. All offsets below are frames, not samples. */
final class LoopAudio {
    private LoopAudio(){}

    // WSOLA: regular output hops, source offsets chosen by waveform similarity.
    // Use one offset and one complementary window for both channels.
    static short[] render(short[] src,int channels,int hz,float rate,BooleanSupplier cancelled){
        if(!Float.isFinite(rate)||rate<0.5f||rate>2f)throw new IllegalArgumentException("rate");
        int n=src.length/channels, length=(int)Math.round(n/(double)rate);
        return part(src,channels,hz,length,true,true,cancelled);
    }

    // Each block keeps its first and last grain aligned with the original.
    // Only the two real loop endpoints have an envelope.
    static short[] part(short[] src,int channels,int hz,int length,boolean first,boolean last,BooleanSupplier cancelled){
        int n=src.length/channels;
        if(cancelled.getAsBoolean())throw new CancellationException();
        short[] dst=src;
        if(length!=n){
            dst=new short[length*channels];
            int hop=hz/50, grain=hop*2, radius=hz/100;
            if(Math.min(n,length)<grain)throw new IllegalArgumentException("interval");
            System.arraycopy(src,0,dst,0,grain*channels);
            int steps=(length-grain+hop-1)/hop,filled=grain;
            for(int k=1;k<=steps;k++){
                if(cancelled.getAsBoolean())throw new CancellationException();
                int out=(int)((long)(length-grain)*k/steps);
                int target=(int)((long)(n-grain)*k/steps);
                int overlap=filled-out;
                int in=k==steps?target:match(src,dst,channels,hz,out,target,overlap,n-grain,radius);
                for(int t=0;t<overlap;t++){
                    double w=window(t,overlap);
                    for(int c=0;c<channels;c++){
                        int j=(out+t)*channels+c;
                        dst[j]=(short)Math.round(dst[j]*(1-w)+src[(in+t)*channels+c]*w);
                    }
                }
                System.arraycopy(src,(in+overlap)*channels,dst,filled*channels,(grain-overlap)*channels);
                filled=out+grain;
            }
        }
        // Join at zero with zero slope. No padding, trimming or out-of-range reads.
        int edge=Math.min(length/2,Math.max(2,Math.round(hz*0.002f)));
        for(int t=0;t<edge;t++){
            double w=window(t,edge);
            for(int c=0;c<channels;c++){
                int i=t*channels+c,j=(length-1-t)*channels+c;
                if(first)dst[i]=(short)Math.round(dst[i]*w);
                if(last)dst[j]=(short)Math.round(dst[j]*w);
            }
        }
        return dst;
    }
    private static double window(int t,int length){
        double x=t/(double)(length-1);
        return x*x*(3-2*x);
    }
    private static int match(short[] x,short[] y,int ch,int hz,int out,int target,int count,int max,int radius){
        int best=target,step=Math.max(1,hz/6000);
        // Coarse correlation followed by a sample-accurate local search.
        for(int pass=0;pass<2;pass++){
            int range=pass==0?radius:step;
            int stride=pass==0?step:1;
            int sample=pass==0?Math.max(1,count/64):Math.max(1,count/256);
            int lo=Math.max(0,best-range),hi=Math.min(max,best+range);
            double score=-Double.MAX_VALUE;
            for(int candidate=lo;candidate<=hi;candidate+=stride){
                long xy=0,energy=0;
                for(int t=0;t<count;t+=sample){
                    for(int c=0;c<ch;c++){
                        long a=x[(candidate+t)*ch+c],b=y[(out+t)*ch+c];
                        xy+=a*b;energy+=a*a+b*b;
                    }
                }
                double d=(candidate-target)/(double)radius;
                double sim=2.0*xy/(energy+1)-0.035*d*d;
                if(sim>score){score=sim;best=candidate;}
            }
        }
        return best;
    }
}
