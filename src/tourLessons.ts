import type {GuideTopic} from './Guide'
import type {View} from './views'
import {productLessons} from './productLessons'

export type Role='draw'|'cad'|'designer'|'manager'|'catalog'|'study'|'selector'|'training'|'plugins'
export type Scene={panel?:'Design'|'Parts'|'Drawing'|'Location',view?:View}
export type Exercise='load'|'diameter'|'coordinate'|'grade'|'amount'|'number'|'code'|'return'|'release'|'save'|'submit'
export type Question=[question:string,choices:string[],correct:number,feedback:string]
export type Lesson=Scene & {
 group:string,title:string,text:string,topic:GuideTopic
 target?:string,picture:string,exercise?:Exercise|'search'|'size',check?:Question
 host?:'Plant'|'E3D'|'Smart',area?:[number,number,number,number]
}
export const titles={draw:'PHS Draw',cad:'PHS CAD',designer:'Product designer',manager:'Product manager',
 catalog:'Product catalogue',study:'3D product',selector:'Product Selector',training:'Demo catalogue',plugins:'Pipe connection'}
// A live selector highlights the actual workspace. A sample is used when that
// screen is not open, so training never opens or submits a user's form.
type Extra=Scene & Pick<Lesson,'exercise'|'check'>
const chapter=(group:string,defaults:Scene={})=>
 (title:string,text:string,topic:GuideTopic,target:string,picture:string,extra:Extra={}):Lesson=>
 ({group,title,text,topic,target,picture,...defaults,...extra})
const setup=chapter('Start a drawing')
const size=chapter('Choose a support',{panel:'Design'})
const build=chapter('Assemble parts',{panel:'Parts'})
const see=chapter('Inspect the model')
const sheet=chapter('Prepare the sheet',{panel:'Drawing'})
const map=chapter('Set the location',{panel:'Location',view:'Plan'})
const list=chapter('Check the bill')
const tools=chapter('Engineering tools')
const share=chapter('Save and share')
const staff=chapter('Find your way')
const add=chapter('Add a product')
const change=chapter('Manage a listing')
const approve=chapter('Review a change')
const records=chapter('Engineering approvals')
const demo=chapter('Practise safely')

const project=[
 setup('Name the job and the support','Project name groups drawings for a job. Tag number identifies one support. Use a different tag for every support in the same pipe system.','projects','[data-walk="identity"]','draw',{exercise:'number'}),
 setup('Keep related drawings together','Expand Client, system & files to enter the client and pipe system. Matching names let you combine bills later. Export file keeps an editable JSON copy. Import file opens a new unsaved layout.','versions','.inputs details summary','draw'),
 setup('Choose how to work','Design generates an assembly. Parts lets you edit individual pieces. Drawing prepares the sheet. Location puts the support on the grid. The tour briefly shows the relevant panels and restores your starting view when you leave.','draw','.tooltabs','draw')
]
const sizing=[
 size('Start from the service','Choose Support type. For a pipe moving vertically, try Spring hanger. Constant supports, restraints, clamps, bearings, shoes and rods each show different inputs. Catalog component lets you choose a figure.','draw','@Support type','draw'),
 size('Select the arrangement','Single uses one suspension point. For Trapeze check rod spacing and the load at each hanger. Use Rigid rod only for suitable fixed duty. A to E are suspended spring mounts. F is base mounted.','types','@Arrangement','draw',{check:['A trapeze asks for load per hanger. Which value belongs here?',['The entire line load','The verified load at this suspension'],1,'The two hanger reactions can be different. Confirm the distribution first.']}),
 size('Try a spring selection','Choose the unit first. Enter the operating load including attachment weight once, then travel and direction from cold to hot. Try the selector below using 15 mm Up, 25% variation and mounting A.','select','@Operating load','selector',{exercise:'load'}),
 size('Read the available range','Set series, travel range and variation. Check the Suggested size against its source chart, hot and cold loads and thread. Automatic finds candidates. It cannot release held sizes or missing engineering data.','select','@Suggested size','results'),
 size('Check bore and insulation','DN names a size. OD measures the bare outside diameter. Set the real OD and insulation separately. In this exercise the pipe has an OD of 114.3 mm.','model','@Pipe OD (mm)','draw',{exercise:'diameter'}),
 size('Fit the available space','Set Beam to pipe, Horizontal shift, service temperature and hydrotest load. Review any warnings before proceeding. Check the source dimensions and available headroom for both positions.','draw','@Beam to pipe (mm)','elevation'),
 size('Understand manual changes','Edit components lets you work on individual parts. In manual mode new inputs update suggestions. Save a copy before Rebuild from inputs because it replaces your hand edits.','draw','.inputs .manualNote, .inputs > button:last-child','draw',{check:['How do you preserve hand edits before rebuilding?',['Save a copy','Reset the camera'],0,'A separate version lets you compare the layouts.']})
]
const parts=[
 build('Select one occurrence','Pick a part on the model or choose its numbered entry in Active component. The active piece is the parent for the next connection. The list helps when parts overlap.','cad','@Active component','cad'),
 build('Read the coordinates','X increases to the right. Y increases down in elevation. Z increases towards the top of plan. Enter exact positions in millimetres or drag in Elevation.','cad','@Y down (mm)','cad',{exercise:'coordinate'}),
 build('Set size and orientation','Width, height and depth describe the piece. Use Rotation for its angle. Compare every change with the source sketch. A typed part number alone cannot recalculate a fitting.','cad','@Width (mm)','cad'),
 build('Record a project grade','Part number and Material apply to the selected piece. Check the row in the bill. A catalogue reference may describe several materials. Enter only the confirmed project grade.','cad','@Material','cad',{exercise:'grade'}),
 build('Find a matching component','Use a figure shortcut or Search components. Choose the parent first so the library can suggest a thread. Confirm the figure, pattern and connection size. A dimensional match still needs a capacity check.','library','.quickparts','library'),
 build('Choose the connection face','Choose Below, Above, Right, Left, In front or Behind. Use the matching Add button, then inspect the joint and bill. Snap endpoints helps with alignment on a 5 mm grid.','library','@Connect to active component','library',{check:['Place a rod below a selected hanger. Which direction?',['Behind','Below','Above'],1,'Select the hanger as the parent, choose Below, then use Add below.']}),
 build('Add auxiliary steel','Search for a beam, column, channel, angle, plate or brace. Set its section and dimensions. Duplicate creates a second occurrence. Remove affects the selected one. Check quantities after either action.','library','@Search components','library'),
 build('Check a pipe connection','For released configurations, check the selected part, OD, temperature, insulation, direction and mounting revision. Confirm the arrangement before Add pipe reference. A hold requires an engineering decision.','library','.inputs .manualNote','library'),
 build('Correct a recent edit','Use Undo and Redo to move between recent edits. If you need an older saved layout, use Projects and the history clock instead.','cad','.studiohead .buttons','cad')
]
const inspect=[
 see('Look around the assembly','Drag the 3D model to orbit. Use zoom, explode, play and reset where available. Trace the chain from the steel to the hanger, rod, clamp and pipe. The model is illustrative.','views','.drawingPane .viewer','cad',{view:'3D'}),
 see('Read the front view','Elevation shows height and width, dimensions and item numbers. Dragging a component here edits its position. Compare the drawing callouts with the bill.','views','.switcher','elevation',{view:'Elevation'}),
 see('Check depth from the side','Side exposes offsets hidden in a front view. Compare the mating faces. Correct depth using Z in Parts if the components sit in different planes.','views','.drawingView','side',{view:'Side'}),
 see('Check the footprint','Plan looks down from above. Compare the footprint, offsets and north arrow against your plant grid.','views','.drawingView','plan',{view:'Plan',check:['Which two axes describe this plan?',['X and Y','Y and Z','X and Z'],2,'X runs right and Z runs up in plan.']})
]
const drawings=[
 sheet('Choose the frame','Select PHS, Client or Compact in A4 title block. Enter the document owner, watermark, drawing number and revision. The intended paper size is separate from model scale.','sheet','@A4 title block','drawing'),
 sheet('Identify the reviewers','Fill in the authorised names, issue date and discipline. Record the BIM exchange and execution plan references. Keep Information status at Work in progress until the review allows a change.','review','@Information status','drawing'),
 sheet('Mark up an elevation','Use Drawing notes for the whole sheet. Add markup creates a dimension, line or note on Elevation. Set its start and end points and check the result. Remove individual marks when needed.','sheet','[data-walk="markup"]','drawing',{view:'Elevation'}),
 sheet('Check the printed pages','Open A4 preview. Use Next and Previous to inspect the frame, notes, item numbers, north reference and all parts-list pages. Download A4 PDF when the review is complete.','sheet','.taskrow button','paper'),
 map('Locate the support','Set Grid reference and Elevation in metres. Measure the north angle clockwise from the top of the plan. Choose View location plan to verify the arrow.','location','@Grid reference','location'),
 map('Prepare map coordinates','Use the approved WGS 84 UTM zone and hemisphere. Record the origin’s Easting, Northing and vertical benchmark. ArcGIS JSON and PRJ need a complete survey reference.','location','@Survey CRS','location',{check:['What if the project survey zone is unknown?',['Ask the surveyor','Use the closest-looking zone'],0,'Leave unconfirmed coordinates blank. Local IFC can be used for review.']})
]
const bills=[
 list('Follow an item into the bill','Scroll below the drawing to Bill of materials (BOM). Adding or removing parts updates the bill. Check the listed code, description, dimensions and project grade against the item number.','bom','.bill .sectionhead','bom'),
 list('Understand the totals','Check quantity, kg per item and unit rate in rupees. Unknown mass needs confirmation. Model or Reset restores model values where available. Add line is for an item with no model geometry.','bom','.bill .tablewrap thead','bom',{exercise:'amount'}),
 list('Prepare a materials report','Sort by item, part, material or amount. Choose Excel, CSV or Text to download a list. Save drawings under matching client, project and system names for Combined BOM in Projects.','bom','.bill .buttons','bom'),
 list('Check before issue','Expand Review checks and examine each finding. Correct the drawing, bill and location, then use Review JSON to keep a record. These checks cannot certify compliance or approve fabrication.','review','details.quality summary','compliance')
]
const advanced=[
 tools('Open Engineering tools','Use the toolbar to reach calculations, drawing sets, 3D transfer, plant exchange and settings. The next screens show training examples.','checks','[data-walk="tools"]','bench-checks'),
 tools('Test the loading cases','Under Checks, enter approved reserve percentages and travel limits. Calculate from cold load or add confirmed tare once. Check rod angle, extra loads and hydrotest. Download case notes for review.','checks','','bench-checks'),
 tools('Import a support schedule','In Drawing sets, try a sample set or download the CSV template. Import the first worksheet or a CSV, map columns and units, then check rows. Fix invalid rows at the source.','sets','','bench-drawing-sets'),
 tools('Work on several tags','Select valid drawings, open a copy and inspect changes before a batch edit. Use Backup for editable copies, Excel + BOM and PDF set for reports, or ZIP for exchange. Save new private drawings with unique tags.','sets','','set'),
 tools('Transfer a 3D model','Select the assembly or active component. STEP solids are clearance boxes. Surface STEP, OBJ and STL are schematic. Check units in millimetres and Z up. A single component is centred without its installed rotation.','exports','','bench-3d-transfer'),
 tools('Bring in plant data','Use the template on PCF, CAESAR II, AutoPIPE or PipelineStudio. Match the line and support, check units, signs, axes and case. Link a reference or deliberately apply an operating case. Review the design basis before Plant ZIP.','exchange','','pcf'),
 tools('Reuse project preferences','In Settings specify finish, weld reference, watermark, presetting, inspection and service requests. Save settings for another drawing. Apply settings leaves loads and identifiers to you. Review the email draft before sending.','settings','','bench-settings')
]
const handoff=[
 share('Save a private version','Set the project name and tag first. Save to cloud creates a private version. Wait for Saved and its version number before leaving. Save a copy keeps a separate branch.','projects','[data-walk="save"]','save',{exercise:'save'}),
 share('Reopen or recover a drawing','Choose Projects, locate the tag and open it. The clock shows earlier versions. Save an older layout as a new revision, or Archive and Restore entries. My projects opens the same save in Draw or CAD.','versions','','versions'),
 share('Pick a file for the recipient','Use Export for a PDF sheet, framed or 1:1 DXF, AutoLISP, IFC4 or IFC4.3, GIS files, review JSON or an editable PHS project. Check a known dimension and the revision in the receiving tool.','exports','.downloadMenu','exports',{check:['What can you import as an editable PHS layout?',['BIM review JSON','PHS project JSON','ArcGIS JSON'],1,'The project JSON keeps your editable drawing.']}),
 share('Insert a 1:1 drawing','For static transfer, choose 1:1 geometry DXF. For an approved AutoLISP file use APPLOAD in a metric test drawing. PHSINSERT places the support, PHSFRAME adds a frame and PHSCOPY prepares a copy.','autocad','[data-walk="autocad"]','exports',{panel:'Drawing'}),
 share('Pair a desktop drawing','Start with a saved project and dedicated writable DWG. Use your own PHSCONNECT code, verify the tag and start sync. Check the BOM and saved revision on both sides. Automatic DWG saves include unrelated edits. Disconnect when finished.','link','button.cadLink','link'),
 share('Test plant connections safely','Plant 3D, AVEVA E3D and Smart 3D use a separate pilot. Confirm SDK and site approval before native use. In a supported demo, connect the simulators and compare a change in both directions. Check the joints and log before disconnecting.','sync','.runLink','assemblyTour')
]

const staffStart=(designer:boolean)=>[
 staff('Know your role',designer?'You can propose new listings, revisions and visibility changes. A product manager makes the release decision. Technical approvals have their own register.':'You review a designer’s proposal independently. Check the source and the public result before approving it. Use Engineering for technical data.','workspace','.teamTitle',designer?'designer':'pending'),
 staff('Find the right record','Products includes hidden and archived records. Use Search name, ID or code and filter by category and status. Clear filters before assuming a product is missing. Refresh to see recent changes.','workspace','.teamFilters','designer'),
 staff('Follow the handoff','Products shows listings. Pending review holds submitted requests. History shows recent decisions and withdrawals. Engineering holds technical records and workbooks.','workspace','.teamTabs>div','designer')
]
const creation=[
 add('Start a new listing','Search for duplicates first. Choose Add product for a genuinely new listing. To correct an existing reference, use Manage and Edit product.','add','[data-walk="new-product"]','designer'),
 add('Set a permanent identity','The product ID stays fixed after creation. Start with a letter and use uppercase letters, numbers, hyphens or underscores. Product code is the public part reference and can be revised.','add','.teamPaper .teamFields','add',{check:['The printed suffix changes from A to B. Which field do you edit?',['Product code','Product ID'],0,'Keep the permanent ID to preserve the same record and its history.']}),
 add('Describe the product','Choose the correct category and a clear product name. Enter the short key specification and the longer description. Pick a representative 3D illustration and verify that its label makes sense to a visitor.','add','.teamPreview','add'),
 add('Cite the source','Choose Catalog reference and confirm the first and last PDF pages. Add each specification as a label and value with units. Check the preview, including any borrowed illustration.','add','form.teamPaper .teamAttributes','submit'),
 add('Submit the proposal','Give the manager the reason, governing revision and exact change to check. Submit for approval adds a pending request. The published listing stays as it is until approval.','add','.teamPaper form .primary,form.teamPaper .primary','submit',{exercise:'submit'}),
 change('Correct a part number','Find the existing record, choose Manage, then Edit product. Correct Product code and check the specification, text, illustration and source pages for the old reference.','edit','form.teamPaper .teamFields','actions',{exercise:'code'}),
 change('Hide, retire or republish','Hide product removes it temporarily. Archive product retires it while retaining history. Publish again returns an approved listing to the catalogue. Every change needs a reason and manager review.','visibility','.teamPaper .teamButtons','actions',{check:['Sales has temporarily paused an item. What should you request?',['Archive product','Hide product','Publish again'],1,'A hidden listing can be corrected before a separate publication request.']}),
 change('Correct a pending request','Use View pending review to inspect Before and Proposed. Withdraw a pending proposal if necessary. After a return, find Manager feedback in History and use Revise and resubmit. Confirm the revision before trying again.','return','.teamDiff','diff'),
 change('Check the published result','After approval, use View catalog and search the new code. Compare the visitor card, illustration and PDF with the approved source. A public code change cannot rewrite past drawings or set a new load limit.','edit','.teamTitle a[href="#catalog"]','catalog')
]
const review=[
 approve('Open a pending proposal','Find the intended request under Pending review. Check the action, proposer, product ID and date, then choose Review. An empty queue means there is nothing here to decide.','approve','[data-walk="pending"]','pending'),
 approve('Inspect a new listing','Read the reason for change. Compare the proposed identity, category, code, units, description, specifications and evidence. Check PDF pages, 3D illustration and proposed visibility.','approve','.teamDiff','review'),
 approve('Compare a revision','For an edit, compare Before and Proposed. In this example the public suffix changes from A to B. Check the source revision for that suffix before taking a decision.','approve','.teamDiff','diff',{check:['The change lacks a drawing revision. What should you do?',['Approve the spelling','Return it and request the source'],1,'A precise request gives the designer a clear correction to make.']}),
 approve('Ask for a correction','Enter the field, the problem and the evidence needed in Review comments. Choose Return for changes. The old listing remains available while the designer revises the proposal.','return','.teamPaper textarea','return',{exercise:'return'}),
 approve('Approve a checked change','For this practice example the revised sheet confirms suffix B. Check the part, evidence and visibility. Choose Approve, read the confirmation, then confirm only the intended change.','approve','.teamPaper .teamButtons','approve',{exercise:'release'}),
 approve('Review a visibility change','Hide removes a listing temporarily. Archive retires it and retains its history. Publish again returns it to sale. Check that the proposed availability matches the authorisation and any associated technical approvals.','visibility','.teamDiff','actions'),
 approve('Verify what visitors see','After approval, confirm the decision in History and search the public catalogue for the part. Review Recent activity on the product. If the revision has moved on, refresh and compare again.','approve','.teamTabs>div','designer')
]
const technical=(designer:boolean)=>[
 records('Open Engineering','Choose Engineering for the clarification register. Search by figure or issue and filter by review group and status. Each size and pattern needs its own decision. Check the exact scope and source before continuing.','register','[data-walk="engineering"]','register'),
 records('Resolve conflicting dimensions',designer?'Open Enter data. Cite the governing drawing, revision and line class. Enter load direction, OD, load, temperature limits and connection dimensions. Explain the discrepancy and submit the exact case.':'Open a pending record. Compare dimensions, orientation, limits, revision and installation details with the original evidence. Add a review comment and return incomplete data. Approve only the exact verified case.','register','.engRow','case',{check:['Two sources give OD 168.0 and 168.3 mm. Which value do you enter?',['The average','The larger value','Only the value confirmed by PHS'],2,'Keep it on hold until the governing document resolves the conflict.']}),
 records('Review the 21 records',designer?'Download the engineering workbook for 13 sizes and eight special records. Preserve sheets, IDs and units. Upload Excel, resolve errors and choose Include on the intended rows. Check the count before Submit selected.':'Open the pending engineering records from the workbook individually. Match each answer to the source, direction and limits. Record a decision for each case. Check the released row and its pipe reference.','excel','.returnBox:not(.f22)','mounts'),
 records('Check all 22 families',designer?'Use the 22-family Excel template. Set the range decision and service case. Supply the complete selection rows with sizes, orientation, limits and clearance dimensions. Correct any flags, then submit the ready families.':'Compare all selection rows with the source and previous release. Check size, duty and service case. The full replacement set matters. A record-only decision may remove earlier selectable rows. Test the approved limits.','families','.f22 .returnHead','mounts'),
 records('Review the 17 mountings',designer?'For PA7, PA8, PA20 and PCL enter Confirm, Revise, Exclude or Hold for every column. Upload the workbook and set each confirmed direction in the dashboard before submitting all decisions.':'Review all 17 decisions and their evidence before confirming the complete replacement. Return the workbook if needed. Only confirmed arrangements can connect. The checked drawing governs hardware and welds.','mounts','.mt17 .gpTop','mounts'),
 records('Verify activation','Refresh the register and check Enabled, Recorded, Suspended or Unlisted. Confirm the product is published. In Parts select the exact current configuration and pipe reference. Recheck saved drawings after a replacement or suspension.','register','.engMetrics','engineering',{check:['Does approval of a catalogue description release a new connection?',['Yes','No, it needs technical approval'],1,'Commercial listings and engineering approvals are separate.']}),
 demo('Share one demo exercise','Choose Demo mode and New demo for a clean exercise. Copy demo link to the reviewer. Use separate browser profiles and check the same demo identifier. Stay inside the demo banner for simulated data.','demo','.teamTitle a[href*="demo="], .demoTop','plugins'),
 demo('Test 222 pipe profiles','Inside demo Engineering, use the 222-case workbook for 58 families. Preserve the profile IDs, complete or exclude intended cases and leave others blank. After review, check the exact test inputs, geometry, material and bill.','geometry','[aria-label="Pipe geometry returns"] .gpTop','practice222'),
 demo('Compare all three simulators','Use Plugins to choose Auto select, Catalogue · 99 or an approved workbook. Change pipe diameter, insulation and load. Compare 3D contact, joint counts and results in each host. Run checks and download the report.','plugins','.demoLinks','plugins'),
 demo('Check two-way updates','Open a saved eligible demo drawing and choose Connect simulators. Edit from one host at a time. Compare revisions, joints and the bill in both editors. Download the sync log, then disconnect. Demo results stay in the exercise.','sync','','assemblyTour')
]
export const lessons:Record<Role,Lesson[]>={
 ...productLessons,
 draw:[...project,...sizing,...inspect,...parts,...drawings,...bills,...advanced,...handoff],
 cad:[...project,...parts,...inspect,...sizing,...drawings,...bills,...advanced,...handoff],
 designer:[...staffStart(true),...creation,...technical(true)],
 manager:[...staffStart(false),...review,...technical(false)]
}
