import type {IQRole} from './iqProcess'
import type {CaseID,Stop} from './iqTourPlan'

export const panels=['Mail & documents','Validation','Cost master','History','Tender pack','PO & drawings'] as const
export const guides=['iq-reader','iq-validation','iq-master','iq-master/s3','iq-tender','iq-orders'] as const
export type WorkbenchCheck={prompt:string,choices:[string,string],correct:number,why:string}
const byCase={
 '22925':{
  source:'Compare the incoming schedule with the stress report at 1025 and 4095. Keep conflicting loads as questions.',
  control:'Check the historical values for 270, 310 and 557. The original 52 lines have six drawing and three price holds.',
  search:'4065',history:'Find the spreader entry. Check how two springs become one billed assembly.',
  terms:'Check the clause and billing unit for 4065. Preserve all nine original PHS decisions.',
  po:'Expect 52 tags and 59 trial assemblies after the spreader exercise. Check the unit at 4065.',
  test:{prompt:'The two load sources disagree. What do you do?',choices:['Use the higher value','Raise a query'],correct:1,why:'Keep both source values until Engineering resolves the difference.'}
 },
 '23495':{
  source:'Compare RS-04 through RS-06 with the F1 base details. Check DS-01 and DS-02 against the price sheet.',
  control:'Check base height, slider and adjustment on the three RS lines. Review the two DS price controls separately.',
  search:'DS-01',history:'Compare the reviewed revision against the earlier price basis after the return.',
  terms:'Record the revised F1 basis, the DS price exceptions and the five pending PHS confirmations.',
  po:'Match all 15 tags and 28 units to the resubmitted offer. Reject a comparison against the old revision.',
  test:{prompt:'The estimate was returned. Which offer should the PO reference?',choices:['The approved revision','The original submission'],correct:0,why:'Check the accepted revision in Files and history.'}
 },
 '23924':{
  source:'In the tender ZIP choose the PJ0711 PDF, then Read PJ0711 table. Compare all four columns and check N/cm to N/mm.',
  control:'Inspect all four rows for client rate, slider and hydrotest exceptions. A blank price hold count does not settle the tag conflict.',
  search:'FWSP-12',history:'Compare the drawing tag with the fourth item name in the tender. The customer name says FWDSTG-12.',
  terms:'In Item cross-check compare FWDSTG-12 with FWSP-12. Leave the fourth price and customer total on hold.',
  po:'Compare four tags and four units. The last customer tag still needs written confirmation.',
  test:{prompt:'The fourth name and description disagree. What happens to the price?',choices:['Copy the nearest amount','Hold the price and total'],correct:1,why:'Ask for a corrected customer item reference.'}
 }
} satisfies Record<CaseID,{source:string,control:string,search:string,history:string,terms:string,po:string,test:WorkbenchCheck}>
const actions:Record<IQRole,[string,string,string,string,string]>={
 Engineering:['Compare the corrected schedule by tag before applying correspondence.','Check the drawing and cost notes, then export enquiry checks.','Preview the effect and apply only to a saved, eligible draft.','Record a proposed clause and the supporting page.','Record the drawing submission, comments, revision and simulated acceptance.'],
 Purchase:['Find supplier terms and flag any missing source.','Compare component rates with the historical basis and flag mismatches.','Submit a dated, sourced proposal for the Director.','Check supplier costs stay out of the customer pack.','Flag changes in quantities that require a fresh supplier quote.'],
 Director:['Inspect deadlines and attachments before reviewing an exception.','Check differences and lookup notes separately.','Compare proposed rates and record an independent decision.','Review exceptions and distinguish the draft from an issued offer.','Check discrepancies and evidence before reviewing handover.'],
 'Sales Manager':['Compare the enquiry number and deadline with the customer request.','Check the cost basis before the commercial decision.','Check the impact on the selling price. Rate approval belongs to the Director.','Compare delivery, warranty and damages with the reviewed offer.','Check the PO against the accepted commercial revision.'],
 'Sales Assistant':['Inspect the sender, deadline and duplicate thread warnings.','Use the enquiry checks to identify outstanding customer questions.','Identify the dated basis used for the offer.','Download the training schedules and check the item references.','Find the discrepancy owner and follow-up date.'],
 Planning:['Check quantities and drawing references in the incoming schedule.','Look for held drawings before planning quantities.','Check which assemblies retain their historical basis.','Inspect the drawing table and inspection requirements.','Record Planning checked with a target date and evidence after WO entry.'],
 Contracts:['Locate delivery, warranty and commercial clauses in the source.','Review unsupported rates and open cases.','Check which revision applied to the accepted offer.','Check each proposed deviation against the customer clause.','File the comparison. Resolve discrepancies before recording Contract checked.']
}
export function workbenchStops(id:CaseID,role?:IQRole){
 const c=byCase[id],a=role?actions[role]:['Check the source before applying it.','Export the current enquiry checks.','Review the impact before applying a revision.','Inspect all clauses and terms.','Trace the recorded owners and evidence.']
 function item(key:string,panel:number,title:string,text:string,extra:Partial<Stop>={}):Stop{
  return {id:'wb-'+key,target:'wb-'+key,panel,topic:guides[panel],title,text,...extra}
 }
 return {
  read:item('mail',0,'Read the customer request','Choose Read mail or document. Open a practice MSG or EML and select a supported attachment. '+a[0]),
  extract:item('source',0,'Check the extracted data',c.source+' Verify signs, units and source text before accepting anything.',id==='22925'?{check:c.test}:{}),
  validate:item('kit',1,'Compare historical calculations','Load the accuracy ZIP with Historical Excel formulas. Expect 15,118 numeric matches. Switch to bar-stock and reload for an independent comparison.',{check:{prompt:'Does a numerical match release a drawing?',choices:['No, review still applies','Yes, automatically'],correct:0,why:'The kit checks only the supplied formula cases.'}}),
  controls:item('controls',1,'Inspect the enquiry controls',c.control+' '+a[1]),
  master:item('master',2,'Trace the shared cost master',a[2]+' Use 23924 for the shared rate exercise before the Excel return. Keep existing approved versions intact.'),
  propose:item('proposal',2,'Propose a shared revision','Use the current template. Enter all 15 INR amounts, workbook version, cell range and effective date. Submit master for review once per workspace.',{by:'Purchase',watch:['Director','Engineering']}),
  decide:item('decision',2,'Decide the shared revision','Reopen latest, compare the amounts and give a reason. Approve master or Return master. This decision does not approve a quotation.',{by:'Director',watch:['Engineering','Purchase']}),
  apply:item('apply',2,'Preview and apply rates','Check changed lines, price holds and offer delta. Only Engineering can apply an effective revision to a draft without Excel decisions. Historical amounts stay protected.',{by:'Engineering',watch:['Purchase','Director']}),
  history:item('history',3,'Find earlier decisions','Enter '+c.search+' in History. '+c.history+' Review evidence before reuse. Stay on the same enquiry during the tour.'),
  tender:item('tender',4,'Prepare the customer draft',c.terms+' '+a[3],id==='23924'?{check:c.test}:{}),
  clauses:item('clauses',4,'Trace a customer clause','Use Clause decisions before engineering review. Enter a tag, document, clause, requirement, proposed response and disposition. Save the draft before handoff.',{by:'Engineering',watch:['Contracts','Sales Manager']}),
  package:item('pack',4,'Inspect the schedules','Use Download draft schedules. Check the drawing table, deviation register, painting and inspection, and prices. Keep every held amount inside the demo.'),
  compare:item('po',5,'Reconcile the order',c.po+' Use the PO template after entry. Compare the incoming copy with one row per tag.',id==='23495'?{check:c.test}:{}),
  file:item('file',5,'Assign the differences','After comparison, enter a review owner and due date. File the comparison once. Check the saved exceptions before closing the task under Tasks and decisions.',{by:'Contracts',watch:['Engineering','Sales Assistant']}),
  drawings:item('milestones',5,'Track drawings and checks',a[4]+' Match the drawing reference to the current work order.'),
  report:item('report',5,'Check the order report','Export order review. Inspect every comparison and the Milestones sheet. Department handover entries under Tasks and decisions are separate.')
 }
}
