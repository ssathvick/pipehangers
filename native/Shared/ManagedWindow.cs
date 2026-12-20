using System;
using System.Linq;
using System.Drawing;
using System.Windows.Forms;
using System.Threading.Tasks;

namespace PHS.PlantLink
{
    public sealed class ManagedWindow:Form
    {
        readonly Func<string,IAssemblyStore> open;
        readonly Func<bool> idle;
        readonly Timer timer=new Timer{Interval=4000};
        readonly Cloud cloud=new Cloud(true);
        readonly Button fetch=Button("Fetch project"),start=Button("Start managed sync"),stop=Button("Disconnect"),
            export=Button("Export 3D"),copy=Button("Copy support"),resize=Button("Resize"),remove=Button("Remove");
        readonly Label info=TextLine("Enter the code in PHS Link in Draw or CAD. Use a saved test model."),
            status=TextLine("Only the linked project's supported components will be managed.");
        readonly CheckBox attach=new CheckBox{Text="Connect verified pipe attachments to matching native pipes",AutoSize=true,Enabled=false};
        readonly CheckBox erase=new CheckBox{Text="Follow removals of managed supports",AutoSize=true},
            save=new CheckBox{Text="Save the native project automatically",AutoSize=true};
        readonly NumericUpDown e=Number(false),n=Number(false),u=Number(false),w=Number(true),h=Number(true),d=Number(true);
        readonly ComboBox list=new ComboBox{Width=530,DropDownStyle=ComboBoxStyle.DropDownList};
        Revision initial;
        IAssemblyStore store;
        ManagedSync sync;
        bool busy,closed,failed;
        static Button Button(string title){return new Button{Text=title,AutoSize=true,FlatStyle=FlatStyle.Flat,Padding=new Padding(5,3,5,3)};}
        static Label TextLine(string line){return new Label{Text=line,AutoSize=true,MaximumSize=new Size(545,0),Margin=new Padding(4,6,4,6)};}
        static NumericUpDown Number(bool size){return new NumericUpDown{Width=128,DecimalPlaces=3,Minimum=size?0.001M:-10000000M,Maximum=10000000M};}
        bool Confirm(string prompt){
            return MessageBox.Show(this,prompt,"Confirm managed support changes",MessageBoxButtons.YesNo,
                MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)==DialogResult.Yes;
        }
        public ManagedWindow(string title,Func<string,IAssemblyStore> create,Func<bool> ready){
            open=create;idle=ready;Text="Managed supports / "+title;Font=new Font("Segoe UI",10);
            ClientSize=new Size(610,704);BackColor=Color.White;ForeColor=Color.FromArgb(16,48,72);
            var flow=new FlowLayoutPanel{Dock=DockStyle.Fill,AutoScroll=true,FlowDirection=FlowDirection.TopDown,WrapContents=false,Padding=new Padding(15)};
            Controls.Add(flow);
            Action<Control[]> row=items=>{
                var group=new FlowLayoutPanel{AutoSize=true,WrapContents=false};
                group.Controls.AddRange(items);flow.Controls.Add(group);
            };
            flow.Controls.Add(new Label{Text="PHS    /    Managed supports     ·     Pilot",Font=new Font(Font,FontStyle.Bold),BackColor=ForeColor,ForeColor=Color.White,
                Width=550,Height=40,TextAlign=ContentAlignment.MiddleLeft,Padding=new Padding(10,0,0,0)});
            row(new Control[]{new TextBox{ReadOnly=true,Width=294,Text=cloud.Code},fetch,stop});
            flow.Controls.Add(info);
            flow.Controls.Add(TextLine("Drawing origin in native mm   /   East, north, up   ·   aligned axes"));
            row(new Control[]{e,n,u});
            flow.Controls.Add(erase);flow.Controls.Add(save);flow.Controls.Add(attach);
            flow.Controls.Add(TextLine("Creates coordination supports at their drawing offsets. Confirm units, size and destination. A native save may include unrelated changes."));
            flow.Controls.Add(start);
            flow.Controls.Add(TextLine("Managed parts   /   Width, height, depth in mm"));
            flow.Controls.Add(list);
            row(new Control[]{w,h,d});row(new Control[]{resize,copy,remove,export});
            flow.Controls.Add(status);
            flow.Controls.Add(TextLine("Copy adds one support to the right with 25 mm clearance. Review specifications, host constraints and BOM before issuing."));
            stop.Click+=(o,args)=>Close();
            fetch.Click+=async(o,args)=>await Run(async()=>{
                var result=await cloud.Exchange(0,null);
                if(closed)return;
                var model=open(result.project);
                var count=model.Read().Length;
                store=model;initial=result;
                info.Text=result.tag+"   /   v"+result.revision+"   /   "+result.project+"\n"+model.Destination;
                status.Text=result.parts.Count(Dimensions.Eligible)+" eligible, "+result.parts.Count(p=>Dimensions.Eligible(p)&&Geometry.Available(p))+" detailed, "+count+" present. "+(store is AssemblyStore&&((AssemblyStore)store).SupportsPipeConnections?"Review the drawing origin.":"Native pipe and mesh profiles required for connection.");
            },false);
            start.Click+=async(o,args)=>{
                if(!Confirm(info.Text+"\n\nStart automatic creation and resizing for "+initial.parts.Count(Dimensions.Eligible)+" supports?\n"+
                    (erase.Checked?"Allow deletion of managed supports.":"Removals stop the link.")+"\n"+
                    (attach.Checked?"Connect only to one matching pipe. Check insulation, travel and clearances.\n":"")+
                    (save.Checked?"Save the native project including other pending work.":"Save the native project manually.")))return;
                sync=new ManagedSync(cloud,initial,store,new Point((double)e.Value,(double)n.Value,(double)u.Value),erase.Checked,save.Checked,attach.Checked);
                await Run(()=>Tick(null),true);
            };
            export.Click+=async(o,args)=>await Run(()=>{
                using(var dialog=new SaveFileDialog{FileName="PHS-assembly.obj",Filter="Wavefront OBJ (*.obj)|*.obj",OverwritePrompt=false}){
                    if(dialog.ShowDialog(this)==DialogResult.OK){
                        var items=store.Read();
                        Geometry.WriteObj(dialog.FileName,items);
                        status.Text="Exported "+items.Count(m=>Geometry.Available(m.Value))+" of "+items.Length+" supports in mm. Envelope-only parts omitted.";
                    }
                }
                return Task.FromResult(true);
            },false);
            list.SelectedIndexChanged+=(o,args)=>DisplaySize();
            resize.Click+=async(o,args)=>await Edit("update");
            copy.Click+=async(o,args)=>await Edit("copy");
            remove.Click+=async(o,args)=>await Edit("remove");
            timer.Tick+=async(o,args)=>{if(!busy&&!closed&&sync!=null&&sync.Live)await Run(()=>idle()?Tick(null):WaitForHost(),true);};
            FormClosed+=async(o,args)=>{closed=true;timer.Dispose();if(sync!=null)sync.Stop();try{await cloud.Stop();}catch{cloud.Dispose();}};
            State();
        }
        Task WaitForHost(){status.Text="Waiting for the original model and an idle host.";return Task.FromResult(false);}
        void State(){
            bool live=sync!=null&&sync.Live&&!busy;
            fetch.Enabled=initial==null&&!busy&&!failed;
            e.Enabled=n.Enabled=u.Enabled=erase.Enabled=save.Enabled=sync==null&&!busy;
            export.Enabled=live&&list.Items.Count>0;
            attach.Enabled=sync==null&&!busy&&store is AssemblyStore&&((AssemblyStore)store).SupportsPipeConnections;
            start.Enabled=initial!=null&&sync==null&&!busy&&!failed;
            list.Enabled=live&&list.Items.Count>0;
            var current=list.SelectedItem as Component;
            copy.Enabled=list.Enabled&&current!=null&&!sync.Connected(current.uid);
            w.Enabled=h.Enabled=d.Enabled=resize.Enabled=copy.Enabled&&!Geometry.FixedBody(current);
            remove.Enabled=copy.Enabled&&erase.Checked;
        }
        void DisplaySize(){
            var item=list.SelectedItem as Component;
            if(item==null)return;
            w.Value=(decimal)item.width;h.Value=(decimal)item.height;d.Value=(decimal)item.depth;
            State();
        }
        async Task Edit(string action){
            var part=list.SelectedItem as Component;
            if(part==null||!sync.Live)return;
            timer.Stop();
            if(action=="remove"&&!Confirm("Remove "+part+" from this cloud revision and the managed model?")){timer.Start();return;}
            await Run(()=>Tick(sync.Panel(action,part.uid,(double)w.Value,(double)h.Value,(double)d.Value)),true);
        }
        async Task Tick(Operation edit){
            if(!idle())throw new InvalidOperationException("Finish the native command first.");
            int revision=sync.Current.revision;
            var result=await sync.Tick(edit);
            if(closed)return;
            if(list.Items.Count==0||sync.Current.revision!=revision){
                var selected=list.SelectedItem as Component;
                list.Items.Clear();
                list.Items.AddRange(sync.Current.parts.Where(Dimensions.Eligible).Cast<object>().ToArray());
                if(list.Items.Count>0)list.SelectedIndex=Math.Max(0,list.Items.Cast<Component>().ToList().FindIndex(p=>selected!=null&&selected.uid==p.uid));
            }
            info.Text=sync.Current.tag+"   /   v"+sync.Current.revision+"   /   "+sync.Current.project+"\n"+store.Destination;
            status.Text=result+"   /   "+list.Items.Count+" supports   /   "+sync.ConnectionCount+" pipe links   /   "+DateTime.Now.ToLongTimeString();
            timer.Start();
        }
        async Task Run(Func<Task> fn,bool critical){
            if(busy||closed)return;
            busy=true;State();
            try{await fn();}
            catch(Exception ex){
                if(closed)return;
                if(critical){timer.Stop();failed=true;sync.Stop();}
                status.Text=(critical?"Stopped. Inspect both versions before reconnecting. ":"")+ex.GetBaseException().Message;
            }finally{busy=false;if(!closed)State();}
        }
    }
}
