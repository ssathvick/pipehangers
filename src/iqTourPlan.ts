import type {IQRole} from './iqProcess'
import {workbenchStops,type WorkbenchCheck} from './iqWorkbenchPlan.ts'

export const rolePages:Record<IQRole,string>={
 Engineering:'engineering',Purchase:'purchase',Director:'director','Sales Manager':'manager',
 'Sales Assistant':'assistant',Planning:'planning',Contracts:'contracts'
}
export const cases={
 '22925':{
  name:'Spreader & Director review',original:'52 lines, 60 supports, six drawing holds and three price holds.',
  tags:'Check 525, 555 and 562 for special housings, 2095 for load direction, 4065 for the spreader and 4095 for load sharing. Keep 1025 as a separate reference discrepancy.',
  costs:'Check VS4 rates for 270 and 310. Separate the spring and hardware on 557. Confirm whether the 4065 spreader is billed once.',
  result:'D01–D06 and P01, P02, P05. One trial assembly at 4065 contains two springs. Expect 59 units after the return.',
  order:'Match 52 tags to 59 trial assemblies. Flag the 4065 billing unit for PHS confirmation.',
  correct:1,quiz:['How is 4065 counted in the trial order?','One assembly with two springs','Two complete assemblies']
 },
 '23495':{
  name:'Return & resubmission',original:'15 lines, 28 supports, three drawing holds and two price holds.',
  tags:'Inspect RS-04, RS-05 and RS-06. Check the F1 mounting, installed height, pad, plate and available adjustment. Inspect DS-01 and DS-02 separately.',
  costs:'Compare DS-01 and DS-02 with the VS4 price basis. Check the F1 base hardware and revised totals.',
  result:'D07–D09 and P03, P04. Expect 15 preliminary drawing sets and 28 units. Five PHS confirmations remain open.',
  order:'Check 15 tags, 28 units, the revised F1 bases and the accepted revision after the return.',
  correct:2,quiz:['Who acts after the first estimate is returned?','The approver immediately signs it','Engineering rechecks and resubmits']
 },
 '23924':{
  name:'Rate card & technical review',original:'Four lines, four supports and no drawing or price holds. All four lines still need review.',
  tags:'Clear Held only. Compare FWDSTG-05 and FWDSTG-07 with VS2-13-F, then FWSP-07 and FWSP-12 with VS2-14-F. Check the client rate, slider, test stops and hydrotest assumptions.',
  costs:'Check the dated 15-component card against the source. Confirm the client rate deviation is recorded separately.',
  result:'No Excel cases apply to 23924. The shared return covers 22925 and 23495 only. Keep all four technical reviews open for PHS.',
  order:'Check all four units and preserve the client rate, slider and hydrotest exceptions.',
  correct:2,quiz:['Does approving the fallback card approve the offer?','Yes, the same decision covers both','No, the estimate needs its own review']
 }
}
export type CaseID=keyof typeof cases
export const isCase=(s:string):s is CaseID=>Object.hasOwn(cases,s)
export type Mode='mine'|'team'
export type Stop={
 id:string, target:string, title:string, text:string, tab?:number, by?:IQRole, topic?:string,
 phase?:number, activity?:string, watch?:IQRole[]
 panel?:number,check?:WorkbenchCheck
}
const E='Engineering',P='Purchase',D='Director',M='Sales Manager',S='Sales Assistant',L='Planning',C='Contracts'
const shared='supportiq',workbook='iq-workbook'
export const rolePage=(role?:IQRole)=>role?'iq-'+rolePages[role]:shared
export function planFor(id:CaseID|undefined,role:IQRole|undefined,mode:Mode,route:'Director'|'Sales Manager'){
 const plan:Stop[]=[]
 const full=mode==='team'||!role
 function add(id:string,target:string,title:string,text:string,opts:Partial<Stop>={}){
  if(full||!opts.by||opts.by===role||opts.watch?.includes(role!))plan.push({id,target,title,text,...opts})
 }
 const act=(phase:number,title:string,text:string,tab:number,by:IQRole=E,watch:IQRole[]=[])=>add('phase'+phase,'action',title,text,{tab,by,phase,watch})
 const task=(kind:string,title:string,text:string,tab:number,by:IQRole,watch:IQRole[]=[])=>add(kind,'activity',title,text,{by,activity:kind,tab,watch})
 add('room','room','Find the team workspace',role?
 'Check your role and workspace. Save edits before using Reopen latest after a handoff. Use Copy private link to share the same room with authorised colleagues.':
 'Use Sign in to cloud on your private demo link to practise with seven accounts. Browser practice keeps changes in this tab and uses simulated reviewers.',{topic:shared})
 if(!id){
  add('load','tools','Load the three examples',role&&role!==E?
   'Select the workspace saved by Engineering, then Reopen latest. Ask Engineering for its private link if the practice cases are missing.':
   'In a fresh rehearsal, use Open demo file and choose the private three-enquiry JSON. Check the list and choose Open enquiries. Importing replaces this practice copy and restarts approvals.',{topic:shared})
  if(role===E)add('save','cloud','Save the practice pack','Use Save to cloud. Wait for a saved version before uploading Excel. If the room already has work, use a new workspace for a fresh exercise.',{topic:shared})
  add('select','hero','Choose a practice case','Once loaded, select 22925, 23495 or 23924 in the register and open Guided tour again. Start with the rate exercise on 23924 before the shared workbook.',{topic:shared})
  return plan
 }
 const c=cases[id],special=id==='23924',revision=id==='23495'
 const wb=workbenchStops(id,full?undefined:role)
 const practice=(...items:Stop[])=>items.forEach(t=>add(t.id,t.target,t.title,t.text,t))
 const topic='iq-'+id
 add('register','hero','Check enquiry '+id,'The original pack starts with '+c.original+' Compare the revision and totals here. On a completed copy, trace the saved decisions instead of repeating them.',{topic})
 add('queue','queue','Find your department','Filter the department queue by enquiry number or owner. Check due dates and overdue tasks. Download queue exports the filtered list.',{tab:0})
 practice(wb.read,wb.extract,wb.validate,wb.controls,wb.master)
 if(special)practice(wb.propose,wb.decide,wb.apply)
 practice(wb.history,wb.tender,wb.clauses)
 task('Assignment','Coordinate the sales desk','Choose Assignment, name the owner and set a follow-up date. Describe the action and Record assignment. Check the team queue and mark it complete once handled.',0,M,[S])
 add('details','details','Assign the enquiry','Check customer, project, route and paint specification. Set Assigned to and Response due before registration. Save draft edits to the demo cloud.',{by:E,tab:0,watch:[S,M]})
 add('source','source','File the enquiry evidence','Check the sender and conversation from an exported EML. Verify the contact manually. Save changes before File in cloud. Register document stores a filename only.',{by:E,tab:0,watch:[S]})
 add('requirements','spec','Review project requirements','Check standards, drawing revisions, coating limits and approved makes. Compare a second schedule by tag, review the differences and raise any queries.',{by:E,tab:0})
 add('queries','queries','Resolve customer questions','Record a reply for each question. Unanswered items block review. Use a draft acknowledgement for training. No customer message is sent.',{by:E,tab:0})
 add('rules','rules','Check the selection rules',special?'Check 15 mm reserve per end, 10% load margin and 25% variation against this sample. Preserve the settings when comparing rates.':'Inspect the travel reserve, load margin, variation and accessory mass. Export the deviation log for a record of open issues.',{by:E,tab:1})
 add('schedule','schedule','Inspect the support tags',c.tags,{tab:1,topic})
 add('line','line','Inspect a selected support','Choose a row in Support schedule. Compare cold and hot loads, travel, stack and test load. Check materials and the BOM where available. Held drawings stay out of the offer.',{tab:1,by:E,watch:[P,L]})
 add('costBasis','costs','Trace the price basis',c.costs+' Select each relevant line and inspect its cost breakdown.',{tab:2,by:P,watch:[E,D,M,C],topic})
 if(special){
  task('Rate proposal','Recognise the single-job alternative','If you used the shared master, skip recording this alternative. In a separate draft without a shared master, Rate proposal submits 15 fallback amounts for this job only.',0,P,[D,E])
  add('pendingRate','tasks','Compare both rate cards','Read the pending proposal, date, source and current versus proposed unit amounts. A second proposal must wait for the Director’s decision.',{by:D,watch:[P],tab:0})
  task('Rate approval','Check the single-job decision','Only for a separate pending single-job proposal, choose Rate approval or Rate return with a reason. Approval clears prior Excel decisions. For a shared master, check its decision in Cost master instead.',0,D,[E,P])
  add('card','estimate','Verify the approved card','Check the approved fallback card revision. Inform Engineering when the decision is saved. The submitted quotation will have a separate commercial review.',{by:P,watch:[D,E,M],tab:2})
 }else{
  add('supplier','tasks','Flag missing supplier evidence','Check the activity register for supporting evidence. Send any missing basis to Engineering for the Supplier quote activity. The training rate proposal belongs on 23924.',{by:P,tab:0})
  add('upload','import','Submit the shared Excel return','After the 23924 rate exercise, save the cloud draft. Use Import Excel return with the simulated workbook once across both jobs. Verify nine drawings and five prices, then Submit to cloud.',{by:E,tab:0,topic:workbook})
  add('drawings','pending','Review the nine drawings','Open Review workbook responses. Check D01–D09 against tags, dimensions and references. Return errors with a reason or acknowledge the demo and choose Approve drawings.',{by:E,watch:[D],topic:workbook})
  add('prices','pending','Decide the five Excel prices','After Engineering, reopen the latest workbook. Check P01–P05, inclusions and sources. Return errors or tick the review and choose Approve prices. This applies both sets of eligible cases.',{by:D,watch:[E],topic:workbook})
 }
 add('results',special?'hero':'receipts','Verify the trial result',(!special?'Check Approved returns for ':'')+c.result,{topic})
 add('round','estimate','Set the rounding increment','Check ₹5 or ₹10 rounding before engineering sign-off. Review the manufacturing factor and separate charges, then save any edits.',{by:E,tab:2})
 act(0,'Register the enquiry','When the saved job is Received, click Register & assign and Confirm demo action. Verify Assigned on the new version.',0)
 act(1,'Record engineering review','Choose Record engineering review. Describe the tag exceptions and unresolved PHS checks, acknowledge simulation only and confirm. Keep outstanding decisions on hold.',1)
 add('estimate','estimate','Check manufacturing costs','Compare factor, rate revision, rounding and extra charges. Apply the 1.4–3.0 factor to manufacturing only. Check the line costs against the source.',{tab:2,by:E,watch:[D,M,P]})
 add('summary','summary','Verify commercial routing','Review cost, extras, selling price and any provisional amounts. The current estimate routes to '+route+'. Follow the reviewer displayed here if the amount changes.',{tab:2,by:E,watch:[D,M,S,C]})
 act(2,'Submit the estimate','Save changes, choose Submit costing to '+route+' and confirm. Check the new version and wait for the commercial decision.',2,E,[route])
 add('alerts','inbox','Open the latest request','Use Notifications and Open latest for the right job and revision. Email & WhatsApp shows delivery previews. Check the latest saved copy before deciding.',{by:route,tab:2,watch:[E],topic:'iq-help'})
 if(revision){
  add('return','return','Return revision zero','On the first submission open Return for correction. Enter “Review the revised rate” and choose Return enquiry. Check that the new revision is Assigned. Return only once.',{by:route,tab:2,watch:[E],topic})
  add('impact','tasks','Check the revision impact','Reopen the latest copy. Read the return reason under Orders and inspect Revision comparison. Check DS-01, DS-02 and the F1 bases. Use Download impact to compare totals.',{by:E,watch:[route,C],tab:4,topic})
  add('resubmit','action','Review and resubmit','Save any corrections. Repeat Record engineering review with a revised disposition, then Submit costing again. The reviewer must reopen the new version before approval.',{by:E,watch:[route],tab:2,topic})
 }
 act(3,'Decide the estimate','Check the submitted total, basis and '+(revision?'revised exceptions':'exceptions')+'. Choose Approve price, enter a training reason, tick the simulation acknowledgement and confirm. Return for correction if needed.',2,route,[E,M,D])
 add('release','release','Review unresolved decisions','Check the release warnings and any outstanding PHS decisions. Export open checks. Training approvals never authorise external issue or manufacture.',{tab:3})
 practice(wb.package)
 add('offer','offer','Compare the two packages','After approval compare the Training offer ZIP with the restricted Internal ZIP. Review terms and inspection points. Check the BOM, deviation list and available drawings.',{tab:3,by:E,watch:[M,S,C]})
 act(4,'Rehearse the offer','Choose Rehearse offer, check the exceptions, acknowledge training only and confirm. Wait for Offer rehearsed before the sales follow-up.',3,E,[S,M])
 task('Negotiation','Record the negotiation','Select Negotiation, add the discussion and proposed amount if needed, then Record negotiation. Log any dispatch as Dispatch rehearsal. No message leaves the demo.',0,S,[M])
 task('Follow-up','Schedule a follow-up','For a follow-up, choose Follow-up and enter owner, date and action. Record it, check the queue and use Complete once resolved. An agreed price change needs a new Engineering revision.',0,S,[M])
 act(5,'Record the purchase order','Select Record demo PO, enter TEST-PO-'+id+' and confirm. Check the reference under Orders before continuing.',4,E,[C])
 practice(wb.compare,wb.file)
 task('PO discrepancy','Resolve order discrepancies','If terms differ, log PO discrepancy with an owner and due date after the PO. Resolve it and choose Complete before handover. Use Amend order only for a genuine rehearsal revision.',4,E,[C])
 act(6,'Assign the work order','Select Create work order, enter TEST-WO-'+id+' and confirm. Check WO assigned before recording department reviews.',4,E,[L,C])
 practice(wb.drawings,wb.report)
 add('order','order','Verify the order references','Check the demo PO and WO for '+id+'. '+c.order,{tab:4,topic})
 task('Engineering','Record Engineering handover','Choose Engineering. Record drawing readiness, deviations and any held tags in Action or reason. Select Record engineering and check the department status.',4,E)
 task('Planning','Record Planning handover',c.order+' Choose Planning, describe schedule and lead-time checks, then Record planning.',4,L,[E])
 task('Contracts','Record Contracts handover','Check PO terms, negotiation and price changes. Use PO review for notes. Select Contracts and Record contracts separately to record the departmental handover.',4,C,[E])
 add('audit','audit','Verify the activity register','Find your saved entry and confirm its role, reference and revision. Check Engineering, Planning and Contracts for this revision before final handover.',{tab:4})
 act(7,'Complete the handover','After the three departments record their checks and discrepancies are closed, choose Complete handover. Enter recipients and notes, then confirm. Verify Handed over.',4,E,[L,C])
 add('download','order','Check the handover package','Reopen latest and match the PO, WO and handover notes. Download handover for the internal planning list, contracts summary, changes and activity. Keep the files inside the demo team.',{tab:4,topic})
 add('quiz','hero','Check your understanding',c.quiz[0],{topic})
 return plan
}
