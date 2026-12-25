package com.syncnote.music;
import java.util.*;

/** Session-only local recommendations, without duplicating tracks in the queue. */
final class Continuation {
    private final LinkedHashSet<String> pool=new LinkedHashSet<>();
    void reset(List<String> eligible,String current){
        clear();
        List<String> choices=new ArrayList<>(eligible);
        choices.removeAll(Collections.singleton(current));
        if(choices.isEmpty())return;
        Collections.shuffle(choices);
        pool.addAll(choices);
        pool.add(current);
    }
    void clear(){pool.clear();}
    boolean active(){return !pool.isEmpty();}
    String advance(List<String> queue,List<String> linear,String current){
        if(!active())return "";
        Set<String> queued=new HashSet<>(queue);
        String chosen="";
        for(String key:pool)if(!current.equals(key)&&!queued.contains(key)){chosen=key;break;}
        // The oldest eligible track rotates to the end once the pool is exhausted.
        if(chosen.isEmpty())for(String key:queue)if(!current.equals(key)&&pool.contains(key)){chosen=key;break;}
        if(!chosen.isEmpty()){
            queue.remove(chosen);queue.add(chosen);
            if(linear!=null){linear.remove(chosen);linear.add(chosen);}
        }
        return chosen;
    }
}
