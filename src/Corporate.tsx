import {Documentation} from './Guide'
import {useCatalog} from './publicCatalog'
import publicationTitles from './publicationTitles.json'
import {useState,useRef,type ReactNode} from 'react'
import {BookOpen,Box,ChevronLeft,ChevronRight,Rotate3D,Factory,UsersRound,BriefcaseBusiness,Award,Mail,Phone,MapPin,Download,FileText,SlidersHorizontal,Search,X,PenTool,DraftingCompass,Play,Pause,Maximize2,ZoomIn,ExternalLink,Check,Copy} from 'lucide-react'
import {categories,documents,pdf,type Product} from './catalog'
import {sections,downloads,familySlugs,demos,mainLinks,techLinks,fileLinks,contactLinks} from './navigation'
import company from './company.json'
import Viewer from './Interactive'
import {Applications,Showroom} from './Showroom'

type Open=(p:Product)=>void
const photo=(id:string)=>'/company/'+(id.endsWith('.jpg')?id:id+'.jpg')
const family=[
 ['Variable hangers & supports','A helical spring carries the load as a pipe rises or falls. The supporting force changes with the spring’s compression.','PHS offers five travel ranges of 35, 70, 140, 210 and 280 mm. Compact suspended and base-mounted designs suit tight spaces in refineries, power stations and offshore installations.','The published range covers 3 to 24,000 kg, with high-load designs up to 40,000 kg per support point. Coating options include zinc silicate, epoxy and hot-dip galvanizing.','variable-spring-hanger1'],
 ['Constant hangers & supports','A bell crank balances the changing force of a helical spring to keep the support load nearly constant as the pipe moves.','Choose a horizontal, vertical or base-mounted arrangement to suit the space around the pipe and the available structural steel.','PHS lists frame sizes 1–8, loads up to 35,000 kg and movement up to 750 mm. Check the load and travel combination on the chart for the selected model.','constant-load-hanger-1'],
 ['Rigid struts','A rigid strut transfers tension and compression along its axis between the pipe and the supporting structure.','Relief valve discharge, seismic motion, water hammer and two-phase flow can cause transient loads. Strut length, pin size and connection details affect the choice of restraint.','Review the pin-to-pin distance, load direction and structural attachment together. For applications that need slow thermal movement, see hydraulic snubbers.','Rigid-Struts1'],
 ['Pipe clamps','Clamps connect horizontal pipes and vertical risers to the rest of the support assembly.','The range includes two-bolt and three-bolt clamps, riser clamps, U-bolts, hold-downs and clamp bases. Match the pipe diameter, insulation clearance and load group.','PHS lists clamp sizes from 15 NB to 1000 NB across its range, with carbon steel, alloy steels including P11, P22 and P91, and stainless steel options. Confirm service temperature and material for each part.','pipe-clamp'],
 ['Ancillaries','Rods, clevises and structural attachments connect each part of a hanger assembly, from the pipe clamp to the supporting steel.','PHS groups components by load to help engineers select compatible attachments. The range includes turnbuckles, spherical washers, couplers, forged eye nuts and pipe shoes.','Threaded hardware spans M8 to M100 across the range. Check the load group, thread, material and available engagement at each connection.','Ancillaries2'],
 ['Hydraulic snubbers','A hydraulic snubber lets a pipe move slowly as it heats and cools. A sudden impulse activates the restraint.','Seismic motion, turbine trips and relief valve closure are examples of events that can cause rapid displacement. The pressurized design permits different mounting orientations.','The relative piston rod positions indicate the fluid level. Ask PHS to confirm snubber capacity, stroke, mounting and operating limits. The dynamic restraints catalog also covers matching clamps.','snubbers'],
 ['Slide bearings','Sliding surfaces let pipework move horizontally and laterally while carrying its vertical load.','PTFE, filled PTFE or graphite pads slide against a mirror-polished stainless steel plate. An upper plate covers the bearing as the pipe moves.','Review the travel in both axes, bearing pressure, temperature and the supporting steel. Sealed versions help keep dust away from the sliding surface.','Slide-Bearings1'],
 ['Cryogenic supports','Cold pipe shoes and trunnions combine load support with thermal isolation in LNG, petrochemical and industrial gas plants.','High-density polyurethane foam separates cold pipework from the supporting steel. Guided and anti-lift variants control which directions of movement are allowed.','Provide the operating temperature, insulation thickness, pipe size and loads in each direction. PHS reviews thermal contraction, clamp forces and the support arrangement.','cryogenics1']
]
function Kicker({children}:{children:ReactNode}){return <div className="kicker">{children}</div>}
function Numbers(){
 return <section className="numbers" aria-label="PHS at a glance"><div className="frame">
 {([[Award,'40+','Years of experience'],[BriefcaseBusiness,'10,000','Projects completed'],[UsersRound,'400','Clients served'],[Factory,'2','Manufacturing sites']] as const).map(([Icon,value,label])=>
 <div key={value}><Icon/><div><strong>{value}</strong><span>{label}</span></div></div>)}
 </div></section>
}
function Showcase({ids,open}:{ids:string[],open:Open}){
 const [index,select]=useState(0),[still,pause]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
 const {items,byId}=useCatalog()
 const published=ids.filter(id=>byId.has(id))
 const options=published.length?published:items.map(p=>p.id)
 const multiple=options.length>1
 const current=byId.get(options[index%options.length])
 if(!current)return <div className="display3d"/>
 function advance(delta:number){select((index+delta+options.length)%options.length);pause(matchMedia('(prefers-reduced-motion: reduce)').matches)}
 return <section className="display3d" aria-label="Interactive product showcase">
  <div className="orbit" aria-hidden="true"><div/><i/><b/></div>
  <div className="demoModel">
   <Viewer key={current.id} p={current} showcase paused={still} onInteract={()=>pause(true)} onOpen={()=>open(current)}/>
  </div>
  <div className="democontrols">
   <button type="button" aria-label={still?'Resume motion':'Pause motion'} title={still?'Resume motion':'Pause motion'} onClick={()=>pause(!still)}>{still?<Play/>:<Pause/>}</button>
   <button type="button" aria-label="Inspect 3D model" title="Inspect 3D model" onClick={()=>open(current)}><Maximize2/></button>
  </div>
  <div className="modelstep">
   {multiple&&<button className="round" aria-label="Previous model" onClick={()=>advance(-1)}><ChevronLeft/></button>}
   <div aria-live="polite"><button onClick={()=>open(current)}>{current.name}</button><span><Rotate3D/> Drag to rotate</span></div>
   {multiple&&<button className="round" aria-label="Next model" onClick={()=>advance(1)}><ChevronRight/></button>}
  </div>
 </section>
}
function Banner({label,title,summary,children,ids,open,home=false}:{label:string,title:ReactNode,summary:string,children?:ReactNode,ids:string[],open:Open,home?:boolean}){
 return <section className={'exhibit'+(home?' landing':'')}><div className="frame">
 <div className="statement"><Kicker>{label}</Kicker><h1>{title}</h1><p>{summary}</p>
 {children&&<div className="calls">{children}</div>}</div>
 <Showcase ids={ids} open={open}/>
 </div></section>
}
function Range({open}:{open:Open}){
 const track=useRef<HTMLDivElement>(null)
 const {items,byId}=useCatalog()
 const featured=demos.map((id,i)=>{const p=byId.get(id);return p?.cat===i?p:items.find(x=>x.cat===i)})
 function move(dir:number){
  if(!track.current||track.current.children.length<2)return
  const el=track.current!,step=el.children[1].getBoundingClientRect().left-el.children[0].getBoundingClientRect().left
  let dest=el.scrollLeft+step*dir
  if(dir>0&&el.scrollLeft+el.clientWidth>=el.scrollWidth-3)dest=0
  if(dir<0&&el.scrollLeft<3)dest=el.scrollWidth
  el.scrollTo({left:dest,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 return <section className="frame area tech"><div className="sectionhead"><div><Kicker>Our products</Kicker><h2>Pipe support technologies</h2></div>
 <div className="steps"><button className="round" aria-label="Previous product family" onClick={()=>move(-1)}><ChevronLeft/></button><button className="round" aria-label="Next product family" onClick={()=>move(1)}><ChevronRight/></button></div></div>
 <div ref={track} className="range">{featured.map((p,i)=>p&&<article key={p.id}>
  <div className="tileModel"><Viewer p={p} small onOpen={()=>open(p)}/></div>
  <a href={'#'+familySlugs[i]}><h3>{family[i][0]}</h3><p>{family[i][1]}</p><span>Explore range</span></a>
 </article>)}</div>
 </section>
}
const software=[
 {title:'PHS Draw',id:'draw',icon:PenTool,desc:'Enter the load, travel and pipe size to lay out a hanger assembly. Review dimensions, print drawings and export the bill of materials.',details:[
 'Organize supports by client, project, pipe system and tag. Use a standard assembly as a starting point or change the component arrangement.',
 'Enter pipe diameter, insulation, temperature, span, movement and hydrotest conditions. Review angulation and hydro load warnings before issuing a drawing.',
 'Export the layout as PDF or DXF. Add unit prices and export the bill of materials to Excel or text.'
 ]},
 {title:'PHS CAD',id:'cad',icon:DraftingCompass,desc:'Build a support from catalog parts and structural steel. Inspect the model in 3D and synchronize linked components with AutoCAD.',details:[
 'Select a support size, add auxiliary steel and position ancillary parts using connection points. Review the plan, side view and elevation.',
 'Set the grid reference and north direction, customize the drawing frame and preview an A4 sheet. Export the drawing at 1:1 in millimetres.',
 'Adding a part updates the bill of materials. Edit grades and prices, group and sort the rows, then export to Excel. Use PHS Link for two-way model changes and local DWG saves in AutoCAD 2026.'
 ]}
]
function Tools(){return <section className="software"><div className="frame area">
 <Kicker>Engineering</Kicker><h2>Design a hanger assembly</h2>
 <div className="toolpair">{software.map(s=><article key={s.id}><s.icon/><div><h3>{s.title}</h3><p>{s.desc}</p>
 <div className="calls"><a className="solid" href={'#'+s.id}>Open {s.title}</a><a href={'#phs-'+s.id}>Features</a></div></div></article>)}</div></div></section>}
function Strip({image,kicker,title,body,children}:{image:string,kicker:string,title:string,body:string,children?:ReactNode}){
 return <section className="frame area split"><img src={image} loading="lazy" alt={title}/><div><Kicker>{kicker}</Kicker><h2>{title}</h2><p>{body}</p>{children}</div></section>
}
function Profile(){return <Strip image="/factory/media/grinding.webp" kicker="About us" title="Manufacturing in Tamil Nadu" body="PHS designs and manufactures pipe supports in Chennai and Thanjavur. Our teams cut and weld steel, assemble spring units and inspect finished supports for projects in India and overseas.">
 <div className="textlinks">{mainLinks.slice(0,5).map(([id,t])=><a key={id} href={'#'+id}>{t}</a>)}<a href="#iso-certificate">ISO certificates</a></div></Strip>}
function Visit(){return <section className="service"><div className="frame"><div><Kicker>Site services</Kicker><h2>Support throughout plant life</h2><p>We survey existing supports, inspect new installations before commissioning and train maintenance teams.</p></div><div className="calls"><a className="solid" href="#services">Site inspections</a><a className="ghost" href="#contact">Contact us</a></div></div></section>}
const order=['VS','H1','CGS-A','PA2','RS','HS','SL07','UA2','VSF']
function Home({open}:{open:Open}){
 return <><Showroom open={open}/><Range open={open}/><Applications open={open}/><Tools/><Numbers/><Profile/><Visit/></>
}
function Family({i,open}:{i:number,open:Open}){
 const {items,status}=useCatalog()
 const [title,summary,detail,scope,img]=family[i],group=items.filter(v=>v.cat===i),p=group.find(x=>x.id===demos[i])||group[0]
 if(!p)return <section className="frame area"><Kicker>Product range</Kicker><h1>{title}</h1><p>{status==='loading'?'Loading catalog…':'No published models are available in this range.'}</p><div className="calls"><a className="solid" href="#catalog">All products</a></div></section>
 return <><Banner label="Product range" title={title} summary={summary} open={open} ids={[p.id,...group.filter(item=>item.id!==p.id).map(item=>item.id)]}>
 <a className="solid" href={'#catalog/'+familySlugs[i]}><BookOpen/>Browse catalog</a>
 {p.hasReference&&<a className="ghost" href={pdf(p.book)} download><Download/>Catalog PDF</a>}</Banner>
 <Strip image={photo(img)} kicker={categories[i]} title="Design & application" body={detail}><p>{scope}</p>
 <div className="calls"><a className="solid" href={p.mode>=0?'#selector/'+p.id:'#contact'}>{p.mode>=0?'Select a size':'Ask PHS'}</a>
 {i===4&&<a href="#pipe-clamps">Pipe clamps</a>}{i===2&&<a href="#hydraulic-snubbers">Hydraulic snubbers</a>}</div></Strip>
 <section className="frame partsindex"><h2>Models & specifications</h2><p>Published ranges cover the product family. Confirm the selected configuration with PHS before fabrication.</p>
 <div className="quick">{group.map(item=><button key={item.id} onClick={()=>open(item)}><Box/><span>{item.name}<small>{item.code} · {item.spec}</small></span></button>)}</div></section><Visit/></>
}
const galleryItems=[
 ['cryogenics2','Cryogenic assembly'],['cryogenics3','Cryogenic support detail'],['cryogenics4','Insulated pipe supports'],['Other-Services1','Site services'],
 ...['03','04','05','06','08','09','13','15','14','18','16','19','20'].map((n,i)=>['img'+n+(n==='16'?'-S':'-B'),'Shop floor photograph '+(i+1)]),
 ['cryogenics1','Cryogenic supports'],['cnc-cutting','CNC cutting'],['liquid-penetrant-test','Liquid penetrant testing'],['packing-photos','Packing'],['painted-spring','Painted spring'],['pipe-clamp-base','Pipe clamp base'],['pipe-clamp','Pipe clamp'],['spl-clamp','Special clamp']
]
function Gallery(){
 const [selected,pick]=useState(-1),modal=useRef<HTMLDialogElement>(null)
 const item=galleryItems[selected]
 function step(d:number){pick(i=>(i+d+galleryItems.length)%galleryItems.length)}
 return <section className="frame area gallery"><Kicker>Inside PHS</Kicker><h2>Shop floor photographs</h2>
 <div>{galleryItems.map(([img,title],i)=><button key={img} onClick={()=>{pick(i);modal.current?.showModal()}}><img loading="lazy" src={photo(img)} alt={title}/><ZoomIn/></button>)}</div>
 <dialog className="lightbox" ref={modal} onClose={()=>pick(-1)} onKeyDown={e=>{if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1)}} aria-label="Factory photo">
 {item&&<><button className="icon close" aria-label="Close photograph" onClick={()=>modal.current?.close()}><X/></button><img src={photo(item[0])} alt={item[1]}/><div className="modelstep">
 <button className="round" aria-label="Previous photograph" onClick={()=>step(-1)}><ChevronLeft/></button>{item[1]}<button className="round" aria-label="Next photograph" onClick={()=>step(1)}><ChevronRight/></button>
 </div></>}
 </dialog></section>
}
const promises=[
 ['our-people','Our people','Our teams share technical skills across engineering, production and site work. We train people to lead projects as well as build products.'],
 ['our-offer','What we offer','We work with customers to choose the support, connections and services that fit their piping system.'],
 ['Our-Innovative-Approach','Innovation','Our engineers use feedback from manufacturing and field inspection to improve products, fabrication methods and design software.'],
 ['Our-Conduct','Our conduct','We aim to keep our workplaces safe, protect natural resources and deal fairly with customers and local communities.'],
 ['Quality-Vision','Quality vision','We measure our work against delivery commitments, the quality of finished supports and the experience of our customers.']
]
const profile:Record<string,[number,string,string,string,string[][]]>={
 values:[0,'People & purpose','VSF','The same teams that design and build pipe supports learn from engineers who inspect them in service.',[['about','About PHS'],['quality','Quality control']]],
 facilities:[1,'Production','H1','From plate cutting to the final finish, the manufacturing team works with purchasing, planning, maintenance and quality staff to prepare supports for delivery.',[['factory','3D factory tour'],['manufacturing-contact','Plant address']]],
 'other-services':[2,'Design support','PA2','We review unusual space constraints and connection details with the project team. For an existing installation, our engineers can compare survey results with the original design.',[['contact','Contact engineering'],['services','Site inspections']]],
 services:[3,'On site','VS','A five-person team combines stress analysis, engineering, load adjustment and quality control. The team records visible deterioration and displacement so the plant can compare conditions across inspections.',[['contact','Request a survey'],['other-services','Engineering services']]],
 quality:[4,'Inspection & documentation','CGS-A','Quality inspectors work with designers and production engineers, then assemble the final documentation for the client. Project specifications determine the applicable standards and editions.',[['quality-policy','Quality policy'],['iso-certificate','ISO certificates'],['ntpc','Life cycle test']]],
 safety:[5,'Our commitments','HS','Our teams consider workplace health, community welfare and the long-term environmental cost of production when planning fabrication and sales activities.',[['hse','HSE certificates'],['pollution','Air & water records']]]
}
function About({open}:{open:Open}){
 return <><Banner label="About us" title="Pipe Hangers & Supports Private Limited" summary={company.intro} ids={['H1','VS','PA2']} open={open}>
  <a href="#facilities" className="solid"><Factory/>Our facilities</a><a href="#contact" className="ghost">Contact us</a>
 </Banner><Numbers/>
 <Strip image="/factory/media/grinding.webp" kicker="Our work" title="From pipe design to plant maintenance" body="As a pipe heats up, it expands. Its supports have to carry the weight of the pipe, its contents and its insulation while allowing for that movement.">
  <p>Our engineers use the pipe loads, expected movement and available space to select spring units, restraints and connections. We also develop PHS Draw and PHS CAD so piping teams can lay out assemblies and prepare bills of materials.</p>
  <div className="textlinks"><a href="#values">Our values</a><a href="#products">Our products</a><a href="#engineering">Engineering software</a></div>
 </Strip>
 <section className="frame area principles process">{[
  ['cnc-cutting','Manufacturing','Teams in Chennai and Thanjavur coordinate purchasing, production planning and fabrication. Visit the Thanjavur shop floor in 3D.','factory','Take the factory tour'],
  ['liquid-penetrant-test','Quality assurance','Inspectors check finished products against the project specifications and prepare records for the client and inspection agencies.','quality','Quality control'],
  ['site-services','Field support','Our site engineers inspect supports before commissioning and survey existing installations for corrosion, load changes and displacement.','services','Site services']
 ].map(([img,title,body,id,label])=><article key={id}><img src={photo(img)} alt="" loading="lazy"/><h3>{title}</h3><p>{body}</p><div className="textlinks"><a href={'#'+id}>{label}</a></div></article>)}</section>
 <Visit/></>
}
function Company({page,open}:{page:string,open:Open}){
 if(page==='about')return <About open={open}/>
 const [n,label,model,body,links]=profile[page],item=company.sections[n]
 return <><Banner label="Pipe Hangers & Supports" title={item.title} summary={item.body} ids={[model]} open={open}>
 {links.map(([id,t],i)=><a key={id} className={i?'ghost':'solid'} href={'#'+id}>{t}</a>)}</Banner>
 {page==='values'?<><Numbers/><div className="frame area principles">{promises.map(([img,t,b])=><article key={img}><img src={photo(img)} alt="" loading="lazy"/><h3>{t}</h3><p>{b}</p></article>)}</div></>:<>
 <Strip kicker={label} image={photo(item.image)} title={['','Inside our workshops','Support selection & layout','Condition surveys','Quality control','Health & safety at work'][n]} body={body}>
 <ul>{item.items.map(point=><li key={point}>{point}</li>)}</ul>
 <div className="textlinks">{(n===2||n===3?techLinks.slice(-2):mainLinks).filter(([id])=>id!==page).map(([id,t])=><a href={'#'+id} key={id}>{t}</a>)}</div>
 </Strip>{page==='facilities'&&<Gallery/>}</>}
 {page!=='services'&&<Visit/>}</>
}
function SoftwarePage({page,open}:{page:string,open:Open}){
 const s=software.find(x=>'phs-'+x.id===page)
 return <><Banner open={open} label="Engineering software" ids={s?.id==='cad'?['H1','RS']:['VS','VSF']} title={s?.title||'Pipe support design'} summary={s?.desc||'PHS develops drawing tools for piping engineers. Start with a standard hanger arrangement or assemble individual parts, then prepare drawings and a bill of materials.'}>
 {s?<><a className="solid" href={'#'+s.id}><s.icon/>Open {s.title}</a>{s.id==='cad'&&<a className="ghost" href="/PHSLink-2026.zip" download><Download/>PHS Link for AutoCAD</a>}</>:<a className="solid" href="#selector">Select a product</a>}
 </Banner>
 {s&&<Strip image={photo(s.id==='cad'?'constant-load-hanger-1':'our-products')} title={s.title+' workflow'} kicker="Drawing tools" body="Sign in to save private projects and reopen earlier versions. Review the assembly and its design checks with a qualified engineer before issue."><ul>{s.details.map(d=><li key={d}>{d}</li>)}</ul>
 <p>{s.id==='cad'?'PHS Link 1.2.0 is an unsigned plug-in for Windows AutoCAD 2026. Save a writable metric DWG before pairing. A synchronized model change saves the entire drawing.':'PHS Draw runs directly in the browser and does not require AutoCAD.'}</p>
 </Strip>}
 <Tools/><div className="frame area legacy"><h2>Original desktop programs</h2><p>PHS offered its AutoLISP utility for AutoCAD and its standalone PHS Draw program at no cost on request. The web tools use the PHS catalog and their own project format. Contact PHS about legacy downloads and project compatibility.</p><a className="solid" href="#contact">Contact PHS</a></div></>
}
function Address({i}:{i:number}){
 const c=company.contacts[i]
 return <article><h3><MapPin/>{c.title}</h3><p>{c.address}</p>
 {c.phones.map(p=><a key={p} href={'tel:'+p.replaceAll(' ','')}><Phone/>{p}</a>)}
 {c.emails.map(m=><a key={m} href={'mailto:'+m}><Mail/>{m}</a>)}
 {!c.emails.length&&<a href="mailto:sales@pipehangers.in"><Mail/>Contact via PHS sales</a>}
 {i<2&&<a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(c.address)} target="_blank" rel="noreferrer"><ExternalLink/>View on map</a>}</article>
}
function Enquire(){
 const [draft,make]=useState(''),[copied,copy]=useState(false)
 return <form className="enquiry" onChange={()=>{make('');copy(false)}} onSubmit={e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  make([f.get('message'),'',[f.get('name'),f.get('company')].filter(Boolean).join(' · '),f.get('email')].join('\n'))
 }}>
 <h2>Project enquiry</h2><p>Prepare a message for sales@pipehangers.in. Review and send it in your email app.</p>
 <div><label>Name<input name="name" autoComplete="name" required maxLength={120}/></label><label>Work email<input name="email" type="email" autoComplete="email" required maxLength={200}/></label></div>
 <label>Company<input name="company" autoComplete="organization" maxLength={150}/></label>
 <label>Requirements<textarea name="message" placeholder="Project, pipe size, load, travel and site location" required maxLength={1200} rows={4}/></label>
 {!draft?<button className="solid">Prepare enquiry</button>:<div className="calls"><a href={'mailto:sales@pipehangers.in?subject=PHS%20project%20enquiry&body='+encodeURIComponent(draft)} className="solid"><Mail/>Open email app</a><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(draft);copy(true)}catch{window.prompt('Copy your message',draft)}}}>{copied?<Check/>:<Copy/>}{copied?'Copied':'Copy message'}</button></div>}
 </form>
}
function Contacts({page,open}:{page:string,open:Open}){
 const sales=page==='sales-contact',both=page==='contact'
 return <><Banner label="Get in touch" title={sections[page]} open={open} ids={[sales?'HS':page==='manufacturing-contact'?'VSF':'CGS-A']} summary={sales?'Find your local representative in India or contact a PHS sales partner overseas.':'Talk to our team about support selection, plant surveys, fabrication and pricing.'}>
 <a className="solid" href="mailto:sales@pipehangers.in"><Mail/>Email sales</a><a href="tel:+914424967711" className="ghost"><Phone/>+91 44 2496 7711</a></Banner>
 <section className="frame area"><div className="textlinks">{contactLinks.filter(([id])=>id!==page).map(([id,t])=><a key={id} href={'#'+id}>{t}</a>)}</div>
 {sales?<>{['India','International'].map((t,k)=><section className="directory" key={t}><h2>{t}</h2><div>{company.contacts.map((c,i)=>i>=2&&Number(i>3)===k&&<Address i={i} key={c.title}/>)}</div></section>)}</>:
 <div className="reach"><div>{(both||page==='group-contact')&&<Address i={0}/>}{(both||page==='manufacturing-contact')&&<Address i={1}/>}</div><Enquire/></div>}</section></>
}
const archiveTitles:Record<string,Record<string,string>>=publicationTitles
const downloadLinks=Object.entries(downloads)
function Publications({page,open}:{page:string,open:Open}){
 const [q,search]=useState('')
 const index=page==='downloads'
 const list=documents.filter(d=>d.pages.some(s=>s.toLowerCase()===page+'.php')).map(d=>({...d,title:(page==='hse'?(d.file.includes('14001')?'Environmental management · 14001':'Occupational health and safety · 45001'):archiveTitles[page]?.[d.file])||d.title}))
 const files=list.filter(d=>(d.title+' '+d.file).toLowerCase().includes(q.trim().toLowerCase()))
 return <><Banner open={open} ids={[page==='ntpc'?'H1':'PA2']} label="Technical resources" title={sections[page]} summary={index?'Find original product catalogs, installation manuals, policies, registrations and publications.':page==='newsletter'?'Technical articles from PHS on product selection, welding, materials, site work and pipe support design.':page==='press-release'?'Company announcements on appointments and manufacturing capacity.':page==='site-erection-storage'?'Erection instructions for spring hangers and rigid struts, with guidance on site storage.':'PHS document archive. Check the issuing authority, date and scope before relying on a record for a current project.'}>
 <a className="solid" href={index?'#catalog':'#downloads'}><BookOpen/>{index?'Digital catalog':'All downloads'}</a><a className="ghost" href="#resources">Document library</a>
 </Banner>
 <section className="frame area publications">
 {index?<><h2>Catalogs & documents</h2><div className="quick">{[['resources','Catalog PDFs'],['search','Search inside catalogs'],...downloadLinks].map(([id,t])=><a href={'#'+id} key={id}><FileText/>{t}</a>)}</div></>:<>
 <div className="sectionhead"><h2>{sections[page]}</h2>{(list.length>4||page==='press-release')&&<label><Search/><input type="search" placeholder="Search publications" aria-label="Search publications" value={q} onChange={e=>search(e.target.value)}/></label>}</div>
 {files.map(d=><article key={d.file}><a href={'/catalogues/'+d.file} target="_blank" rel="noreferrer"><FileText/><span>{d.title}<small>PDF · {d.count} {d.count===1?'page':'pages'} · {(d.bytes/1000000).toFixed(2)} MB</small></span></a><a download href={'/catalogues/'+d.file} aria-label={'Download '+d.title}><Download/>PDF</a></article>)}
 {!files.length&&<p>No matching publications. <button onClick={()=>search('')}>Clear search</button></p>}
 </>}
 </section></>
}
export function Corporate({page,open,topic}:{page:string,open:Open,topic:string}){
 const i=familySlugs.indexOf(page)
 let content
 if(page==='home')content=<Home open={open}/>
 else if(page==='applications')content=<><Applications topic={topic} open={open}/><Range open={open}/><Visit/></>
 else if(page==='products')content=<><Banner label="Our products" title="Pipe support systems" summary="Explore spring supports, restraints, pipe attachments and bearings. Rotate each model to see its connections and open the catalog for dimensions and selection tables." ids={order} open={open}><a className="solid" href="#catalog"><BookOpen/>Explore catalogs</a><a className="ghost" href="#selector"><SlidersHorizontal/>Product selector</a></Banner><Range open={open}/><Visit/></>
 else if(i>=0)content=<Family i={i} open={open}/>
 else if(page==='about'||Object.hasOwn(profile,page))content=<Company page={page} open={open}/>
 else if(contactLinks.some(([id])=>page===id))content=<Contacts page={page} open={open}/>
 else if(page==='downloads'||Object.hasOwn(downloads,page))content=<Publications page={page} open={open}/>
 else if(['phs-cad','phs-draw','engineering'].includes(page))content=<SoftwarePage page={page} open={open}/>
 else content=<Banner label="PHS" open={open} ids={order} title="Page not found" summary="Choose Home or open the digital product catalog."><a className="solid" href="#home">Home</a><a className="ghost" href="#catalog">Catalogs</a></Banner>
 return <main className="corporate" key={page}>{content}</main>
}
export function SiteFooter(){
 const address=company.contacts[0]
 return <footer className="companyfoot"><div className="frame">
 <section><a href="#home" aria-label="PHS home"><img src="/phs.svg" alt="PHS"/></a><h3>{company.name}</h3><p>{address.address}</p>
 {address.phones.map(p=><a key={p} href={'tel:'+p.replaceAll(' ','')}>{p}</a>)}<a href="mailto:sales@pipehangers.in">sales@pipehangers.in</a></section>
 {([['Company',[['home','Home'],...mainLinks,['contact','Contact us'],['sales-contact','Sales network']]],['Products',[['applications','By application'],...categories.map((t,i)=>[familySlugs[i],t])]],['Engineering',[...techLinks,['catalog','Digital catalog']]],['Resources',fileLinks]] as [string,string[][]][]).map(([title,links])=>
 <section key={title}><h3>{title}</h3>{title==='Resources'&&<Documentation/>}{links.map(([id,t])=><a href={'#'+id} key={id}>{t}</a>)}</section>)}
 </div><div className="frame copyright"><span>© {new Date().getFullYear()} {company.name}</span>
 <a target="_blank" rel="noreferrer" href="https://en.wikipedia.org/wiki/Brihadisvara_Temple">Incredible Thanjavur</a>
 <a target="_blank" rel="noreferrer" href="https://www.youtube.com/channel/UCexkdQLVkOnD2Odw0Xz4xtA">PHS on YouTube</a></div></footer>
}
