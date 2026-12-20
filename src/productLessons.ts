import type {Lesson,Role} from './tourLessons'

// Each rectangle is a percentage of a reference screen. It stays usable when a
// query has no results, a phone hides the filters, or an approval is missing.
function chapter(group:string,topic:Lesson['topic'],picture:string){
 return (title:string,text:string,target:string,area:Lesson['area'],extra:Partial<Lesson>={}):Lesson=>
  ({group,topic,picture,title,text,target,area,...extra})
}
const find=chapter('Find a product','catalog','tourFind')
const look=chapter('Study the model','model','tourModel')
const pick=chapter('Automatic selection','select','tourPick')
const audit=chapter('Review the result','select','tourPick')
const train=chapter('Size a demo product','sync','tourTraining')
const setup=chapter('Choose a demo','plugins','tourAuto')
const fit=chapter('Auto select','plugins','tourAuto')
const watch=chapter('Inspect the connection','plugins','tourHosts')
const test=chapter('Try all three plugins','plugins','tourHosts')
const report=chapter('Read the checks','plugins','tourReport')
const search=find('Find a product','Enter a code, product name or application in the practice box. Choose the result to use that product in your 3D exercise. Saved Products searches only your bookmarks.','.hero .search',[3,23,45,8],{exercise:'search'})
const discovery=[
 search,
 find('Narrow the list','Choose a category such as Pipe Clamps. On a phone, open Filters first. Product Selector available narrows the list to products with sizing or dimensional checks. Reset all clears this search and its filters.','.filters .check',[4,37,19,55]),
 find('Read a product card','Sort by name or switch between Grid and List. Drag a model to rotate it. Select the product name to open its specifications and larger 3D study.','.cards article:first-child .cardlink',[25,48,24,40]),
 find('Keep a shortlist','The bookmark saves a product on this device. Use Compare on up to three products, then open the comparison and choose Show differences only. These practice steps leave your shortlist alone.','.cards article:first-child .compareCard',[26,80,22,6],
  {check:['Where do bookmarked products appear?',['Saved Products','Cloud projects'],0,'Use the bookmark in the site header to see Saved Products.']}),
 find('Check the source','A search can also find matching PDF pages. Follow a page link to check the printed chart. Use PDF on a card for the complete book, or Complete catalog in Filters for the full collection.','.inlinehit',[25,42,71,6])
]
const model=[
 look('Rotate the assembly','Drag the model to see the connection from behind. Use Zoom in to inspect the bolts and Exploded view to separate the parts. Reset view brings the camera back.','.study .viewer',[10,7,44,40]),
 look('Watch the parts come together','Use Hide pipe to isolate the support. Choose Show pipe, then Play assembly to watch the parts align. If a fixed illustration is open, choose Live 3D first.','.studyTools',[10,46,44,7]),
 look('Distinguish DN from OD','DN is the nominal size. OD is the outside diameter. Our DN 100 steel example has an OD of 114.3 mm. Enter the insulation thickness on one side. The overall jacket diameter includes both sides.','.studyInputs',[11,54,42,11],{exercise:'diameter'}),
 look('Check service conditions','Open Service & sizing inputs for temperature and other requirements. Check the result below it. The model can resize even when engineering review is required. A picture alone cannot confirm a load rating.','.studyMore summary',[11,64,42,12]),
 look('Read the drawing and tables','Open the linked PDF and compare the exact part number, dimensions, rod and material with the chart. The model source below the fit tells you which parts were reconstructed.','.detail .book',[56,28,33,10]),
 look('Choose the next check','Select size opens the Product Selector for an eligible family. Check dimensional fit covers geometry only. If the item is on hold, use Contact engineering with the service requirements.','.detail .buttons',[56,82,33,12],{picture:'tourChoose'})
]
const size=pick('Try automatic sizing','Choose a product and change one input. A match updates the model in all three simulators. If the result is on hold, check the inputs or reset the example.','',[8,44,32,26],{exercise:'size'})
const selection=[
 pick('Choose the application','For the two-bolt example, choose Pipe clamp, then PA2. The fields follow the application. A spring hanger instead needs operating load, travel, direction, variation and mounting type.','select[aria-label="Application"]',[8,33,32,11]),
 pick('Enter the duty for one support','Enter the design load and select its unit. For this example, use 5 kN, nominal bore 100 mm and 20 °C. Fill example values supplies suggested inputs for the current application. Check every field before calculating.','.inputs[data-pa2] .fields',[8,44,32,26],
  {check:['Which value is equal to 5 kN?',['5 N','5,000 N'],1,'One kilonewton equals 1,000 newtons.']}),
 size,
 pick('Run the selection','Use Find matching products. Some components offer dimensional matches only. If you edit an input, calculate again. Reset restores the initial form for the application.','.inputs button[type=submit]',[8,76,32,10]),
 audit('Compare candidates','Read the first code, alternatives, calculation notes and limits. Check the duty and material. The sample screen shows PA2-100-2 at 5 kN as one example.','.inputs[data-pa2] + .recommendations .matchtitle',[43,32,50,30]),
 audit('Verify the exact catalogue row','Open the PDF linked to the candidate. Use the chart for the selected family. The example shows a PA2 clamp on page 14. Check the temperature, dimensions and the published load basis before you specify a part.','.match .book',[44,62,48,8]),
 audit('Handle a hold','No verified table match means the selected conditions need review. Keep your actual design inputs. Use Contact engineering when a rating, material or arrangement needs confirmation.','.recommendations .notice',[43,32,50,30],
  {check:['A candidate says “Fit only”. What is confirmed?',['Dimensional fit only','The full load rating'],0,'A separate check is required for the load rating.']})
]
const send=audit('Carry a candidate into a drawing','Choose Use in PHS Draw or Open in CAD to carry the candidate and its requirements into the editor. Sign in for projects. Verify the part number in Parts and the bill of materials, then save your project.','.match .buttons',[44,70,48,7])
const hosts=[
 test('AutoCAD Plant 3D','Drag the model to rotate it. Move Alignment from left to right to observe the joint, then choose Joint for a close-up. Check the position in millimetres.','',[6,4,87,65],{host:'Plant'}),
 test('AVEVA E3D','Follow the same part into E3D. Choose End to look along the pipe and use X-ray to see through it. Compare the E3D owner position in millimetres with the Plant 3D position.','',[6,4,87,65],{host:'E3D'}),
 test('Hexagon Smart 3D','Choose Side to inspect alignment, then ISO for an isometric view. Smart 3D shows the position in metres. E, N and U mean east, north and up. Switch between the three tabs to compare the same connection.','',[6,4,87,65],
  {host:'Smart',check:['How would 1,500 mm appear in metres?',['1.5 m','15 m'],0,'Divide millimetres by 1,000 to compare positions.']})
]
const closing=report('Know what passed','A connected result checks a simulated pipe association and geometry. It cannot approve loads, materials or fabrication. In the staff demo, Plugins shows the results for all three environments. Use the full guide for a saved assembly and two-way sync.','.pdSummary',[5,41,90,12],{topic:'sync'})
const training=[
 train('Choose the training part','In Demo mode, look for the demo banner. Search by code or category, then choose the product. Clear filters brings back the full list.','.tcFind',[4,21,92,12],{exercise:'search'}),
 train('Explore the model','Drag to orbit, zoom to inspect the contact surface and use Hide pipe to isolate the support. Model and catalogue sources explains where its geometry came from.','.tcStage',[5,43,48,46]),
 train('Set the pipe and load','Try different sizes, insulation and loads. Watch the connection update. Reset example restores the sample for the chosen product.','',[54,51,41,25],{exercise:'size'}),
 train('Compare under one duty','Use Keep pipe, load and temperature when switching to compare families on the same line. Pipe geometry cases and approved demo cases appear only for eligible products.','.tcKeep:has(+ .tcAnswer)',[54,76,41,4]),
 train('Read the size and status','Check the order code, rating, notes and BOM description. Simulated fit is unrated. A hold disables insertion. Check the inputs or approved demo profile, then try again.','.tcAnswer',[54,79,41,15]),
 train('Insert into a demo drawing','Insert in PHS Draw or Insert in PHS CAD opens the demo design. Check the part in the bill. One selected product counts once, even if the illustration contains many pieces. Use the Plugins tab to test pipe connections.','.tcActions',[54,94,41,5])
]
const plugins=[
 setup('Start in the right exercise','Check the Demo mode banner and exercise identifier. Auto select looks up sizes. Catalogue · 99 lets you explore the models with illustrative dimensions. Neither changes the live catalogue.','.pdSwitch',[46,14,49,7]),
 setup('Use the approved cases','Workbook · 21, Approved · 22 and Mountings · 17 use records approved in this exercise. Choose a case and its service conditions where offered. If cases are on hold, check the demo ID and approval before refreshing.','.pdSwitch',[46,14,49,7],
  {check:['Which mode checks preliminary catalogue limits?',['Catalogue · 99','Auto select'],1,'Use Auto select for table checks. The 99-product gallery shows illustrative fits.']}),
 fit('Choose the support arrangement','Use Auto select. Auto assumes suspension for bare pipe and a saddle for insulated pipe. Select the actual duty for a riser, roller, restraint or cold line. Check the temperature. A component rating covers only that component.','.sdConditions',[5,28,90,8]),
 fit('Set diameter and insulation','Use the DN preset or enter the exact outside diameter in mm. Set insulation thickness per side. Check whether the selected product seats on steel or over insulation.','.fitFields',[5,36,90,16],{exercise:'diameter'}),
 fit('Test the load','Enter the load at one support. Each change triggers a fresh selection and connection checks without changing your open demo.','',[65,40,28,10],{exercise:'size'}),
 fit('Review the size or a hold','Check the code, used load, limit, temperature and PDF. Compare sizes switches between eligible alternatives. A hold explains what is missing. Reset inputs restores the initial sample.','.sdResult',[5,53,90,20]),
 watch('Find a connected product','In Catalogue · 99 use search or category to narrow the gallery. Choose Demo product or the previous and next buttons. Play all replays eligible results in the selected host.','.cvPick',[72,10,21,12]),
 watch('Choose an environment','Each tab shows the selected part in one simulated application. Look for its returned position. On the next three steps you can operate the selected practice product in each simulator.','.cvTabs',[5,3,89,8]),
 ...hosts,
 watch('Replay or inspect the model','Pause or scrub through alignment and seating. Fit frames the whole assembly. Use the thumbnail to switch to the isolated support or Blender model if available. Show connection brings the pipe back.','.cvTransport',[5,61,67,10]),
 report('Run and review the checks','Use Run checks to repeat the simulations. When finished, compare connections passed and issues. Invalid cases blocked counts deliberate mismatch tests, such as a wrong pipe diameter.','.pdHeading .teamButtons',[67,21,28,7],{picture:'tourAuto'}),
 report('Inspect individual results','Read across a product row for all three applications. Use Connected 3D to reopen that exact result. A failed check or a record on hold needs investigation before you proceed.','.pdTable .pdRow:not(.pdHead)',[5,64,90,21]),
 report('Keep the evidence','Download results saves a CSV after the checks finish. Download inputs saves a JSON file for replay. Refresh after a change to approvals and run checks again before sharing results.','.pdActions',[5,58,90,8]),
 closing
]
export const productLessons:Record<Extract<Role,'catalog'|'selector'|'training'|'study'|'plugins'>,Lesson[]>={
 catalog:[...discovery,...model,size,selection[4],send,...hosts,closing],
 study:[...model,size,...hosts,closing],
 selector:[...selection,send,...hosts,closing],
 training:[...training,...hosts,closing],
 plugins
}
