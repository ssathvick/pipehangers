// Public learning material uses isolated, illustrative enquiries.
const workbenchManual=`iq-workbench|12|Enquiry workbench • Five phases||Learn the new tools on a practice enquiry. Compare the calculations, read source documents, control prices, prepare customer schedules and check an order before handover.
## Open a safe practice copy
1. Use your team’s private SupportIQ demo link and [sign in](#supportiq/s0). Check the **Demo mode** banner, your role and the workspace name. Keep your login private.
2. Open **Enquiry register**. Choose **23924** for the four-support exercise. If only 90001 appears, select the team workspace and choose **Reopen latest**. For a new exercise ask [Engineering](#iq-engineering/s0) to load the private three-enquiry pack.
3. Below the stage buttons expand **Enquiry workbench**. There are six tabs. **Cost master** and **History** belong to the same phase. Select **Illustrated guide** in any tab for instructions.
!iq-wb-start|The workbench opens below the current workflow action. Use its tabs without changing the enquiry stage.
>For a demonstration on a completed job, inspect saved evidence and exports. For hands-on approvals, use a new demo workspace. The examples below use invented names and illustrative amounts. The team supplies the practice files separately.
## Start an interactive lesson
1. At the top of SupportIQ choose **Guided tour**. Pick [22925](#iq-22925), [23495](#iq-23495) or [23924](#iq-23924). Save outstanding edits before switching jobs.
2. Choose your role’s tasks to practise your part or **Whole workflow** to follow the team. Watching another role does not grant permission to approve its work.
3. Select **Workbench lessons** to jump to the first outstanding workbench step. **Start tour** begins with the workspace. **Resume tour** returns to the saved position.
!iq-wb-menu|Choose the enquiry first. The green box opens the new lessons with your existing step credit intact.
4. Read the instruction above the lower edge of the screen. **Show me** reopens the right panel. **Guide** opens a chapter in a separate tab. Minimise the tour to use a control beneath it.
5. For a practice question, choose an answer. An incorrect choice explains what to check. Choose again, then select **Next**. The tour never submits or approves a transaction for you.
6. Use **Jump to tour step** to find another task. A jump leaves the intervening steps pending. Answer the closing question, select **Finish**, then **Review pending** if offered.
!iq-wb-coach|The highlighted lesson asks whether a matched calculation can release a drawing. Answer the question to enable Next.
## Pick a starting point for your role
|Sign in as|First exercise|What to verify
|[Engineering](#iq-engineering)|[Read a drawing](#iq-reader/s2)|Match units and tags, review exceptions, then prepare the draft.
|[Director](#iq-director)|[Review calculations](#iq-validation)|Inspect differences and notes before deciding a rate revision.
|[Purchase](#iq-purchase)|[Propose a shared rate card](#iq-master)|Check all 15 amounts, the workbook range and effective date.
|[Sales Manager](#iq-manager)|[Check the price form](#iq-tender/s1)|Confirm the accepted revision and withheld amounts.
|[Sales Assistant](#iq-assistant)|[Read a message](#iq-reader)|Verify the sender, thread and deadline before passing it to Engineering.
|[Planning](#iq-planning)|[Record a milestone](#iq-orders/s2)|Reconcile support quantities and drawing revisions.
|[Contracts](#iq-contracts)|[Compare the PO](#iq-orders)|Record exceptions and confirm resolution before handover.
## Practise each enquiry
1. **23924** has four tags and four units. Start the shared rate exercise here before the separate Excel return. In the customer form inspect the fourth item. Zero original case holds does not settle a later item conflict.
2. **22925** starts with 52 lines and 60 units. The simulated return groups two springs at tag 4065 into one spreader, giving 59 trial assemblies. Retain six drawing and three price confirmations.
3. **23495** has 15 lines and 28 units. Practise returning the first estimate and approving its revision. Retain three drawing and two price confirmations.
4. After saving the draft, complete the [shared Excel exercise](#iq-workbook) once for 22925 and 23495. Reopen the latest saved version after each handoff. Use the five guides above for the checks at each stage.
## Save and resume
1. Check **Tour saved to cloud** before changing devices. Close the tour to pause. On the next device open the same private link with the same login, enquiry and tour mode.
2. Choose **Resume tour**. If a newer position exists, use **Use cloud position**. If the network failed, choose **Retry sync**. The **Director** can check the training dashboard and export each outstanding step.
3. Earlier completed steps remain credited. The additional lessons can lower the completion percentage until you complete them. The checklist ticks on this documentation site are local reading aids. They do not update the Director’s dashboard.
~A tour bookmark records your place. An unsaved draft, an open file and the contents of the reader stay separate. Save the enquiry to the demo cloud and export any local evidence you need before leaving the panel.
%%
iq-validation|12|1 • Validate engineering calculations||Check how SupportIQ reproduces the historical Excel calculations. Then inspect the cost basis and open issues for the selected enquiry.
## Run the reference comparison
1. Open **Enquiry workbench** and choose **Validation**. Obtain the private **PHS_Accuracy_Test_Kit.zip** from your coordinator. Leave it zipped. The larger additional inputs ZIP also works if it contains one complete kit.
2. Choose **Historical Excel formulas** under **Comparison basis**. Select **Run accuracy kit** and choose the ZIP. Wait until all three rows appear. The browser processes the kit locally.
3. Check the summary against the supplied reference set. A difference counts as a match when its absolute value is at most **0.00001**. The selected enquiry below the table is a separate check.
!iq-wb-validation|The three reference suites compare historical calculations. The number of passes and the number of cases with review notes answer different questions.
|Reference suite|Cases|Numeric comparisons|Cases with notes
|22925 reference lines|10|316|2
|Constant spring matrix|169|3,549|56
|Rigid strut matrix|341|11,253|11
|Total|520|15,118|69
>For this reference set the historical run matched all 15,118 numeric cells and skipped 169 blank cells. A lookup or load-band warning still requires review. The kit does not certify other formulas, equipment or actual prices.
## Investigate a difference
1. Select **Review** for differences or **Notes** for calculation warnings. Use **All** to return to the complete result set. Search by suite, node, Excel row or column. Use **Next** under the table for another page.
2. Compare **Excel** with **SupportIQ**. Check the absolute difference, percentage, formula text and notes. A dash in the percentage field can mean the reference is zero. **Unavailable** needs investigation.
3. Choose **Export all comparisons**. Keep the workbook private. **Summary** gives totals, **Method** identifies the input file and comparison basis, and **Comparison** contains the individual cells.
4. For a separate trial, select **Bar-stock weight scenario** and load the same ZIP again. The supplied set produced 1,323 differences. Compare the two exports. This scenario does not alter a job’s stored rates.
~If a file is incomplete, missing a suite or rejected for its size, choose the original smaller test kit. Do not fill missing reference cells with zero or change a formula to force a pass.
## Check the active enquiry
1. Scroll to **Current unit cost controls**. Confirm that the enquiry number above the table is correct. Compare the historical unit cost, current unit cost and delta in INR. **No control** means there is no archived comparison amount.
2. Check the drawing status, price status, original PHS case references and notes separately. Scroll sideways for the last columns. Choose **Export enquiry checks** to save the current job’s report.
!iq-wb-controls|Illustrative cost rows with no historical comparison. A preliminary drawing can still have a held price.
|Enquiry|Where to look|What to preserve
|[22925](#iq-22925)|270, 310 and 557|Separate spring and hardware cost. Check the billing unit at 4065.
|[23495](#iq-23495)|RS-04 to RS-06 and DS-01 to DS-02|Check F1 height, base hardware and revised prices after correction.
|[23924](#iq-23924)|All four tag rows|Check rate deviation, slider and hydrotest notes. Review the separate [customer item conflict](#iq-tender/s1).
3. Give the exception reference to Engineering or Purchase. Keep the original holds open for PHS, even when a simulated Excel decision produces a trial drawing.
%%
iq-reader|12|2 • Read mail and extract documents||Turn a customer message, drawing or schedule into reviewable evidence. The reader uses exported files and does not sign in to a mailbox or send replies.
## Read a message and inspect attachments
1. Choose the correct enquiry. In **Enquiry workbench**, choose **Mail & documents**. Select **Read mail or document** and choose an exported Outlook MSG or EML file. Use files up to 24 MB. For XLSX, limit the workbook to 3 MB.
2. Check the subject and sender against the original. Review the proposed five-digit enquiry number, thread and deadline. Dates written day first use DD/MM/YYYY. Compare any competing dates manually.
3. Select a supported attachment to inspect it. **Mail body** returns to the message. The reader lists up to 32 attachments and shows the number omitted. A disabled file needs separate review or conversion.
!iq-wb-mail|A practice email contains a schedule. Check the sender, switch between the message and the attachment, then review the suggested deadline.
4. Review each finding with its evidence and source line. Choose **Export findings** to save the evidence table. Keep it with the private enquiry. A suggested date or keyword is a clue for review.
## Select the right reader
|File|How to inspect it
|ZIP|Choose an entry in the ZIP register. Convert legacy XLS to XLSX separately. Make sure the desired sheet is first.
|XLSX, CSV or TSV|Look for one header row, unique tags and explicit units. The XLSX reader uses the first worksheet.
|DOCX or TXT|Inspect body text and tables. Export embedded scans separately for optical character recognition.
|PDF or DXF|The reader inspects PDF text up to 120 pages and text labels in DXF. Verify the original dimensions visually.
|PNG or JPEG|English optical character recognition starts automatically. Reduce very large images before retrying.
>For a tender ZIP, open the drawing first. Export its evidence before opening the item workbook. The reader does not execute spreadsheet macros or open embedded links.
## Extract the PJ0711 drawing
1. For 23924 choose the original customer ZIP and select the **PJ0711** PDF. If a drawing contains little selectable text, enter the page number under **Scan page**.
2. Use **Run English OCR** for ordinary scanned pages. For the original four-column PJ0711 schedule choose **Read PJ0711 table**. Use the full portrait page without cropping or rotating it.
!iq-wb-ocr|Choose the page first. The two reading buttons use different layouts. The file shown is an illustrative training PDF.
3. Compare the original crop with the four proposed columns. Expand **OCR evidence per cell**. Check each tag, quantity, decimal point, movement sign, hot and cold load, pipe size, temperature, height and insulation. A high average confidence can hide one wrong digit.
4. Confirm the mapping of Fig A to F1 for this drawing. Compare the original N/cm rate with the proposed N/mm value. For example, 294 N/cm becomes 29.4 N/mm. Do not apply this mounting assumption to unrelated drawings.
5. Correct any **CHECK** entries from the source. If the grid is unrecognised, check orientation and page number. Use general OCR or request a structured schedule if the layout is different.
## Compare a schedule and save a draft
1. Expand **Source text and schedule review**. Keep the header and rows for the schedule. Correct recognition mistakes in the box. **Restore extracted text** discards those corrections.
2. Select **Check schedule against** the active number. Compare the proposed rows and differences. A missing line can mean the attachment only covers part of the job. Verify missing optional values against the source before accepting a displayed zero.
!iq-wb-compare|A one-row attachment compared with a four-line practice job. Investigate the three missing lines and the weight difference.
3. For **22925**, compare the stress report and schedule at 1025 and 4095. For **23495**, check F1 bases and the two DS lines. For **23924**, match all four columns, then review the [price workbook](#iq-tender/s1).
4. Choose **Export reviewed table**. If the current message belongs to this draft, verify the sender and deadline, tick the review statement and let Engineering select **Apply correspondence**. This updates contact and source details without replacing the existing supports.
5. For a separate draft, Engineering enters an unused five-digit number, customer and project. Resolve duplicate thread warnings, check the schedule, acknowledge the review and choose **Create reviewed draft**. Confirm the new enquiry number and resolve its engineering query from evidence.
6. Select **Save to cloud**. A registered file name is a reference. To retain an original in the demo use **File in cloud** under Enquiry for a supported file up to 3 MiB after saving. The review box and OCR results are temporary.
~If a thread belongs to another enquiry, reopen that enquiry or ask the owner for clarification. Do not change identifiers simply to bypass a warning.
%%
iq-master|12|3 • Control costs and find history||Purchase proposes the rates, a separate Director decides, and Engineering chooses where to use them. History helps everyone find earlier decisions without copying them into a new job.
## Purchase proposes the rates
@Prepare the card|Director review|Preview the effect|Apply to a draft
1. Sign in as **Purchase**, open 23924 and choose **Reopen latest**. Use a fresh practice workspace for this exercise before the shared Excel return. Select **Enquiry workbench**, then **Cost master**.
2. Choose **Download current rate template**. Keep the Component and INR columns, names and order of all 15 rows. Use a nonnegative amount with up to two decimals. Do not leave rows blank.
3. Expand **Propose a new master**. Select **Load 15 rates** to import the completed CSV, TSV or XLSX. Alternatively, edit the amounts on screen. Compare the number of rows and the currency.
4. Enter **Source and version**, **Sheet and cell range**, and **Effective date**. For a simulation use a clearly marked practice source and a date that has taken effect. Check the card, then choose **Submit master for review**.
!iq-wb-propose|Purchase records the source range and effective date above the 15 fallback amounts. The values in this example are for training.
5. Check that a pending revision is listed and give the Director the workspace and revision references. If a proposal is already pending, wait for a decision before proposing a second one.
~Use one route per exercise. The shared master is a workspace register. The earlier **Rate proposal** in Tasks and decisions is a separate single-enquiry alternative. Neither workflow changes the factory OVE COST workbook.
## Director approves or returns
1. Sign in separately as **Director**, reopen the same workspace and select **Cost master**. Confirm the revision, source range and date against the controlled training input.
2. Compare **Current INR**, **Proposal INR** and **Delta INR**. Scroll down inside the table for all 15 amounts. In the example the slide pad changes from 200 to 220, a difference of 20.
3. Enter the reason for the decision. Choose **Return master** to request correction, or **Approve master** for a checked practice revision. Confirm the recorded decision. A returned card needs a new Purchase proposal.
!iq-wb-decide|The Director checks the differences before choosing one of the two decisions. Master approval is separate from quotation approval.
## Engineering previews and applies
1. Sign in as **Engineering** and select **Reopen latest**. Choose **Cost master** and select the approved version under **Impact preview**.
2. For each enquiry check the revision, current basis, number of changed fallback lines, offer difference, remaining price holds and draft status. A zero difference can mean the lines already use historical amounts.
3. Check the number on **Apply v… to …** before pressing it. Apply the approved revision to **23924** for this exercise. The button affects only that eligible draft.
!iq-wb-impact|The preview lists several enquiries. The action at the bottom applies to the named enquiry only.
4. Reopen the saved job. Check the version under **Costing**, then use **Download Excel** in Cost master to keep the version, impact and application records.
5. If application is blocked, check the effective date, pending decisions and job stage. A reviewed job needs a separate revision. Preserve approved Excel decisions. Use a fresh rehearsal to practise a different rate.
## Search earlier decisions
1. Open **History** in the workbench. Type the tag, customer or activity. Several words narrow the results to rows containing every search term.
2. Try **4065** on 22925 for the spreader, **DS-01** on 23495 for the earlier price basis, or **FWSP-12** on 23924 to compare against the customer item.
!iq-wb-history|A tag search locates the matching enquiry in the current workspace. Review the revision and evidence before reuse.
3. Check the category, tag, evidence and decision. Use **Download Excel** for the filtered rows. Save the active draft before using **Open** to change jobs.
4. To inspect the exact earlier cloud submission use **Files and history** near the top of SupportIQ. Open the saved version, then **Reopen latest** to return to editing. Earlier solutions still require a fresh engineering review.
%%
iq-tender|12|4 • Prepare a customer tender pack||Make a review copy of the drawing table, technical deviations, painting and inspection plan, and commercial schedules. Investigate withheld prices before a customer submission.
## Prepare project information
1. In an editable Engineering draft, confirm the active enquiry number and revision. Open **Enquiry workbench**, then **Tender pack**. If review has already started, inspect the saved schedules or open a separate revision for authorised changes.
2. Under **Form family**, choose **Project** for general schedules or **TBWES** for the customer working layouts. Enter the tender document and page so a reviewer can trace the terms.
3. Enter delivery, warranty, liquidated damages, HS classification and painting system from the supplied evidence. Leave unconfirmed terms pending. Verify preparation, approved paint makes, thickness and standards in **Enquiry**.
!iq-wb-tender|The form family controls the draft layout. The source and terms above are fictional examples.
## Check the customer item form
1. For 23924, select **Load item price form** and choose the original XLSX workbook. Alternatively open the customer ZIP in Mail & documents, select the item workbook and choose **Cross-check customer price form**. Return to Tender pack.
2. Confirm the customer’s 12 headings, one unique item code per row and a positive whole quantity. The first sheet must contain the supplied customer layout. Preserve both the item name and description.
|Column group|Expected headers
|Identity|Sr No, Item Code, Item Name, Description
|Commercial basis|Base price, Quantity, Bid Per, UOM/Duration
|Terms|HSN/SAC Code, Delivery Terms, LD Terms, Warranty Terms
3. Choose **Item cross-check**. Read across each row from source and item code to both tags, matched support and disposition. Review unknown tags, duplicates, quantity mismatches and remaining PHS decisions.
!iq-wb-items|In the fourth practice row, the name and description disagree. The sample uses provisional rates, so other holds may also appear.
4. On item four, the name says **FWDSTG-12**. The description and drawing say **FWSP-12**. Ask the customer or PHS for the corrected item reference, quantity and pricing basis. Keep both source values on record.
5. Select **Customer price form**. The unresolved base price should be blank. Check **Item price list** for a held total. A provisional internal estimate can still appear in the register. Never substitute it into the blank customer field.
## Record clause decisions
1. Expand **Clause decisions**. Choose the affected support under **Applies to**, or **All** only when a condition covers the whole job.
2. Enter the document reference, clause, actual requirement and proposed response. Choose **Review** for an open question, **Deviation** for a proposed exception, or **Nil proposed** when a reviewer must confirm no exception.
3. Choose **Record proposed clause**. Check the saved row, tag and disposition. Correct an entry on an editable draft by removing that proposal and recording the corrected one. Save to the demo cloud.
!iq-wb-clause|The document and clause show where the request came from. A proposed disposition still requires approval.
## Verify and download the package
1. Select each schedule tab and read the hold messages. In TBWES mode, review the **PJ0711 working table**, **6498 deviation register** and **N11PJCS24 painting and ITP**. ITP means inspection and test plan.
2. On 22925 verify the billing unit at 4065. On 23495 verify the corrected revision and five pending cases. On 23924 confirm the fourth item remains held until the customer source is reconciled.
3. Choose **Download draft schedules**. Open the workbook and compare the submission register, technical table, deviations, coating plan and prices against the selected job. Include the customer price form and cross-check sheet when imported.
4. After commercial review, go to **Offer** and download the **Training offer ZIP**. Check the bill of materials, release checks, draft drawings and schedules. Keep the separate **Internal ZIP** with the authorised team.
~The working layouts require confirmation against the current customer template. A practice sign-off does not authorise issue, purchasing or manufacture.
%%
iq-orders|12|5 • Reconcile orders and track drawings||Use the approved demo offer as the baseline. Compare the purchase order (PO), resolve exceptions, then track the work order (WO) and drawing revisions.
## Contracts compares the incoming order
1. After Engineering rehearses the offer and records the demo PO, sign in as **Contracts**. Select the same job and **Reopen latest**. Check the accepted revision in **Orders**.
2. In **Enquiry workbench**, select **PO & drawings**, then **Download PO template**. Save an unchanged baseline. Make the incoming training copy separately.
3. Keep the exact PO and offer references and the original column order. Enter one row per tag. Check the quantity and unit price in INR. Repeat the same total charges, delivery, warranty and terms on each row. The charges represent one order-wide amount.
4. To practise a mismatch, change one quantity in the training copy only. Select **Compare incoming PO** and choose the CSV, TSV or XLSX copy. Duplicate tags or a different offer revision must be corrected before comparison.
!iq-wb-po|Here the sample quantity changes from one to two. Both the quantity and total differ. Contracts assigns the review below the differences.
## Assign and resolve differences
1. Compare **Offer**, **PO** and **Delta**. Check each exception, including missing and extra tags, unit price changes, blank terms and totals. Agreeing totals can still conceal a line mismatch.
2. Enter **Review owner** and **Resolution due**. Choose **File comparison and flag discrepancies**. Check **Latest saved comparison**. A preview alone is not saved.
3. Find the investigation in **Tasks and decisions**. Contracts or Engineering should check the corrected evidence, record the resolution and choose **Complete** only after the discrepancies are resolved in the exercise.
4. Compare the corrected PO again if required. Open discrepancies prevent another filed comparison and final handover. If the accepted offer itself needs to change, use the amendment process and repeat the approvals.
|Enquiry|Quantity check|Revision check
|[22925](#iq-22925)|52 tags and 59 trial assemblies after the return|Confirm whether 4065 is billed as one spreader.
|[23495](#iq-23495)|15 tags and 28 units|Match the approved resubmission after the first return.
|[23924](#iq-23924)|4 tags and 4 units|Retain the customer item dispute and technical review notes.
## Record drawings and departmental milestones
1. Engineering records the work order using **Create work order**. Check **WO assigned**. Milestone entry is available at this stage, before completed handover.
2. Under **Drawing and departmental reviews**, Engineering selects **Drawing submitted**. Enter a reference and revision such as GAD-R1, an owner, target date and evidence. GAD means general arrangement drawing. Select **Record milestone**.
3. If comments arrive, record **Comments received**, then **Drawing revised** with a new reference such as GAD-R2. Record **Drawing review accepted** only after checking the relevant evidence. If accepted immediately, record acceptance directly after submission.
4. Planning reopens the latest copy and selects **Planning checked**. Confirm quantities, spring list, target dates and lead times. Record the reference, owner, date and review note.
!iq-wb-milestone|Planning can see the earlier drawing decisions and add its own milestone. The export is below the form.
5. Contracts reopens the latest copy, checks that discrepancies are closed, then records **Contract checked** with the accepted references and terms.
## Export and reopen the handover
1. Select **Export order review**. Inspect **Milestones**, **Reviews** and each numbered comparison. An unsaved comparison can also appear as **Preview**. File it before relying on it as a saved record.
2. Engineering, Planning and Contracts each record their separate departmental handover under **Tasks and decisions**. Recording a milestone alone does not fill these entries.
3. Engineering verifies the three departments, closes remaining practice tasks, chooses **Complete handover** and enters recipients and notes. Confirm the demo action.
4. Select **Reopen latest**. Verify **Handed over**, the revision, PO and WO, the drawing trail and the saved comparison. Download the internal handover under **Orders**. If an expected action is missing, check [roles and troubleshooting](#iq-help).
~Completing the exercise records a demo handover. Keep unresolved engineering, customer and manufacturing decisions on hold.`
const workbenchChapters=[
 ['iq-validation','Validation','Compare Excel results'],
 ['iq-reader','Mail & documents','Check evidence and OCR'],
 ['iq-master','Costs & history','Trace rate approvals'],
 ['iq-tender','Tender pack','Review customer schedules'],
 ['iq-orders','PO & drawings','Reconcile and hand over']
]
const workbenchTopics={
 'iq-engineering':['iq-reader/s2','Extract the PJ0711 drawing'],
 'iq-director':['iq-master/s1','Review a shared cost revision'],
 'iq-purchase':['iq-master','Submit 15 dated rates'],
 'iq-manager':['iq-tender/s1','Check submitted item prices'],
 'iq-assistant':['iq-reader','Check sender and attachments'],
 'iq-planning':['iq-orders/s2','Record a planning milestone'],
 'iq-contracts':['iq-orders/s1','Resolve PO discrepancies'],
 'iq-22925':['iq-master/s3','Find the spreader at 4065'],
 'iq-23495':['iq-orders/s1','Check the resubmitted revision'],
 'iq-23924':['iq-tender/s1','Check the fourth item conflict'],
 'iq-workbook':['iq-master','Practise shared rates before Excel'],
 'iq-help':['iq-workbench/s4','Resume a workbench lesson']
}
function phaseNav(id){
 const current=workbenchChapters.some(r=>r[0]===id),all=id==='iq-workbench'||id==='supportiq'
 const topic=workbenchTopics[id]
 if(!current&&!all)return '<div class="wbTopic"><a href="#iq-workbench">Five workbench phases</a>'+(topic?'<a href="#'+topic[0]+'">'+topic[1]+'</a>':'')+'</div>'
 return '<nav class="wbLinks'+(all?'':' compact')+'" aria-label="Workbench guides">'+
 '<a class="wbLead" href="#iq-workbench"><span>Enquiry workbench</span>Five phases · Guided tours</a>'+
 workbenchChapters.map(([key,name,caption],i)=>'<a href="#'+key+'" '+(key===id?'aria-current="page"':'')+'><b>0'+(i+1)+'</b><span>'+name+'</span>'+(all?'<small>'+caption+'</small>':'')+'</a>').join('')+'</nav>'
}
const workbenchSizes={"iq-wb-menu":[620,757],"iq-wb-coach":[948,228],"iq-wb-start":[1067,316],"iq-wb-mail":[1067,681],"iq-wb-compare":[1021,700],"iq-wb-ocr":[1067,436],"iq-wb-validation":[1067,647],"iq-wb-controls":[1021,410],"iq-wb-history":[1067,472],"iq-wb-tender":[1067,590],"iq-wb-items":[1021,221],"iq-wb-clause":[1021,349],"iq-wb-propose":[1021,861],"iq-wb-decide":[1067,540],"iq-wb-impact":[1067,333],"iq-wb-po":[1067,744],"iq-wb-milestone":[1065,790]}
const workbenchPins={
 'iq-wb-menu':[[68,24,'Choose the job'],[47,43,'Choose a mode'],[66,53,'Start the lessons']],
 'iq-wb-start':[[33,8,'Expand the workbench'],[57,34,'Switch panels'],[84,52,'Open the illustrated guide']],
 'iq-wb-mail':[[23,38,'Open a file'],[35,58,'Inspect the attachment'],[70,76,'Check the suggestions']],
 'iq-wb-ocr':[[17,61,'Choose a page'],[51,60,'General OCR'],[73,60,'Four-column layout']],
 'iq-wb-validation':[[34,44,'Select the calculation basis'],[53,41,'Choose the ZIP'],[63,54,'Check the tolerance']],
 'iq-wb-compare':[[88,18,'Correct the source'],[25,42,'Compare by tag'],[33,65,'Inspect differences']],
 'iq-wb-decide':[[71,33,'Check the change'],[70,89,'Record a reason'],[97,83,'Approve or return']],
 'iq-wb-impact':[[43,8,'Select a revision'],[58,40,'Check the impact'],[19,88,'Apply to one job']],
 'iq-wb-po':[[41,37,'Read the incoming file'],[62,51,'Check the difference'],[33,94,'File the comparison']],
 'iq-wb-milestone':[[46,60,'Select the milestone'],[96,70,'Check the target date'],[19,97,'Export the review']]
}
Object.assign(iqSize,workbenchSizes)
for(const name of Object.keys(workbenchSizes))pins[name]=workbenchPins[name]||[]
