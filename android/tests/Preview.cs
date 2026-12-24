using System;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.IO;
using System.Drawing;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
class Preview:Form{
 WebView2 browser=new WebView2{Dock=DockStyle.Fill};
 Timer limit=new Timer{Interval=65000};
 [STAThread]static int Main(){
  Environment.ExitCode=2;Application.EnableVisualStyles();
  Application.Run(new Preview());return Environment.ExitCode;
 }
 Preview(){ClientSize=new Size(412,860);Controls.Add(browser);Opacity=0;ShowInTaskbar=false;limit.Tick+=(s,e)=>{Console.Error.WriteLine("Timeout");Close();};limit.Start();}
 protected override async void OnShown(EventArgs e){
  base.OnShown(e);
  try{
   var env=await CoreWebView2Environment.CreateAsync(null,Path.GetFullPath("profile"),new CoreWebView2EnvironmentOptions("--force-device-scale-factor=1"));
   await browser.EnsureCoreWebView2Async(env);
   browser.ZoomFactor=1;
   var w=browser.CoreWebView2;
   w.SetVirtualHostNameToFolderMapping("syncnote.invalid",Path.GetFullPath("../../app/src/main/assets"),CoreWebView2HostResourceAccessKind.Allow);
   await w.AddScriptToExecuteOnDocumentCreatedAsync(File.ReadAllText("../../tests/bridge.js"));
   w.WebMessageReceived+=async(s,a)=>{
    var msg=a.TryGetWebMessageAsString();Console.WriteLine(msg);
    if(msg.StartsWith("FAIL")){Environment.ExitCode=1;Close();return;}
    if(msg=="done"){Environment.ExitCode=0;Close();return;}
    if(msg.StartsWith("snap ")){
     string name=msg.Substring(5);
     ClientSize=name=="split"?new Size(1280,746):(name=="compact"||name=="shortLyrics")?new Size(320,568):(name=="landscape"||name=="wideLyrics")?new Size(780,360):new Size(412,860);
     await Task.Delay(430);
     using(var f=File.Create(name+".png"))await w.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
     await w.ExecuteScriptAsync("window.nextScreen()");
    }
   };
   w.Navigate("https://syncnote.invalid/index.html");
  }catch(Exception ex){Console.Error.WriteLine(ex);Close();}
 }
}
