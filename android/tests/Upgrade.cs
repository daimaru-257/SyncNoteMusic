using System;
using System.Windows.Forms;
using System.IO;
using System.IO.Compression;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// Run the two shipped web UIs on the same origin with an isolated test profile.
class Upgrade : Form {
    readonly WebView2 view = new WebView2 { Dock=DockStyle.Fill };
    readonly Timer timer = new Timer { Interval=60000 };
    readonly string root = Path.Combine(Environment.CurrentDirectory, Guid.NewGuid().ToString("N"));
    static string[] args;
    [STAThread] static int Main(string[] input){
        args=input; Environment.ExitCode=2;
        Application.Run(new Upgrade());
        return Environment.ExitCode;
    }
    Upgrade(){
        Opacity=0;ShowInTaskbar=false;Controls.Add(view);
        timer.Tick+=(s,e)=>{Console.WriteLine("FAIL timed out");Close();};timer.Start();
    }
    void Extract(string apk,string name){
        string folder=Path.Combine(root,name);Directory.CreateDirectory(folder);
        using(var zip=ZipFile.OpenRead(apk)){
            foreach(var entry in zip.Entries){
                if(entry.FullName!="assets/"+entry.Name)continue;
                if(entry.Name.EndsWith(".js")||entry.Name.EndsWith(".css")||entry.Name=="index.html"||entry.Name=="albums.png")
                    entry.ExtractToFile(Path.Combine(folder,entry.Name));
            }
        }
    }
    protected override async void OnShown(EventArgs e){
        base.OnShown(e);
        try{
            Extract(args[0],"old");Extract(args[1],"new");
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(root,"profile"));
            await view.EnsureCoreWebView2Async(env);
            var w=view.CoreWebView2;
            w.SetVirtualHostNameToFolderMapping("syncnote.invalid",root,CoreWebView2HostResourceAccessKind.Allow);
            await w.AddScriptToExecuteOnDocumentCreatedAsync(File.ReadAllText(args[2]));
            w.WebMessageReceived+=(sender,a)=>{
                var msg=a.TryGetWebMessageAsString();Console.WriteLine(msg);
                if(msg.StartsWith("FAIL")){Environment.ExitCode=1;Close();}
                if(msg=="done"){Environment.ExitCode=0;Close();}
            };
            w.Navigate("https://syncnote.invalid/old/index.html");
        }catch(Exception ex){Console.WriteLine("FAIL "+ex.Message);Close();}
    }
}
