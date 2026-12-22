using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using System.Web.Script.Serialization;

// Keep file indexing and cache replacement independent of WebView and the window event loop.
internal static class Catalog40{
 internal static Dictionary<string,Song> Load(Sources snapshot,Func<string,IEnumerable<string>> under,
  Action<Sources,Dictionary<string,Song>,Dictionary<string,TagIndex>> reconcile,string home,bool test){
  var map=new Dictionary<string,Song>();
  var cache=new Dictionary<string,TagIndex>();
  var codec=new JavaScriptSerializer{MaxJsonLength=Int32.MaxValue};
  string index=Path.Combine(home,"tags-v31.json");
  try{if(File.Exists(index))cache=codec.Deserialize<Dictionary<string,TagIndex>>(File.ReadAllText(index))??cache;
      else{
       string legacy=Path.Combine(home,"tags-v2.json");
       if(File.Exists(legacy)){
        cache=codec.Deserialize<Dictionary<string,TagIndex>>(File.ReadAllText(legacy))??cache;
        foreach(var entry in cache.Values)if(entry!=null)entry.stamp=null;
       }
      }}catch{}
  int hits=0;
  foreach(string file in snapshot.files.Concat(snapshot.roots.SelectMany(under)).Distinct(StringComparer.OrdinalIgnoreCase)){
      try{if(File.Exists(file)){Song item=new Song(file,snapshot,cache);map[item.id]=item;
          TagIndex old;if(cache.TryGetValue(item.id,out old)&&old!=null&&old.stamp==item.tags.stamp)hits++;}}catch{}
  }
  if(test)Console.WriteLine("Index hits: "+hits+"/"+map.Count);
  reconcile(snapshot,map,cache);
  if(hits!=map.Count||cache.Count!=map.Count||map.Values.Any(t=>cache[t.id].path35!=t.path)){
     try{
       var temp=index+Guid.NewGuid().ToString("N")+".tmp";
       File.WriteAllText(temp,codec.Serialize(map.ToDictionary(pair=>pair.Key,pair=>pair.Value.tags)),new UTF8Encoding(false));
       if(File.Exists(index))File.Replace(temp,index,null);else File.Move(temp,index);
     }catch{}
  }
  return map;
 }
}
