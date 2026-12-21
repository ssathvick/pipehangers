// SupportIQ training articles. Keep private workspace URLs and credentials outside the public manual.
const iqManual=`supportiq|12|PHS SupportIQ field guide||Work through three practice enquiries with seven people, or switch roles yourself. Start with the shared setup, then follow the guide for your account or enquiry.
## Sign in with the right account
1. Open the **practice workspace** link supplied privately by your coordinator. Keep this guide open in a second tab. The completed example is for comparison. Its jobs have already reached handover.
2. Enter the **Email address** and **Password** for your assigned role. Choose **Sign in**. The introductory text may mention Engineering and Director. All seven assigned accounts use this same form.
3. Look for **Demo mode**, your role and **Cloud workspace**. Check the workspace identifier against the link your coordinator sent. Stop if you see browser-only practice or the wrong role.
4. Select **Reopen latest** after any handoff. In the dark blue **Enquiry register**, select the job number. Check the revision and the current stage before you edit.
!iq-signin|Use the private login supplied for your role. Creating a personal account does not grant a team role.
>Select **Guided tour** for sample account screens. For access issues, see [verify email](#verification) and [password reset](#password-reset). Check with the coordinator before changing a shared login. Open the original workspace link again after recovery.
>To play several roles on one computer, save first, choose **Sign out** in the top bar, reopen the same private workspace link and sign in as the next person. Separate browser profiles also work. Tabs in one browser profile can share a sign-in.
## Choose a starting point
1. For a fresh group exercise, ask Engineering to prepare [a new workspace](#iq-engineering/s0). Reusing the same workspace changes the shared rehearsal for everyone.
2. For a preloaded exercise, look for **22925**, **23495** and **23924**. If all three are already listed, skip the JSON import. If you see **90001**, check the workspace link with Engineering.
3. To inspect the finished example, use the completed link and choose **Files and history**. Open an older version to inspect it. Choose **Reopen latest** to leave the read-only copy.
!iq-register|The register shows all three training jobs. A line represents one support tag. A line can order several units.
~Use training files only. The screenshots use example names and hide selected values. Passwords, customer documents, workbook answers and private workspace links are distributed separately.
## Who does what
|Sign in as|Your part of the exercise|Next person
|[Engineering](#iq-engineering)|Prepare jobs, check drawings, submit costs, rehearse offers and record orders|Purchase, Director or Sales Manager
|[Purchase](#iq-purchase)|Propose a dated fallback rate card for 23924|Director
|[Director](#iq-director)|Decide the rate card, review the Excel prices and approve 22925|Engineering
|[Sales Manager](#iq-manager)|Return 23495 for correction, review its revision and approve 23924|Engineering
|[Sales Assistant](#iq-assistant)|Track correspondence, follow-up and negotiation after rehearsal|Engineering
|[Planning](#iq-planning)|Verify quantities and spring schedules against the work order|Contracts
|[Contracts](#iq-contracts)|Review terms, amendments and discrepancies|Engineering closes handover
## Run the exercise in order
@Prepare the jobs|Review the workbook|Price each offer|Record handover
1. **Once for the workspace**, have Engineering check the input dates. Purchase then proposes the 23924 training card and Director decides it. Work on the card before Excel because approving a replacement clears earlier Excel decisions for that job.
2. **Once for the three jobs**, Engineering submits the [simulation workbook](#iq-workbook) and approves its drawings. Director approves the five price cases. Reopen and verify the results.
3. **For each enquiry**, Engineering registers and checks it, the named commercial reviewer decides the price, then Engineering rehearses the offer. Follow the matching case instructions below.
4. Sales Assistant records the negotiation. Engineering records the purchase order (PO) and work order (WO). Engineering, Planning and Contracts each record their own handover activity. Engineering completes the handover and reopens the job to check it.
|Choose an enquiry|Lines|Original units|Drawing / price holds|Review route
|[22925](#iq-22925)|52|60|6 / 3|Director
|[23495](#iq-23495)|15|28|3 / 2|Sales Manager with correction
|[23924](#iq-23924)|4|4|0 / 0|Sales Manager
~Check the current figures against the starting version. All 71 lines retain engineering review notes. Simulated approval only enables training output. The original nine drawing and five price decisions still require PHS confirmation.
## Use this manual
1. Choose a role or enquiry above. Tick each instruction as you finish. Ticks are saved on this device and do not change the cloud workflow. Reset the checklist before repeating it on another job.
2. Select a screenshot to enlarge it. Use **Zoom in** and **Zoom out** or press Escape to close it. **Print guide** prints the current article. **Copy link** shares the instructions without granting access to an enquiry.
3. Use [Notifications and troubleshooting](#iq-help) for a missing action, a stale version or a returned workbook.
%%
iq-engineering|12|Engineering||Set up the three jobs, check the proposals and move each enquiry through pricing, order entry and final handover.
## Prepare a fresh workspace
1. [Sign in](#supportiq/s0) as **Engineering**. If your team has already supplied a loaded practice workspace, skip to [Check the intake](#iq-engineering/s1).
2. To start a separate rehearsal choose **New cloud workspace**. In the new room, choose **Open demo file** before saving the default example. Choose the private JSON pack supplied by your coordinator.
3. Check that the preview lists all three enquiries. Use **Open enquiries** to load them. A JSON import restarts at intake and does not carry previous signatures.
4. Enter a response due date and owner for each enquiry. For the example run use **15 April 2027** as a training deadline. Choose **Save to cloud**, wait for the saved version number and select **Copy private link** for the authorised team.
!iq-cloud|Engineering can create a room, save a version and reopen a saved copy. The room identifier in this example is temporary.
!iq-tools|Open demo file reads the initial JSON. Import Excel return handles a different file after the jobs have been saved.
!iq-load|Check the three enquiry numbers before replacing the current session.
## Check the intake
1. Select **Enquiry** and choose one job. In **Enquiry details** check customer, project, **Response due**, **Assigned to**, route and paint specification. Save edits before advancing.
2. Expand **Correspondence, assignment and source documents**. Record the Sales Manager, assistant, customer reference, tender portal and receipt if supplied. **Read email headers** can read a locally exported EML message. Check its sender and thread.
3. Use **Register document** for a filename reference. To retain a copy, save first, then use **File in cloud** for a supported source up to 3 MiB. Confirm its download under **Files and history**. Use **Draft acknowledgement** to review the reply locally.
4. Review the standards, drawing revision, paint make, preparation and coating thickness under **Specifications, coating and client approvals**. Leave unconfirmed details for the team.
!iq-intake|Set the response deadline at intake. The date format can vary with browser settings.
!iq-requirements|Expand a row to review evidence, compare a second schedule or collect questions.
## Compare inputs and resolve questions
1. Under **Compare a second schedule by tag**, choose **Compare schedule** and select the supported spreadsheet or extracted schedule. Check the units. Loads are compared in N, travel in mm and rates in N/mm. Positive vertical travel is upwards.
2. Review changed fields and missing tags. Select **Download differences** to retain a copy. **Raise queries** adds questions without changing the original support values.
3. Review **suggested customer questions**. Add genuine gaps to **Customer clarifications**. Record the actual responses before completing Engineering review. A logged question without an answer blocks the next check.
4. For the supplied rehearsal, keep the original schedules intact. Let [Purchase](#iq-purchase) and the [Director](#iq-director/s0) complete the 23924 card first, then follow the [shared Excel procedure](#iq-workbook). Do this once across all three jobs.
## Review a support and its drawing
1. Choose **Engineering**. Read reserve at each end, load margin, allowable variation and **Add accessory mass**. Use the values stored with the selected enquiry. A different project can require a different reserve.
2. Search **Support schedule** by tag. Choose **Held only** to review drawing and price holds, then clear it to restore all rows. Select a row to see its operating and cold loads, spring rate, travel, available height and hydrotest notes.
3. Expand **Materials, offset and client deviations** to inspect movement limits, clamp guidance and the client clause. An optional bearing or alternate bolt requires a separate engineering and cost review.
4. Inspect **BOM** for the proposed parts. BOM means bill of materials. A held drawing has no inserted parts. Download **Deviation log** and review proposed exceptions before continuing.
!iq-reserve|The 22925 example uses a 12.5 mm reserve per end. Do not copy this setting to 23924.
!iq-chosen|Select a tag for details. A Review label means that the proposed assembly still has notes.
~Copy line creates a new tag. Remove line affects the active revision. Fill down copies material and movement limits to other lines of the same type. These edits can invalidate approvals. Practise on a separate copy.
## Submit each enquiry for pricing
1. Save the correct owner and date. Select **Register & assign**, then **Confirm demo action**. Recheck the job number after the cloud refresh.
2. Choose **Record engineering review**. Read every exception, enter an **Engineering disposition** and tick the simulation acknowledgement. Confirm. Keep any unresolved PHS decisions on hold.
3. Open **Costing**. Review the rate version, manufacturing factor, stock option, line costs and separate charges. Set the rounding increment before engineering sign-off. The factor must be between 1.4 and 3.0 and applies only to manufacturing. Packing, freight and other charges are added separately.
4. Verify the commercial terms in **Offer**. Choose **Save to cloud** after any permitted edit. Check the displayed reviewer and choose **Submit costing to Director** or **Submit costing to Sales Manager**. Confirm the action.
5. If the reviewer returns the job, choose **Reopen latest**. Read the reason and revision number. Repeat the engineering review and submit the amended estimate. Follow the [23495 example](#iq-23495).
!iq-assigned|The Received stage has a Register & assign action for Engineering.
!iq-review|Record the review basis in your own words. The acknowledgement is for simulation only.
!iq-cost|Read the factor, rounding rule and separate charges before submitting. The rate source is hidden in this illustration.
!iq-submit|The submission button names the next reviewer. Here the enquiry routes to the Director.
## Rehearse an approved offer
1. After the reviewer approves the enquiry, select **Reopen latest** and choose the correct number. Check that the stage reads **Approved**.
2. Under **Offer**, expand **Outstanding PHS decisions** where present. Compare the PHS confirmations, drawing and price schedules, deviations, finish and inspection information.
3. Download **Training offer ZIP** for the training proposal, technical files and preliminary drawings. **Internal ZIP** also contains internal costing, reviews and history. Keep it within the authorised team.
4. Select **Rehearse offer**, inspect any open checks, tick the simulation acknowledgement and choose **Confirm demo action**. Ask the [Sales Assistant](#iq-assistant) to record the discussion.
!iq-offer|The two ZIP files serve different audiences. No email or purchase order is sent.
!iq-rehearse|The stage changes to Offer rehearsed. No customer issue is authorised.
## Record orders and complete handover
1. After the sales entry, choose **Reopen latest**. Select **Record demo PO** and enter the practice PO reference for this enquiry. Confirm. Next choose **Create work order**, enter its WO reference and confirm again.
2. In **Tasks and decisions**, expand **Record activity, department review or rate revision**. Choose **Engineering**, enter a note on the general arrangement drawing (GAD) and open deviations, then select **Record engineering**.
3. Refer the same WO to [Planning](#iq-planning) and [Contracts](#iq-contracts). After both respond, reopen and verify that all three department entries are recorded. Resolve any PO discrepancies before closure.
4. Choose **Complete handover**. Enter recipients and handover notes. Confirm and choose **Reopen latest**. Check **Handed over** and the PO and WO numbers in **Orders**. Use **Download handover** to check the saved package.
!iq-po|Use a distinct test purchase order for each enquiry.
!iq-wo|The work order follows the purchase order. Keep the same enquiry number in the test reference.
!iq-engineering|Record the Engineering department action separately from the earlier technical review.
!iq-complete|Record the handover recipients and any outstanding training conditions.
!iq-handover|Reopen the order to verify both references and download the handover files.
>To change a reviewed quote, use **New revision**. After PO entry, use **Amend order**. Record the reason, check the revision comparison and repeat the affected reviews. The earlier approvals and order references stay in history.
%%
iq-purchase|12|Purchase||Propose a dated training rate card for 23924. Keep the named drawing and price exceptions in the separate Excel review.
## Check the starting stage
>For the five-phase exercise use [Cost master](#iq-master) to submit one shared proposal. The steps below describe the separate single-job alternative. Choose only one route per practice copy.
1. [Sign in](#supportiq/s0) as **Purchase**. Choose **Reopen latest**. Confirm you are in the team's new practice workspace and select **23924**.
2. Look for **Received** or **Assigned**. Rate proposals are available before Engineering completes its review. If an Excel review is already pending, wait for that review to finish and coordinate with Engineering.
3. Open **Enquiry**, locate **Tasks and decisions** and expand **Record activity, department review or rate revision**. Choose **Rate proposal** from **Activity**.
!iq-start23924|Check the job number before proposing any change. This case starts with four units and no drawing or price holds.
## Submit the training card
1. Set **Effective date**. In the example run the date was 20 December 2026. Enter **SIM-TRAINING-ONLY** under **Source / reference**.
2. In **Action or reason** enter a clear explanation such as “Retain example unit values for training only”. Review all 15 amounts in INR per unit. For this exercise keep the populated training values. Do not copy amounts from another enquiry.
3. Choose **Record rate proposal**. Wait for the new cloud version. Verify the reference, effective date and current versus proposed amounts in the pending proposal.
4. Ask the [Director](#iq-director/s0) to review **23924** in the same workspace. A second proposal must wait for the current one to be decided.
!iq-proposal|The rate proposal form has separate amounts for the spring, attachments, hardware and finish. Example amounts are hidden.
## Confirm the decision
1. Choose **Reopen latest** and expand **Activity register**. For **Rate return**, read the Director's reason, check the source and submit a corrected card with a traceable reference.
2. For **Rate approval**, check **Costing** for the selected rate revision and effective date. Tell Engineering to proceed with the [Excel exercise](#iq-workbook).
3. On 22925 and 23495, leave the original five price cases to the workbook reviewers. A fallback card does not confirm the missing spring or attachment costs.
~The fallback card is confined to one training enquiry. It does not update the production price master. Approving a replacement clears earlier Excel decisions for the affected enquiry.
%%
iq-director|12|Director||Review three different decisions in sequence. The rate card, the five Excel price cases and the overall enquiry price each have their own approval.
## Decide the Purchase proposal on 23924
>For a shared proposal, follow [Director reviews the master](#iq-master/s1). Use the single-job action below only if Purchase used Tasks and decisions for a different practice exercise.
1. [Sign in](#supportiq/s0) as **Director**, choose **Reopen latest** and select **23924**. Expand the pending rate proposal in **Tasks and decisions**.
2. Check the author, reason, dated source and each current and proposed component amount. Ask Purchase to correct a missing basis. The proposer cannot sign their own approval.
3. Expand **Record activity, department review or rate revision**. Choose **Rate approval** or **Rate return**. Enter an **Action or reason**, then select **Record rate approval** or **Record rate return**.
4. Confirm the saved decision in **Activity register**. Let Engineering know it can start the shared workbook step after approval.
!iq-rateapproval|A rate card decision is an activity. The separate Approve price button appears later on the submitted estimate.
## Review the five Excel prices
1. Wait for Engineering to approve the nine simulated drawings. Reopen the workspace. Check **Awaiting Director approval** and the workbook version.
2. Use **Download submitted Excel** and expand **Review workbook responses**. Compare P01 to P05 with the simulation sources. Check tag, mounting, amount per assembly, inclusions and effective revision.
3. For an error, expand **Return for correction** and specify the case and correction. Otherwise tick the pricing review and choose **Approve prices**. Wait for the saved confirmation.
4. Check **Approved returns** with Engineering. The combined sheet updates the eligible drawing and price cases together. The overall quotation still needs a separate review.
!iq-prices|This plural Approve prices button applies to the submitted Excel batch.
## Approve the 22925 estimate
1. Use **Notifications** and **Open latest** to reach the submitted enquiry. Check **22925**, revision and **Priced**. Open **Costing** to verify manufacturing costs, charges, proposed price and provisional items.
2. Inspect **Offer** for outstanding PHS decisions. Check the 4065 assembly count and recorded engineering disposition. Confirm the team is performing a simulation.
3. Select **Approve price**, record the reason, acknowledge the exceptions and choose **Confirm demo action**. To request changes instead, use **Return for correction**, enter a precise reason and select **Return enquiry**.
4. Confirm **Approved** or the revised **Assigned** stage. Ask Engineering to reopen the same job to rehearse the offer or correct it.
!iq-decision|The reviewer can approve or return a single priced enquiry. This screen shows the Director route.
~The example delegation limit is ₹5,00,000. The Director receives estimates at or above this value. Smaller estimates route to the Sales Manager when delegation is configured. Follow the reviewer shown on screen.
%%
iq-manager|12|Sales Manager||Review the commercial submission for 23495, return it once for correction, then approve the resubmission and the 23924 training quote.
## Identify your review
1. [Sign in](#supportiq/s0) as **Sales Manager**. Open **Notifications** and select **Open latest**, or use **Reopen latest** and select the enquiry manually.
2. Confirm **Priced** and **Next review by Sales Manager**. If you see Director instead, check the enquiry and estimate. The demonstration uses a ₹5,00,000 threshold.
3. Read **Engineering**, **Costing** and **Offer**. Check quantities, any change in part numbers, manufacturing factor, separate charges, review notes and the quotation revision.
!iq-mgrdecision|Check the reviewer beside the stage. Approval and return act on the selected enquiry only.
## Practise a return on 23495
1. For **23495** at revision 0, expand **Return for correction**. In **Correction required for 23495** enter “Review the revised rate”. For a real discrepancy identify the tag and supporting document too.
2. Select **Return enquiry**. Confirm the revision increased and the enquiry returned to **Assigned**. The earlier commercial sign-off no longer applies.
3. Have Engineering reopen 23495, check the flagged rate and record a new engineering disposition. Engineering submits costing again. Wait until a fresh request appears.
!iq-return|Give Engineering a reason it can act on. Return enquiry starts a revision.
!iq-revision|The active enquiry now shows Rev 1. The uploaded simulation remains distinct from engineering release.
## Approve the revised offer and 23924
1. Use **Reopen latest**. Check 23495 at revision 1. Under **Tasks and decisions**, inspect **Revision comparison** and, if needed, **Download impact**. A recheck may leave the selling price unchanged.
2. Select **Approve price**. Enter the review reason, tick the simulation acknowledgement and choose **Confirm demo action**. Check that the stage reads **Approved**.
3. Repeat the price review for **23924** when submitted. Check that the four tags still show review notes, even with zero drawing and price holds. No return is needed in this example.
4. Notify Engineering to rehearse each approved offer. The [Sales Assistant](#iq-assistant) can now record follow-ups and negotiations.
!iq-approval|The approval reason and acknowledgement are both required. The confirmation records a demo decision.
%%
iq-assistant|12|Sales Assistant||Keep a record of customer communications, assign follow-ups and record a simulated negotiation on each of the three offers.
## Open a job and assign a task
1. [Sign in](#supportiq/s0) as **Sales Assistant**. Select the team's cloud workspace and **Reopen latest**. Choose **Enquiry**, then open **Department queue**. Filter by owner, job or department.
2. Select an enquiry number. Check the customer, route, deadline and assigned sales contacts. Ask Engineering to update intake fields if needed.
3. Under **Tasks and decisions** expand **Record activity, department review or rate revision**. Choose **Received mail** or **Portal receipt** to log an existing reference. Enter the source and action, then use the record button.
4. Choose **Assignment** or **Follow-up**, give it an owner and a date, enter the task and select **Record assignment** or **Record follow-up**. The queue lists dated tasks and flags overdue entries.
!iq-followup|Example follow-up for the sales desk. Enter an owner, a due date and a specific next action.
## Record the three negotiations
1. For each of **22925**, **23495** and **23924**, wait until the active job shows **Offer rehearsed**. On 23495 confirm that you are working with revision 1 after the correction.
2. Choose **Negotiation** in the activity form. Enter the discussion reference and a short outcome in **Action or reason**. Use “Internal test discussion” for the exercise. Enter a proposed amount only if one is supplied.
3. Choose **Record negotiation**. Check the entry in **Activity register**. This entry records the discussion. Engineering must open a revision for an actual change in the estimate.
4. Use **Dispatch rehearsal** only after the offer rehearsal if a simulated dispatch record is needed. No message goes to the customer. Confirm the task is finished before choosing **Complete**.
!iq-negotiation|The negotiation form saves a history entry. Proposed amounts do not silently change the quote.
## Hand back to Engineering
1. Reopen the job to verify the saved discussion and revision. Identify any outstanding customer conditions.
2. Ask [Engineering](#iq-engineering/s6) to record the matching practice PO and WO. Repeat on the next enquiry.
>Use **Draft acknowledgement** or **Draft offer letter** for local review. Keep internal estimates and screenshots private. This demonstration does not dispatch customer mail or submit a tender.
%%
iq-planning|12|Planning||Match each work order to its spring list, reconcile units and record Planning’s handover after Engineering assigns the order.
## Find the work order
1. [Sign in](#supportiq/s0) as **Planning** and choose **Reopen latest**. Open **Enquiry**, expand **Department queue** and filter for **Planning** or the enquiry number.
2. Select the number and open **Orders**. Check **WO assigned**, the PO reference and the matching WO. If the work order is blank, request it from Engineering.
3. Select **Download handover**. Open the training ZIP locally. Review **Planning.csv**, the BOM and the technical schedule. Check each tag, support code, quantity, rate and any held drawing.
!iq-queue|The queue lists work by enquiry and department. Choose a number to open its job.
## Reconcile the three jobs
|Enquiry|Work order|What to check
|22925|TEST-WO-22925|52 tags and 59 trial assemblies after Excel. Confirm the 4065 spreader contains two springs.
|23495|TEST-WO-23495|15 tags and 28 units. Check revised F1 base arrangements and revision 1.
|23924|TEST-WO-23924|4 tags and 4 units. Preserve the rate deviation and hydrotest notes.
~The number of BOM component rows can exceed the number of assemblies. Avoid counting the two springs in 4065 as two separately priced spreader assemblies. The commercial unit still requires PHS confirmation.
## Record the Planning handover
1. In **Orders**, find **Tasks and decisions**. Expand **Record activity, department review or rate revision** and choose **Planning**.
2. Enter an **Action or reason** that identifies the WO, schedule check and open lead-time items. In the exercise, record “Training handover received”. Select **Record planning**.
3. Reopen and confirm **Planning · Recorded** or check the **Activity register**. Ask [Contracts](#iq-contracts) to review the same WO. Repeat for all three jobs.
!iq-planning|Select Planning in Activity. The record button is tied to the signed-in department.
%%
iq-contracts|12|Contracts||Compare the approved training quotation with the purchase order and record the contractual handover on the current revision.
## Check the order documents
1. [Sign in](#supportiq/s0) as **Contracts**. Choose **Reopen latest** and open the matching order from **Department queue** or the enquiry selector.
2. Under **Orders**, confirm the PO and WO refer to the same enquiry. Select **Download handover** and open **Contracts.txt**, **PO draft.txt**, **Changes.csv** and **Activity.csv**.
3. Compare terms, quantity, exceptions, price basis and negotiation notes. On 22925 check the 4065 billing unit. On 23495 verify revision 1. On 23924 check the documented technical deviations.
!iq-handover|Check the order references before downloading. A draft acknowledgement does not constitute signed acceptance.
## Flag a discrepancy
1. If an order differs, provide the clause, tag, expected value and actual value to Engineering. Engineering uses **PO discrepancy**, an owner and a due date to log the issue. An unresolved discrepancy blocks completion.
2. After a WO exists, choose **PO review** under **Tasks and decisions** to record a contract review. Write the supporting reference and select **Record po review**. A review alone does not clear Engineering's discrepancy.
3. If the difference affects the estimate, Engineering uses **Amend order**. Review the new impact and wait for the revised approvals and matching PO and WO. Complete the departmental check again on the current revision.
## Record Contracts handover
1. For each job with the required review completed, choose **Contracts** from **Activity**. Enter the WO and decision in **Action or reason**. Select **Record contracts**.
2. Confirm the saved entry in the **Activity register**. Return the job to Engineering for final closure. A **PO review** and the **Contracts** department entry are distinct actions.
!iq-contracts|The Contracts activity records receipt of the current order package.
!iq-activity|Before closure, check that Engineering, Planning and Contracts have each recorded a handover.
%%
iq-workbook|12|Import and approve the Excel return||Use one workbook for all 14 open cases in 22925 and 23495. This is a shared step for the three-enquiry exercise. It runs once, before individual quotations.
## Check your files and starting version
1. Engineering opens the team workspace and checks the original tag counts. Save all changes. Make sure Purchase and Director have finished any rate proposal for 23924.
2. Obtain **PHS-SIMULATION-SupportIQ-14.xlsx** from your coordinator. It is the eight-sheet SupportIQ training workbook with **Decisions**, **Register** and source data. The catalogue team's consolidated import is a different file.
3. Keep the case IDs, sheet names, labels, units, tag numbers and source rows intact. Use values in the response cells. Never add real customer data or real approvals to the simulation.
4. Confirm that previous corrections have not changed the source rows. If the simulation is already approved, inspect **Approved returns** instead of uploading it twice.
## Engineering submits the batch
1. Select **Import Excel return**, then **Choose completed Excel**. Choose the supplied XLSX file and wait for validation.
2. In the fresh exercise, expect **9 drawings ready**, **5 prices ready**, **0 held** and **0 already applied**. These figures describe workbook validation. The enquiry holds remain until the required approvals finish.
3. Expand individual rows to check evidence, reviewer, reason, units and proposed response. If a row is excluded, use its message to correct the source or ask PHS. Never invent a value to force a passing row.
4. Choose **Submit to cloud**. The shared register locks for review. Save the version number and check the submitted filename.
!iq-import|Choose the completed SupportIQ Excel return from your private training files.
!iq-stats|Check the totals before submitting. Only ready records can be included in the batch.
## Engineering checks the drawings
1. In **Awaiting Engineering approval**, select **Download submitted Excel** if you need a copy. Expand **Review workbook responses**. Check dimensions, load direction, support count and source references for D01 through D09.
2. If the batch needs correction, expand **Return for correction**, enter the affected ID and the required change, then return the workbook. Correct it and submit again.
3. If acceptable for this rehearsal, tick the drawing review box and select **Approve drawings**. Verify that the next review is with Director.
!iq-drawings|Approval of the nine drawing cases moves this mixed workbook to the Director. It does not yet apply the full batch.
## Director checks prices and Engineering reopens
1. Sign in as **Director** in the same room. Choose **Reopen latest**. Inspect P01 through P05, including the special 557 breakdown, then tick the review and select **Approve prices**. Return the batch if the checks fail.
2. Sign back in as **Engineering**. Reopen the latest cloud copy and inspect **Approved returns**. Check 22925 and 23495 separately. The trial drawing and price holds should read zero. The 23924 schedule remains unchanged.
3. Open **Offer** and inspect **Outstanding PHS decisions**. Confirm the original cases remain marked **Held** for release. If an edit invalidates a return, check the source tag and revision before any new submission.
!iq-prices|A different authorised reviewer approves the price cases. This approval applies to the workbook only.
!iq-saved|Check the saved version and the approved return message after reopening.
|Job|Drawing cases|Pricing cases|Expected outcome
|[22925](#iq-22925)|D01–D06|P01, P02, P05|52 preliminary drawings and 59 trial units
|[23495](#iq-23495)|D07–D09|P03, P04|15 preliminary drawings and 28 trial units
|[23924](#iq-23924)|None|None|4 preliminary drawings and 4 trial units
~An Excel decision may create a revised layout with a historical cost. Check that cost separately. The simulation does not authorise any production drawing, commercial price or catalogue change.
%%
iq-22925|12|22925 • Director review and spreader count||Start with 52 tags and 60 units. Check the nine original exceptions, verify the new assembly count and take the offer through Director review and handover.
## Inspect the original job
1. As **Engineering**, [open the practice workspace](#supportiq/s0). Select **22925**. Check 52 lines, 60 supports, six held drawings and three held prices. There are 46 preliminary drawings at this stage.
2. Under **Engineering**, select **Held only**. Search individual tags and compare the selected line with the source documentation. Open the **BOM** only for a row with a drawing.
!iq-start22925|Use the first four figures to confirm you have the original version.
!iq-held|The filter includes drawing holds and price holds. Review the individual tags before importing answers.
|Tag|Review required
|525, 555, 562|Special spring housing, attachments and hydrotest conditions.
|2095|Negative hydrotest reaction and load direction.
|4065|Spreader arrangement, two springs and unit of sale.
|4095|Load sharing and per-spring values.
|270, 310|Missing VS4 rate basis.
|557|Separate the spring and additional hardware costs.
|1025|Reference drawing only. Reconcile the difference between the annexure and stress report. This is separate from the six drawing holds.
## Check the trial assembly count
1. If the workspace has not been prepared, complete the [Purchase exercise on 23924](#iq-purchase), then [import and approve Excel](#iq-workbook) once for the group. Reopen 22925.
2. Verify that all 52 tags have preliminary output. The revised quantity reads **59**. Open 4065 and examine the returned arrangement and parts. It represents one assembly containing two springs.
3. Open **Offer** and expand **Outstanding PHS decisions**. Verify nine original confirmations still require PHS. These remain listed even though the top summary reports zero demo holds.
!iq-after|The number of tags stays at 52. One assembly replaces two separately counted spring units.
!iq-holds|The release column stays Held. Use Export open checks to follow up with PHS.
## Submit to the Director
1. As Engineering choose **Register & assign**, confirm, then **Record engineering review**. Record the 4065 quantity issue and the remaining exceptions. Tick the rehearsal acknowledgement and confirm.
2. Under **Costing**, check component amounts and extra charges. Verify that the assembly is priced once. Save changes and choose **Submit costing to Director**.
3. As [Director](#iq-director/s2), reopen 22925. Check the amount, exceptions and recorded basis. Choose **Approve price**, enter a training reason, acknowledge the simulation and confirm.
4. As Engineering reopen the approved job. Download **Training offer ZIP** and compare **Internal ZIP** separately. Check for 52 drawing sets and the BOM. Select **Rehearse offer** and confirm.
!iq-package|The package lists technical rows, the BOM, deviations, price schedule and PHS confirmations. Component counts differ from tag counts.
## Finish the order exercise
1. **Sales Assistant** records the negotiation. **Engineering** records **TEST-PO-22925** followed by **TEST-WO-22925**. Check that both references appear under Orders.
2. In **Tasks and decisions**, Engineering records its own department activity. **Planning** verifies 59 trial units and the spreader arrangement. **Contracts** reviews the billing unit. Each department saves its own activity.
3. **Engineering** checks all three entries and chooses **Complete handover**. Reopen and confirm **Handed over**. Download the package and match the WO. Continue with [23495](#iq-23495).
%%
iq-23495|12|23495 • Return, correct and resubmit||Practise the full return loop with the Sales Manager. Confirm all 15 tags survive the revision and that 28 units remain on the order.
## Check the base supports
1. In the original practice workspace, choose **23495**. Confirm 15 lines, 28 units, three held drawings and two price holds. Twelve preliminary drawing lines are available before the correction.
2. As **Engineering**, select **Held only** under **Engineering**. Check RS-04, RS-05 and RS-06 for installed height, F1 mounting, pad, plate and permitted adjustment. Inspect DS-01 and DS-02 for the applicable VS4 price.
3. Use [the shared workbook procedure](#iq-workbook) if it has not already run. Confirm D07 through D09 and P03 through P04 appear in the approved return. Check for 15 preliminary outputs, 28 units and five PHS confirmations still on hold.
!iq-start23495|Start at revision 0 with three drawing holds and two price holds.
!iq-base|The three RS rows need height review. The two DS rows need pricing evidence.
## Submit, then return the enquiry
1. As Engineering choose **Register & assign**, then **Record engineering review**. Record a training disposition, acknowledge the exceptions and confirm.
2. Review **Costing**, save edits and choose **Submit costing to Sales Manager**. Confirm the submission.
3. As **Sales Manager**, choose **Reopen latest**. Confirm 23495 at revision 0. Expand **Return for correction** and enter “Review the revised rate”. Select **Return enquiry**.
4. Check that the enquiry is now **Assigned** at **Rev 1**. Do not reject the entire Excel workbook for this individual pricing exercise.
!iq-return|This action returns only the active priced enquiry to Engineering.
## Correct the revision
1. As Engineering, open the returned notification and check the revision. Read the reason. Review DS-01 and DS-02 against the provided basis. In the sample exercise, keep the saved rate data and record the result of the recheck.
2. Open **Tasks and decisions** and inspect **Revision comparison**. Check the change in total or confirm that it is unchanged. Save any edits, then choose **Record engineering review** again. There is no need to register the job again.
3. Submit costing to the Sales Manager a second time. As Sales Manager reopen the latest version, verify the new review, choose **Approve price**, record the reason, tick the simulation acknowledgement and confirm.
!iq-revision|The revision appears below the active enquiry name. Revision 1 is the corrected copy.
!iq-recheck|A returned job resumes at Engineering review. Confirm the disposition before resubmitting.
## Finish revision 1
1. Engineering reopens **Approved** revision 1. Check **Training offer ZIP** for 15 drawing sets, the BOM and five original PHS cases. Select **Rehearse offer** and confirm.
2. Sales Assistant records the negotiation. Engineering enters **TEST-PO-23495**, then **TEST-WO-23495**. Verify the references and the revision.
3. Engineering, Planning and Contracts each record the matching **Activity**. Planning checks 28 units. Contracts confirms that the revised terms and decision belong to revision 1.
4. Engineering completes the handover, reopens the job and checks **Handed over**. Compare with [23924](#iq-23924).
%%
iq-23924|12|23924 • Rate card and technical review||Use the four-line job to practise the Purchase and Director rate decision. Then follow the Sales Manager route for the quotation. Zero holds still calls for technical review.
## Start here for the rate proposal
>For the workbench tour, use the [shared master](#iq-master) instead of the single-job actions in steps 2 and 3. Then review the [fourth customer item](#iq-tender/s1). That conflict is separate from the original workbook cases.
1. Engineering checks that **23924** is saved in the room with 22925 and 23495. The job should be **Received** or **Assigned**. Expect four lines, four units and zero drawing and price holds.
2. [Purchase](#iq-purchase) opens **Tasks and decisions**, selects **Rate proposal** and records the training card with its effective date, source and reason. Retain the existing example amounts.
3. [Director](#iq-director/s0) reopens the same job, compares the amounts and records **Rate approval**. Verify the decision in **Activity register**. A return sends the proposal back to Purchase for correction.
4. Engineering can now run the [shared Excel batch](#iq-workbook) for the other two enquiries. There is no drawing or price case for 23924 in that workbook. If the card and workbook are already complete, continue below.
!iq-start23924|Check the four starting units and zero case holds. Do not repeat the rate approval on an already completed copy.
## Review all four tags
1. Under **Engineering**, clear **Held only** to show the four review lines. Inspect the stored 15 mm reserve per end, 10% load margin and 25% variation setting.
2. Select FWDSTG-05 and FWDSTG-07. Compare the proposed VS2-13-F spring with the client's requested rate. Repeat with FWSP-07 and FWSP-12 for VS2-14-F.
3. Record the rate deviation in the engineering review. Check the hydrotest input or scenario, test stops and the project slider exception. Keep the decisions for PHS confirmation. Do not relax the reserve to obtain a different result.
!iq-rates|The settings shown are specific to this training case. Compare them with the active job before reviewing the rates.
!iq-screen|All four rows show Review. Selecting Held only can hide all four.
## Review the quotation separately
1. As Engineering, choose **Register & assign** if still at Received. Record engineering review, including the open rate and test conditions. Tick the simulation acknowledgement and confirm.
2. Check the dated training card in **Costing**. Save changes and choose **Submit costing to Sales Manager**. The earlier Director activity covered the fallback card only.
3. As Sales Manager, inspect the four lines and approve the overall training price with a reason. Engineering reopens the approved job and downloads the four training drawing sets and bill of materials.
!iq-mgrdecision|This decision belongs to the Sales Manager under the sample delegation rule.
## Verify closure
1. Engineering rehearses the offer. Sales Assistant records negotiation. Engineering records **TEST-PO-23924**, then **TEST-WO-23924** and its own department activity.
2. Planning checks four units. Contracts verifies the references and deviation notes. Each records its own activity, then Engineering selects **Complete handover**.
3. Choose **Reopen latest** and inspect **Orders**. Check for **Handed over** on all three enquiries. The sample run ends at 71 tags and 91 trial units. The original pack counted 92 units before the 4065 spreader change.
!iq-activity|The three department receipts are visible together under Tasks and decisions.
!iq-end|Handed over marks the end of the exercise. Amend order starts a new review.
%%
iq-help|12|Notifications, history and troubleshooting||Find the correct cloud copy, recover from a returned review and check what the team actually saved.
## Open the latest request
1. Sign in with your assigned role and the same workspace link. Select **Notifications**. Use **Refresh alerts** if another user has just submitted a decision.
2. Read the enquiry number and workspace identifier. Choose **Open latest** to view the latest copy in the relevant workspace. Save local edits before switching. **Mark read** changes only your inbox.
3. Open **Email & WhatsApp**. Select the email or WhatsApp preview beside a version. Read the recipient role and status. **Simulated** means no message was sent to a device or mailbox.
4. Close the preview and reopen the active job before acting. For a rate proposal or department task, check **Department queue** and **Activity register** even if no alert was sent.
!iq-alerts|The delivery history shows reviewer requests, returns and decisions. Use the controls beside each version to inspect its previews.
## Reopen or retrieve a file
1. Choose **Files and history**. Match the action, file and version. A cloud version changes with a saved action across the workspace. An enquiry revision changes when that particular job is reopened for review.
2. Use **Download** for the original submitted file or **Open v…** to inspect a prior version. A historical view is read only.
3. Choose **Reopen latest** to return to work. Check the active enquiry number again. Save a local copy before discarding unsaved changes.
!iq-history|A training source was filed at version 2. The version numbers in your workspace may differ.
## Resolve a blocked step
|What you see|What to do
|Only 90001 is visible|Confirm the room with Engineering. In a new room Engineering loads the original JSON before the first save.
|Earlier room restricted|Use the seven-role workspace link. Older two-role rooms are limited to Engineering and Director.
|Import Excel return is disabled|Use Engineering. Save changes and finish or return a pending batch first.
|Unexpected workbook counts|Check the template, original revision, previous decisions and source rows. Expand the case message. Never guess a missing value.
|Missing action or grey button|Check role, stage, pending review and unsaved edits. Reopen the latest copy and confirm the correct job.
|No jobs in the queue|Clear the filter, reopen and verify that the preceding role has saved its step.
|Pricing cannot proceed|Check that all rows have a cost basis and the manufacturing factor is in range. Route unsupported items for factory review.
|Wrong reviewer|Check total including separate charges. The demo delegates amounts below ₹5,00,000 when configured. Use the reviewer shown.
|Cannot close handover|Review open PO discrepancies with Engineering. Check the current WO and department entries before retrying.
|The browser reports a newer version|Keep a copy of unsaved work, reopen the latest cloud version and compare before reapplying edits.
## What stays on hold
The public catalogue and the training workspace have separate records. The **Offer** tab lists outstanding PHS decisions even after a simulated return. A training ZIP, a signed demo decision or a completed handover cannot release a quotation, component or drawing for production.
>Return to the [SupportIQ field guide](#supportiq) to restart or use the role and enquiry selectors above.`
const iqSize={"iq-signin":[435,238],"iq-cloud":[1141,277],"iq-tools":[1141,131],"iq-load":[580,287],"iq-register":[1141,260],"iq-intake":[603,377],"iq-requirements":[1141,377],"iq-history":[1095,260],"iq-start22925":[1141,134],"iq-reserve":[1141,236],"iq-held":[691,707],"iq-start23495":[1141,134],"iq-base":[691,503],"iq-start23924":[1141,134],"iq-rates":[1141,236],"iq-screen":[691,452],"iq-proposal":[1095,975],"iq-rateapproval":[1095,333],"iq-import":[900,294],"iq-stats":[900,484],"iq-drawings":[1095,248],"iq-prices":[1095,248],"iq-after":[1141,134],"iq-assigned":[1141,40],"iq-saved":[1141,283],"iq-chosen":[691,845],"iq-review":[580,284],"iq-cost":[603,553],"iq-submit":[1141,40],"iq-decision":[1141,114],"iq-offer":[603,506],"iq-package":[520,582],"iq-holds":[1141,642],"iq-rehearse":[580,162],"iq-followup":[1141,597],"iq-negotiation":[1095,333],"iq-po":[580,252],"iq-wo":[580,252],"iq-engineering":[1095,333],"iq-queue":[1141,405],"iq-planning":[1095,333],"iq-contracts":[1095,333],"iq-complete":[580,252],"iq-handover":[603,423],"iq-mgrdecision":[1141,114],"iq-return":[1141,276],"iq-revision":[1141,134],"iq-recheck":[1141,40],"iq-approval":[580,284],"iq-end":[1141,40],"iq-alerts":[1095,840],"iq-activity":[1141,307]}
const iqMarks={
 'iq-signin':[[94,20,'Assigned email'],[85,57,'Password'],[78,87,'Sign in']],
 'iq-cloud':[[19,50,'Check the workspace'],[56,28,'Save edits'],[73,28,'Refresh after a handoff']],
 'iq-tools':[[18,58,'Initial JSON import'],[34,58,'Excel return after saving']],
 'iq-load':[[43,34,'Check the three jobs'],[55,78,'Load the pack']],
 'iq-stats':[[28,39,'Choose the workbook'],[65,59,'Verify the counts'],[25,85,'Submit for review']],
 'iq-held':[[78,13,'Show holds'],[53,29,'Proposed size']],
 'iq-base':[[78,18,'Show holds'],[75,49,'Drawing hold'],[74,77,'Price hold']],
 'iq-queue':[[34,22,'Filter here'],[13,65,'Open an enquiry']],
 'iq-start22925':[[48,50,'Select the enquiry'],[69,79,'Check units'],[83,79,'Check holds']],
 'iq-handover':[[66,22,'Check the PO and WO'],[42,92,'Download the internal package']],
 'iq-offer':[[12,93,'Training proposal'],[38,93,'Internal package']]
}
for(const name of Object.keys(iqSize))pins[name]=iqMarks[name]||[]
const iqRoles=[
 ['engineering','Engineering','Set up & check jobs'],
 ['purchase','Purchase','Propose rates'],
 ['director','Director','Decide submissions'],
 ['manager','Sales Manager','Review prices'],
 ['assistant','Sales Assistant','Track negotiations'],
 ['planning','Planning','Check quantities'],
 ['contracts','Contracts','Review orders']
]
const iqCases=[['22925','Spreader count','Director'],['23495','Return & resubmit','Sales Manager'],['23924','Rate card','Sales Manager']]
function iqBanner(){
 return '<section class="iqFeature" aria-label="SupportIQ guides"><a class="iqMain" href="#supportiq"><span class="iqBook">'+icons.ClipboardList+'</span><span><small>TEAM TRAINING</small><b>PHS SupportIQ</b><span>Seven roles, from enquiry to handover</span></span></a><div class="iqQuick">'+iqCases.map(([n,label])=>'<a href="#iq-'+n+'"><b>'+n+'</b>'+label+'</a>').join('')+'</div></section>'
}
function iqNav(id){
 const select=(title,rows)=>'<label>'+title+'<select class="iqJump" aria-label="'+title+'"><option value="">Choose '+title.toLowerCase()+'</option>'+rows.map(([v,n])=>'<option value="iq-'+v+'" '+(id==='iq-'+v?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'
 return '<nav class="iqNav" aria-label="SupportIQ chapters"><a href="#supportiq">'+icons.ClipboardList+' All SupportIQ</a>'+select('Role',iqRoles)+select('Enquiry',iqCases.map(([n,s])=>[n,n+' · '+s]))+'</nav>'
}
function iqStart(){
 return '<div class="iqStart"><div class="iqHeading">Choose your role</div><div class="iqRoleLinks">'+iqRoles.concat([['workbook','Excel return','Review 14 cases']]).map(([id,name,tag],i)=>'<a href="#iq-'+id+'"><b>'+name+'</b><span>'+tag+'</span></a>').join('')+'</div><div class="iqHeading">Follow one enquiry</div><div class="iqCaseLinks">'+iqCases.map(([id,label,reviewer])=>'<a href="#iq-'+id+'"><strong>'+id+'</strong><b>'+label+'</b><span>'+reviewer+' review</span></a>').join('')+'</div></div>'
}
document.addEventListener('change',e=>{if(e.target.matches('.iqJump')&&e.target.value)location.hash=e.target.value})
