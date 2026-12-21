# Using the PHS application

[Start here](../README.md) · [Server and role setup](operations.md) · [Illustrated manual](https://docs.pipehangers.co.in/) · [Engineering scope](../STANDARDS.md)

Addresses beginning with `/#` are relative to the web server you started. For example, the local catalogue is [http://127.0.0.1:5173/#catalog](http://127.0.0.1:5173/#catalog). The application, its manual and its database are separate parts of the installation.

## From a product to a saved assembly

1. Open the home page. Use the product menu or `/#catalog`. Search by name, figure or order code. For example, look up `PA2`. Open its sheet and check the figure, source document and page. Search across the PDF collection for additional catalogue references.
2. Use the 3D controls to orbit, zoom and inspect the components. Where available, vary pipe diameter, insulation and load. Compare up to three products. Use the factory tour at `/#factory` to explore the manufacturing site. Bookmarks and browser preferences stay on the device.
3. Open `/#selector`. Choose the support duty first. Enter the quantities the selected family requests in the displayed units. Distinguish nominal size from outside diameter, insulation per side from total width, force from mass, and hot from cold loads. Check travel direction, temperature, service and any warnings. A missing rating or conflicting row requires engineering review.
4. Choose **Create account** at `/#projects`. On a hosted site, select **Send verification code**, enter the latest eight-digit code within ten minutes and choose a password of at least 15 characters. Select **Verify and create account**. Store the separate recovery code in a password manager. For existing accounts and password resets, see [Account help](email.md#using-a-phs-account). A normal sign-out ends the current browser session. Disconnect desktop links separately.
5. Send an eligible result to **PHS Draw**, or open `/#draw` and start an assembly. Enter the job title, drawing tag and design data. Review the proposed support, add components, and check the connection sequence from steel to pipe. When no automatic selection is available, retain the hold and request confirmation.
6. Choose **Save to cloud** and wait for the revision indicator. On a local install this stores a revision in the local SQLite file. Open **Projects** and reopen that record in **PHS CAD** at `/#cad`. Compare its tag, part codes, dimensions, quantities and revision with Draw.
7. In CAD select a part, inspect its properties and anchors, insert steel or pipe references, and check joints in 3D, elevation, side and plan. Use compatible snap points. After changing a load or dimension, recheck the support and the BOM. Free geometry and reference shapes do not gain a verified rating by resizing.
8. Check the drawing frame, scale, grid, north arrow and sheet preview. Review BOM item codes, material grades, quantities, lengths, weights and any user-entered costs. Sort or collate as appropriate. Use the export options shown for the active drawing. Check the document revision and engineering holds before issuing any file.
9. Wait for save confirmation before switching computers. A newer server revision can cause a conflict. Inspect history and save a separate copy when preserving both versions. Archive and restore projects from the project list.

[![PHS Draw workspace with the support preview](../docs-site/dist/media/draw.jpg)](https://docs.pipehangers.co.in/#draw)

Use the **Help** button within a panel for the relevant guide. The [manual](https://docs.pipehangers.co.in/) covers checks, project settings, survey coordinates, location plans, drawing sets, file exchange, desktop linking and the training exercises.

## Designer and manager

Assign [two verified staff accounts](operations.md#assign-the-two-staff-roles) and use separate browser profiles. Clients do not have catalogue publication rights.

| Stage | Designer | Manager | Effect |
| --- | --- | --- | --- |
| Prepare | Open `/#manage` and choose an existing listing or start a new one | Review the queue | A draft does not change the public catalogue |
| Describe | Check the stable ID, public code or part number, title, category, model, references, PDF pages and attributes. State the reason for the change | Compare previous and proposed values against the controlled source | A listing cannot release unverified sizing algorithms |
| Submit | Send the proposal, or withdraw a pending request | Approve after checking, or return with a correction note | The approved revision becomes visible when clients refresh |
| Correct | Revise returned items through history and resubmit | Review the new version | Conflicting changes require refresh and another review |
| Visibility | Request hide, archive or restore | Verify which product and action will be affected | Hidden or archived products are removed from public selection. Historical projects retain their own records |

For an order-code change, edit the visible listing fields and keep the stable product ID for the same family. Confirm all generated codes against their approved numerical rules. Changing the display code alone does not change the sizing tables. Propose a distinct listing for a new family. Existing model references and engineering links are protected.

## One consolidated engineering return

[Download the blank workbook](https://pipehangers.co.in/PHS-Consolidated-Engineering-Return.xlsx) · [Open the hosted staff dashboard](https://pipehangers.co.in/#manage/engineering)

**Prepare**

1. Work in a private copy of the spreadsheet. Keep all 21 sheet names, fixed headings, row order and record IDs. Fill the yellow cells, identify the source drawings and checker, and use the units printed on each sheet. Do not upload completed forms to this public repository.
2. Include all still-applicable approved records from the previous consolidated revision. **Each consolidated approval replaces the previous consolidated release.** Record open questions as Hold with an owner and next action.
3. On **Approval**, enter **Approve** only for verified releases. In column L list exact comma-separated IDs for the responsible discipline and again on A11 for the overall release. Put comments in column P. Approve the family on A01. For example, the PA20 mounting case G080 needs PA20 on A01, G080 on A06 and both IDs on A11.
4. Use the dashboard's **How to prepare a single return** instructions for the remaining discipline rows, numerical connection schedule, optional PHS22 variants and geometry fields. Free-text notes and external evidence references require engineering review.

**Import and review**

1. The designer opens `/#manage/engineering`, chooses **Upload consolidated Excel** and selects the completed XLSX. The browser reads and checks the 21-sheet structure. Review each group and correct flagged cells or complete missing numerical values in the connection schedule.
2. Check released and held items separately. Choose **Submit one return for approval**. The server validates the structured data. The manager opens the same workspace with the independent account.
3. The manager verifies signed evidence, release IDs, the previous revision, the visible product information and the actual proposed limits. Add a review comment. Return for correction or confirm the review and approve. Server validation runs before release. An active consolidated revision can subsequently be suspended.
4. Refresh the catalogue and both editors. Check the affected records and a control case. Supported approvals affect eligible sizing, connections and BOM fields. Reopen old drawings, reselect changed approvals and review the next synchronization. Saved projects are not silently rewritten.
5. Keep original engineering evidence in controlled storage. The review record and names or references in the application do not replace the signed drawings. The legacy importers remain available under earlier workbook formats for existing cases.

## Practice and desktop connections

- Use `/?demo=workbook#manage/engineering` with the two staff accounts. Confirm **Demo** in both windows before rehearsal. Use the same demo URL for both accounts. Demo reviews and project data are separated from the live workflow. Live product listing changes are outside the demo.
- Open `/?demo=workbook#plugins` to inspect the product gallery, change host, diameter, insulation or load, and inspect contact and fit. Run the assembly tour through Draw and reopen the same demo project in CAD. Choose **Connect simulators**, change a supported part and verify its identity, pipe connection and BOM before and after a reverse edit.
- Simulated AVEVA E3D, AutoCAD Plant 3D and Smart 3D documents live in memory. Actual desktop pairing is disabled for the demo URL. Simulated dimensions and clearances must stay in training.
- For a real [PHS Link session](../autocad/README.md), confirm both sides use the same service, back up the project and use a dedicated saved test DWG. Start `PHSCONNECT`, pair only the code in your own AutoCAD window, then run `PHSSTART`. The link can save the whole DWG including unrelated edits. Check `PHSSTATUS` and disconnect from the browser and desktop after the exercise.

## Acceptance checklist

- [ ] The public catalogue contains 99 unique products on a new database. A PDF opens, a 3D model renders and a selection shows its source and units.
- [ ] A new client can save a drawing, reopen the same tag in CAD and review versions. A different account cannot retrieve the project.
- [ ] Two separate staff logins have the expected roles. A client cannot read the engineering review queue. A designer cannot approve their own change.
- [ ] The original Excel template passes structural validation. Invalid cells block release. Use a controlled test workbook for an isolated manager decision.
- [ ] Demo project edits update the expected BOM lines in both directions. The public catalogue remains unchanged after the rehearsal.
- [ ] The manual opens the right topic. An exported drawing and parts list have been reviewed. Any production desktop deployment is tested in the actual target application.
- [ ] Backups are private, and a restore has been rehearsed before accepting production data.
