# PHS Plant Link 0.11.0 | Windows pilot

## Approved mountings for PA7, PA8, PA20 and PCL

Use Plant Link 0.11.0 (schedule protocol 6) to receive an M17 mounting. Earlier builds cannot accept these records. Select the approved revision in Draw or CAD, add its pipe reference, then sync. Re-select the current revision after replacement or suspension. Only confirmed cases appear in the released library. A demo approval stays in its own demo workspace.

The model shows the coordinated contact, packed or bare opening, support and mounting surfaces. Thin surfaces are illustrative when stock thickness is specified only by drawing. The referenced drawings govern welds, lugs, anchors, threads and hardware. The workbook check does not qualify a design for fabrication. All three hosts are exercised in simulation. Native E3D and Smart 3D use requires vendor SDKs and site adapters.

## Two-way assembly sync in demo mode

Open a saved, private demo project in PHS Draw or PHS CAD and choose **Connect simulators**. To see changes arrive in both editors, open the same project in a second tab and connect there too. Each tab holds its own three simulated documents for the duration of the connection.

1. Choose the editor, AutoCAD Plant 3D, AVEVA E3D or Hexagon Smart 3D under **Edit from**. Change the outside diameter, insulation or load per station. The demo uses the same catalogue sizing functions as the editor.
2. Valid edits save automatically after a short pause. For a group of inputs, clear **Auto-sync valid changes** and choose **Sync now** after the last edit. Each accepted change creates one private demo revision. A centre rod length change from a plug-in moves the test beam while keeping the lower seat fixed.
3. Check the number of connections and saves on each card. **Sync log** exports session, pipe and object identifiers, dimensions, mesh checks and revision history. **Disconnect** releases the in-memory models. Reconnecting opens new simulated documents.

The linked run uses unrotated VS and PA10 hangers on one straight pipe, one RA2 rod and beam per station, and a plate at each VS. Pipe contacts are bare. The displayed cutbacks are illustrative. This is a static demonstration with no hydrotest or movement case. A changed station, lost connection, stale revision, incompatible component or ambiguous route stops automatic application. Resolve pending local edits before accepting another version. Reopen the saved project if a network failure prevents confirmation.

The release and reattachment operation is compiled into the in-memory simulator targets only. The desktop pilot still requires site-specific support for modifying connected objects. The simulated commits do not write vendor files. Neither the demonstration nor its test suite establishes engineering approval or native vendor compatibility.

From the website source directory, run `node tests/native-run.mjs` with the .NET 8 SDK on PATH for repeatable multi-station tests. The standalone simulator accepts `--assembly` followed by a JSON Lines file. Use the browser for interactive project sync.

## 22-family 3D simulation

Open **Approved · 22** inside a demo with approved cases. Check the family, service, demand and temperature. Each simulated host saves the assembly in memory, reads back its triangles and checks the fit and axial span against the selected pipe. The web viewer can replay the connection, isolate the selected assembly and inspect the joint. Demo files cannot grant a production approval.

The Type G spring, strut components, RA4 and fittings use PHS Blender meshes. The HS body is a PHS GLB. Other bodies and mounting details use illustrative reconstructions with original hardware. Pipe diameter, axial scaling and insulation follow the simulated selection. The displayed assembly is not a fabrication model or a verified dimensional envelope. Live projects retain their reviewed outlines.

## Selection for the 22-family return

This pilot requests schedule version 5. Update the deployed adapters before pairing. Older clients are refused these cases. Existing approved connections and the separate 21-record workbook remain available.

The designer uploads the completed 22-family Excel form in **Engineering**. Only standard or restricted ranges with explicit selection rows are eligible. Enter the complete set for the family. A manager must check the underlying drawings, load combinations, material, clearances and service conditions. A new approval replaces that family's previous set. A record-only decision releases no sizes. Suspension, hiding or replacing the approval stops stale connections at the next exchange.

In **PHS Draw or CAD**, open **Parts** and choose **Auto select approved families**. The family, service case, load direction, pipe orientation, DN, OD and insulation must match exactly. Only rows covering both the applied load and temperature compete. The smallest adequate maximum load wins, with order code as a tie breaker. Confirm the case, add its pipe reference and save the project. The three adapters read the same revision and display the reviewed interface as two outlines for coordination. Confirm supports and the load path with the responsible engineer. A project-specific check remains necessary wherever a case or duty is missing.

For a rehearsal, submit and approve within the same Demo mode link. Open **Plugins**, then **Approved · 22**. Rehearsal cases stay separate from production. The site does not accept a demo approval for a live connection.

## Plugin demo

Open [the 99-product gallery](https://pipehangers.co.in/?demo=6adbf732-dff3-4377-90f4-4facddfb80e5&range=all#plugins) with a designer or manager account. **Catalogue · 99** starts with one training assembly per family, independent of workbook decisions. Search by code, filter a category and choose one of the three simulated hosts. **Play all** follows the filtered list. Use **Download results** for a CSV of all 297 checks or **Download inputs** for the offline exercise. The current pilot reads original examples, resized examples and approved workbook exercises.

### Automatic catalogue selection

Open [Auto select](https://pipehangers.co.in/?demo=6adbf732-dff3-4377-90f4-4facddfb80e5&range=select#plugins). Enter OD in mm, insulation per side in mm and the design load on one support in kN. The demonstration starts at 20 °C. Auto assumes bare horizontal suspension or a protection saddle on an insulated run. Choose a separate duty for vertical risers, rollers, U-bolts, bases, clevis hangers, strut clamps or cryogenic bearing. A support type cannot be inferred uniquely from three numbers.

For each matching family the demo shows the first adequate grade and size, the limit used and the source PDF page. A saddle requires an exact nominal series or listed row thickness. Where a printed roller stand requires a mating roller the lower limit governs. Where a table provides no temperature curve, the demo uses only 20 °C. The 1050 and 1200 steel bores require exact 1066.8 and 1219.2 mm OD respectively and are limited to PR1 and PR3. Cryogenic results cover vertical bearing for the selected density and cradle length. Ancillary checks, materials, combined loads, movement and project approval remain separate.

Select a component from **Support arrangement** to screen individual parts. The component entries cover 50 additional families. Enter hot load, movement, direction and permitted variation for variable springs. Choose the mounting style and movement for constant supports. For struts use centre distance, for matching hardware specify a thread, and for overstraps specify a single load direction. Slide bearings use the 25 °C load band and movement in both directions. A 20 °C demonstration is used where no temperature range is published. The component rating does not establish the capacity of the example carrier, connecting parts or complete installation. Load and installation checks remain with PHS.

The isolated PHS-PICK-V1 format contains no project credentials or approved schedules. The client calculates candidates and the simulator checks the selected table entry independently before generating its drawing. The gallery scaling rule is disabled for catalogue selections. Riser spacing, saddle length, mounting hardware and cryogenic outlines are visual examples where the final installation requires project data. For the simulated adjustable roller stand the maximum setting is displayed.

From the site directory run `node scripts/demo-sizes.mjs` to regenerate the native rating data. Supply a second output path as the first argument to export a fixture with every configuration. Use `Simulate --size-audit <fixture.json>` in the standalone harness to check each adapter. The audit uses a small positive load for geometry coverage. The automated selection tests check rating boundaries separately.

### Change a simulated fit

Edit the outside diameter (20–1,220 mm), insulation thickness per side (0–200 mm) or load (0–250 kN) in **Simulation inputs**. Choose a DN preset or enter a custom OD. Values accept two decimal places. The selected connection runs first. The rest of the 99 products follow even when a filter is active. **Reset samples** restores the original examples. Changes stay in this tab. To keep a copy, download the inputs or results before leaving.

Each edit rebuilds the original geometry about the pipe axis. Most seats fit the OD plus twice the insulation. TR, PTB and LUG sit against bare pipe in a cutaway. A load factor widens or narrows the assembly along the pipe relative to a 5 kN example. The viewer and CSV report the full axial extent of the returned support geometry. The catalogue illustration stays at its original proportions.

These limits are for visualization only. The model does not calculate capacity, stress, spring rate, insulation bearing strength or a purchasable size. The isolated simulation readers accept the new PHS-FIT-V1 input format. The settings cannot publish a product, grant an approval or change a live project.

A mounted assembly can include a pipe clamp, saddle or other hardware. A rod fitting or structural anchor never becomes a direct pipe attachment. The original Blender fittings and source hashes are listed in source/geometry/tour-parts.json. Catalogue illustrations and simulated fittings complete the layouts. Contact checks allow designed clearances in the applicable clamp reference drawings. Dimensions, mounting details and the illustrated combinations have no engineering approval. They do not enable live connections.

Open [the approved sample](https://pipehangers.co.in/?demo=6adbf732-dff3-4377-90f4-4facddfb80e5&range=workbook#plugins) with a designer or manager account. All three adapters run automatically against current demo approvals. **Run checks** repeats them. Pick a product and a host in the 3D viewer or choose **Play all**. Use **Play 8 mounts** to start at the special assemblies. Use **Joint** for a close view or the layers control to see through the pipe. The replay uses the mesh, axis and location read back from the simulated host. The animated approach illustrates matching. It does not prescribe a field installation sequence. The separate catalogue view shows the product family. To test another workbook, start **New demo**, submit as designer, approve as manager and open **Plugins** in that exercise.

The browser runs the PlantStore, E3DStore and SmartStore C# implementations under WebAssembly. Simulated pipes, host transactions and saves are disposable. The eight special exercises use the approved demo dimensions and original Blender fasteners. The struts use the barrel, adjusters and eyes from rigid_strut.blend. The pin brackets adapt UA1M12 lugs from ua1_lug.blend. The anchors use UA5M12 plates from ua5_ceiling_plate.blend. The snubber uses HS.glb and the counterweight uses the PHS catalogue stack. The other fittings, guides and offsets are training reconstructions. The simulation checks for contact at the bare pipe surface on host readback. The TR view shows a removable section of insulation. Arm ratios are preserved with illustrative lever lengths. Live special interfaces retain their clearance geometry. The results describe simulated environments. Licensed installations and site schemas still require commissioning.

For offline training choose **Download inputs**. Before pairing, press **Plugin demo** in any of the three desktop link windows and select the downloaded JSON file. The offline preview builds the geometry and resolves a synthetic pipe in memory without reading or writing the open model. The file is a training snapshot. It cannot grant approval. Fetch new inputs after a revision or suspension.

To run the full adapter tests independently with .NET 8, run `dotnet run --project source/simulations/Simulate.csproj -c Release -- --demo PHS-demo-inputs.json` from the extracted package.

## Managed projects

This version accepts schedule version 4 for the 21 engineering workbook cases. After independent approval, choose the exact released configuration in Parts, confirm the line conditions and add its pipe reference. Legacy clients cannot bind this new schedule. The server revalidates its revision on each exchange. A suspension or superseding release requires a new project check.

Special assemblies use a straight-pipe coordination interface. Two rings show its mounting region. STRUT-RISER uses a vertical line and TR requires the exact insulation. All other special interfaces are horizontal and bare. One configuration is current per case. Never infer design loads, welds, movement restraints, offsets, anchor reactions or manufacturing geometry from these references. A site-specific adapter and project engineer review remain required.

Use a disposable project and a copy of the plant model. No connector has been run inside a licensed plant application. These packages are unsigned. Have the CAD administrator review the source, sign or approve the files using the site's security process, and test before distribution. Keep the original PHS Link 1.2 for standard AutoCAD.

| Host | Delivered | Native scope and dependencies |
| --- | --- | --- |
| AutoCAD Plant 3D 2026 x64 | Compiled .NET 8 PHSPlantLink.bundle and source | PHSPLANT command, linked Support entities in a metric piping project. Requires installed Plant 3D. |
| AVEVA E3D MODEL | CAF IAddin source and shared .NET Framework DLL | Build with matching AVEVA assemblies. The template assumes an editable POS, stable owner and a supported position factory. |
| Hexagon Smart 3D | BaseModalCommand source and shared .NET Framework DLL | Build with Programming Resources and the installed version's assemblies. The template requires a writable support position and an approved command and transaction context. |

## Geometry and automatic pipe connections

Open PHS-Geometry.html online or offline. Filter the 99 family entries by direct pipe connection, attachment through a support assembly or manual review. Use the catalogue link for the relevant figure. The 13 direct examples use the same mesh generator as the plug-ins. Riser samples use the minimum listed E and F as a demonstration only.

The 99 entries comprise 20 Blender-derived templates, two parametric clamp families with Blender fasteners, two existing GLB references and 75 catalogue illustrations converted from the PHS site. Some entries share a parent model. Type G shows the rod subassembly. Eleven further families have parametric geometry when a verified part number and the required inputs are present. PBH plates use a separate 21-row schedule for the heavy-duty option. The displayed PBH webs and stiffeners are schematic. The 3D preview of PBL shows its light-duty option.

**Engineering limits.** These models are for coordination. Parts are scaled to the project envelope. The original Blender meshes are illustrations, with no implied dimensional or load certification. The PA2 and PA3 straps use the catalog OD and tab dimensions with an illustrative plate gauge, lower bolt offset and fastener proportions. Do not machine, order, approve or stress-check a product from these graphics.

| Source | Use in the pilot |
| --- | --- |
| Thanjavur Blender product library | Variable hangers and Type F supports, the Type G rod subassembly, rigid strut, HFMT, pipe base and clamp base. The bolt and nut in phs_clamps_horizontal.blend are used on the two clamp families. |
| Original PHS suspended constant model and converted ancillary Blender references | H1, RA1, RA2, RA4, RA7, RA8, RA9, RA13 and UA1 through UA5. A hanger rod identified by RA2 is rendered from its rod template. |
| [Complete PHS catalogue](https://pipehangers.co.in/catalogues/complete.pdf#page=131), PDF pages 131–159, and [Pipe clamps and ancillaries](https://pipehangers.co.in/catalogues/pipeclamps-ancillaries-load-group.pdf#page=14), PDF pages 14–42 | 210 PA2 and 1,043 PA3 exact codes. OD and A–E drawing values matched between both books. The digital index confirmed the code, nominal bore, OD and page. |

Reference graphics do not lift engineering holds. A family illustration can appear without an eligible contact. Unknown sizes, site-defined parts and compound variants require review. The existing selection and rating holds remain in force. **Export 3D** writes the available detailed bodies only, in a new Wavefront OBJ file in millimetres. Each object name includes its occurrence ID. This export excludes the pipe and envelope-only parts. It carries no live associations.

### Engineering approvals

Open [Engineering clarifications](https://pipehangers.co.in/#manage/engineering) using a catalog team account. Designers submit values per code with drawing and revision. A separate manager checks the source, dimensions and limits. A returned or pending change leaves the last approval in force. A manager can suspend the active revision with a reason. Hide or archive also prevents distribution while the product is unavailable.

Approved connection rows extend the baseline below. Release 0.7.1 provides 97 roller, 84 protection saddle and 76 cryogenic shoe size reviews plus two temperature-restricted PA7 reviews. Only manager-approved sizes with a matching project can use the new models. Family notes never activate a connection.

The eight additional size reviews require a revision-controlled pipe specification from PHS and a version 0.7.1 or newer client. The only supported large steel sizes for PR1 and PR3 are DN1050 at 1066.8 mm OD and DN1200 at 1219.2 mm OD. [Steel dimensions](https://assets.victaulic.com/assets/uploads/literature/16.16.pdf#page=4) establish the dimensional cross-reference. Confirm the pipe standard, material and governing support drawing. Rounded metric diameters are excluded.

The [PHS cryogenic chart](https://pipehangers.co.in/catalogues/phspl-cryogenic.pdf#page=2) lists the half-inch row as Nom. 12.5. Select DN15 for this specific [21.3 mm steel pipe](https://assets.victaulic.com/assets/uploads/literature/G-109.pdf#page=65). The software retains the original loads. The historical 12.5 input can still show the source table but cannot connect. Review the selected line class independently. No other pipe materials or outside diameters inherit these approvals.

Use the exact PR2 height. PR3 references the short PR1 roller. Confirm PR5/PR6 chair and roller dimensions from the assembly drawing. The stepped roller profile and webs illustrate clearances only. Check travel and confirm the host link permits sliding. For PCS enter the actual installed insulation separately from the nominal series. Its mating roller requires a separate check. For CGS match the approved DN, variant, density, thickness and length. One configuration per variant and DN can be active at a time. The 60° bearing zone carries no uplift or lateral rating. No fabricated weld, guide, thermal movement or load transfer is implied. The PA7-450-12-490 model is limited to 0–400 °C. PA7-800-9-600 is limited to above 350 °C through 600 °C. Confirm all service limits separately.

New PS and seat interfaces use schematic clearance envelopes. Confirm the specific assembly and movement before use. The design preview is illustrative. These are coordination links only.

Use **Add pipe reference** in an eligible drawing after checking the revision and service conditions. Managed mode retrieves the approved profile from PHS on sync. Each approved reference is tied to one code and revision. Use the updated 0.10.1 client and a clean review model. Stale, suspended or incompatible references stop sync. Inspect any existing native connection separately. Recreate the pipe reference after changing a governing revision. No project files are rewritten on approval.

### Pipe interface coverage

| PHS family | Codes | Eligible layout |
| --- | ---: | --- |
| PA2 / PA3 | 210 / 1,043 | Suspended hanger or standalone pipe attachment |
| PA4 / PA6 | 125 / 506 | Vertical pipe with project E and F dimensions |
| PA7 | 730 | Vertical flat plate with project E and F, checked lugs and matching plate opening |
| PA20 / PCL | 12 / 10 | Standard upright base and horizontal bare pipe only |
| PA8 | 19 | Grip U-bolt only |
| PA10 | 20 | Clevis hanger |
| PA22 | 43 | PA22 or PA23 hold-down. Fit only |
| RY3 / RY4 / RP5 | 559 / 878 / 786 | Standard rigid strut clamps |

See source/geometry/coverage.csv for all 99 decisions and source/geometry/contacts.json for 105 excluded size records including 98 PA7 entries. PA9 is non-grip. PA7 requires a lug and plate interface. Direct attachment covers bare pipe only. The 4,941 codes are possible pipe associations. Each project still requires an independent service and load assessment. Blocks, welds, other interfaces, movements and pipe routing remain subject to review.

The extended schedule reconciles the [dynamic clamp book](https://pipehangers.co.in/catalogues/dynamic-restraints.pdf#page=10) pages 10–61 with the complete book pages 68–119. [Ancillary book](https://pipehangers.co.in/catalogues/pipeclamps-ancillaries-load-group.pdf#page=43) pages 43–60, 90–91 and 96–97 correspond to complete book pages 160–177, 204–205 and 206–207. PA8 and PA10 use a unique PHS DN to OD cross-reference. Missing and conflicting values are excluded. No radius is rounded up to fit a pipe.

The additional schedules were checked against the [PHS clamp book](https://pipehangers.co.in/catalogues/pipeclamps-ancillaries-load-group.pdf#page=61) pages 61–76, 95 and 97, the [complete book](https://pipehangers.co.in/catalogues/complete.pdf#page=178) pages 178–193, 205 and 207, the 2010 book and PHS PDMS data. Source fingerprints are in review.json. The 752 rows in verified.csv have the same column order as contacts.csv. They are reviewed inputs. Hold a row if the catalogue editions or PDMS parameters change.

PA6-150-4-600 has conflicting OD values of 168.0 and 168.3 mm. It is excluded from both attachment and OD inference. The other 126 indexed DN150 records agree at 168.3 mm. This clears the opening of PA8-150 and the cradle of PA10-150. Use the published hanger geometry, as legacy secondary hardware dimensions differ. PS1 through PS4 still require a governing revision because the printed base dimensions disagree.

The fields in contacts.csv follow the source dimensions below. Unused fields are zero. The contact span is the minimum axial length checked for alignment. Allow extra space for the actual assembly, tooling, nuts and movement.

| Group | A, B, C, D, span, F, G, H in the file |
| --- | --- |
| PA4 and PA6 | Bolt, gap, hole offset, maximum E, minimum E, minimum F, maximum F, unused. Project E controls the actual span. |
| PA7 | Eye diameter, B, clear opening from PDMS, maximum E, minimum E, minimum F, maximum F, signed C. E controls the axial check. |
| PA20 and PCL | Base width, base depth, centre height, clip opening, axial envelope, clip thickness, clip width, foot thickness for PA20 or PBL section height for PCL |
| RY3 and RY4 | Pin, B, pin elevation, D, greater of D and E, F, unused, unused |
| RP5 | Pin, B, pin elevation, D, D, unused, unused, unused |
| PA8 | Inside opening, leg pitch, C, D, thread diameter, unused, unused, unused |
| PA10 | A, suspension thread, cross bolt, inside radius, strap width, RTO, top and bottom thickness |
| PA22 and PA23 | Base height, bolt pitch, overall width, D, steel width, radius, hole diameter, plate thickness |

### Connect an eligible clamp

1. Start in a new disposable native model. Select **Manage assembly** before requesting an ordinary mapping code. Set the destination and aligned drawing origin. For Plant 3D use a saved metric piping drawing and the correct active nominal diameter.
2. In PHS Draw or CAD select an eligible size and check the project DN, OD and required insulation. On the Design or Parts panel choose **Add pipe reference** before pairing. The action converts the current layout to editable components. Enter both the project band width E and the rod centres F in millimetres for PA4 and PA6. For PA7 confirm E, F and the lug arrangement. Recreate the reference after changing those dimensions. For PA20 and PCL confirm the supporting clip and mount. PCL spacing, offsets, fasteners and web details are illustrative. This does not create a welded connection, a restraint calculation or the optional 45° orientation. Save and then start managed sync. The reference command is available when no pipe is present. Retain the generated pipe label, axis and identifier. A suspended PA2 or PA3 layout with a matching pipe already has its reference. The illustrated clamp center is 0.10 OD above the pipe center. Managed placement removes that drafting offset for the native contact point. Reverse conversion restores the drawing offset.
3. Enable **Connect verified pipe attachments** and confirm. The switch starts off. Use an existing straight north–south run with the approved insulation (bare unless PCS or CGS) for horizontal models or a vertical run for PA4, PA6 and PA7. The project and host each need exactly one candidate spanning the full checked interface. Host bore must match the row. The OD difference must be under 0.05 mm. Maximum center offset is 0.05 mm on each cross axis. The two segment ends may differ by at most 0.001 mm on each cross axis. These are conservative software comparison thresholds, not fabrication tolerances.
4. Check the displayed count and native relationship. No selection by proximity alone, pipe cutting, routing, new pipe creation, automatic detachment or reassignment is performed. A missing or ambiguous match, edited clamp layout, target change, or failed relationship check stops sync. Inspect the model after a failure before saving or re-pairing. The native pipe identifier stays local.
5. Disconnect before editing the attachment in the native host. Choose a different catalog code in PHS to change a clamp size. Existing box-only custom supports are not upgraded in place. Rebuild in a clean test model.

### Implementation status

- The compiled Plant 3D bundle uses SubDMesh bodies inside custom support blocks, queries metric Pipe objects and calls SupportHelper.ConnectSupport. It verifies the connected object via the native port graph. Confirm display, port behavior, persistence and undo in the exact Plant 3D build.
- E3D includes the shared engine, an OBJ exporter and a CAF bridge. Its default native object remains a BOX. Assign Addin.MeshProfile and Addin.PipeProfile from the approved MODEL extension for the specific project. The mesh profile must place the supplied local bodies relative to the owner and maintain them on update and removal. The pipe profile must enumerate supported branch spans, create the approved hanger or attachment relationship and return its stable native identity. See [AVEVA hanger data](https://help.aveva.com/AVEVA_E3D_Design/2.1/DMRM/DMRM5.09.548.html).
- Smart 3D requires the project catalog profile below. Implement IMeshProfile and IPipeProfile on the same catalog class. Bind the body list to an approved support symbol, resolve the supported pipe feature and return the actual relationship ID target. Verify [Smart 3D support placement](https://docs.hexagonppm.com/r/en-US/Intergraph-Smart-3D-Hangers-and-Supports/13/60679) with the site's administrator.
- Both site adapters must report all nearby straight spans, including ineligible candidates. Use a stable key, millimetres, a true outside diameter, integer DN and permission status. Set Tube.InsulationThickness to the measured radial thickness in mm, zero for bare pipe. Mark locked, unsupported or unverified runs as disallowed. Rebuild site adapters against the new assembly. A missing adapter disables automatic linking. Never install the simulation classes in the engineering host.

The source directory includes geometry/models.json with the source fingerprints, geometry/clamps.csv with the reconciled schedule, and geometry/catalogue.json with the document hashes. The two extraction scripts expect licensed source files and the project reference folder. No original Blender scenes, client records or vendor SDK libraries are redistributed.

## Managed assembly mode

This is a separate opt-in workflow for an isolated coordination model. It exchanges unrotated support geometry and part data. A changed envelope does not select or qualify a new catalog size. The engineering team must approve load capacity, material, clearances, connections and the actual vendor geometry before use.

1. Save a new private test project in [PHS Draw](https://pipehangers.co.in/#draw) or [PHS CAD](https://pipehangers.co.in/#cad). Use a disposable native model. Check the native setup below.
2. In the desktop panel choose **Manage assembly** before generating an ordinary mapping code. In the web editor open **PHS Link**, enter the managed window's code and choose **Link this project**. Fetch the project from the desktop and check the tag, project identity, destination and eligible count.
3. Enter the drawing origin as east, north and up in millimetres. This mode requires aligned axes. Native coordinates are (east + X, north − depth coordinate, up − Y). Width runs east, height runs up, and depth runs north. Pipe, beam, column, brace, channel, angle, plate and entries marked On hold or Unsized are excluded. A nonzero component angle stops managed placement. The limit is 150 occurrences.
4. Choose **Follow removals** only if this link may remove its own managed supports. Choose **Save the native project automatically** only if saving all pending work in the current document or transaction is acceptable. Both options start off. Confirm **Start managed sync** to create eligible supports. Use the same origin and project when reconnecting.
5. Add, copy or resize a support in Draw or CAD. The connector polls every four seconds while idle. The desktop **Copy support** button creates a new cloud occurrence one width plus 25 mm to the right. Check for clashes. **Resize** accepts width, height and depth in mm. **Remove** requires deletion permission and a confirmation. The project BOM and revision are recalculated in the cloud. An accepted desktop edit resets approval status.
6. Disconnect after inspecting the model and BOM. If the status reports a failure, stop editing and compare the project history with the open native model and the last saved copy. A cloud save and a native save are separate operations. The cloud revision can already exist after a native failure. A partial E3D or Smart 3D change may still be staged. Save or discard changes using the site's review procedure before reconnecting. Re-pairing refuses to overwrite divergent managed objects.

### Host behavior in managed mode

| Host | Creation and resizing | Removal and saving |
| --- | --- | --- |
| Plant 3D | Open a saved millimetre DWG. Select the correct nominal size in Plant and verify it in the destination before starting. Each eligible occurrence creates a native custom Support containing detailed geometry where available and a rectangular envelope otherwise. Resizing replaces a free support, preserving its PHS occurrence ID. Its Plant handle and row can change. | Connected supports or added graphics block changes. A verified erased ObjectId can propagate deletion while the session is live. The opt-in QSAVE checks document identity, the save event and a nonempty file. This saves the entire DWG. |
| AVEVA E3D | Select a dedicated, claimed, aligned EQUI as the current element before fetching. The adapter creates coordination BOX children and sets POS, XLEN, YLEN and ZLEN. Native mesh presentation requires the site profile. These are model envelopes, separate from a fully specified hanger assembly. | Removal targets owned BOX elements. Direct edits to the lengths and position can return to the cloud. The optional MDB SaveWork call may commit other work. Use an isolated test MDB. |
| Smart 3D | The catalog profile supplies placement and approved size rules for native project supports. The adapter converts mm to metres and exchanges object identity, dimensions and placement. | Only profile-approved deletion and commit calls are permitted. Automatic commit is blocked unless CanCommit confirms a safe project context. Without the site profile, managed operations are unavailable. |

Raw native copying can duplicate ownership markers. Use **Copy support** instead. Missing objects in E3D and Smart 3D stop the exchange because a missing query result is insufficient evidence of a deletion. Use the managed Remove command or remove the component in the web editor. Existing manually mapped objects are outside managed mode.

### Vendor configuration

Plant 3D uses a dedicated PHS_MANAGED_V2 extension dictionary record and checks the host handle and PnP row. It does not automatically attach to piping or change existing specifications. The custom support uses the current Plant nominal diameter. Use a separate drawing for each nominal size and check the result with your Plant administrator.

For E3D configure writable text attributes :PHSPROJECT, :PHSREF, :PHSUID, :PHSFAMILY, :PHSPART and :PHSGRADE on BOX elements. Provide space for identifiers and at least 96 characters for text. Verify the project-specific UDA definitions, member enumeration, claim rules, box axes and MDB SaveWork overload on the target release. See [AVEVA database modifications](https://help.aveva.com/AVEVA_Everything3D/2.1/NCUG/NCUG4.05.10.html).

For Smart 3D implement ISmartCatalog in Adapters/VendorStores.cs in an approved site extension. Assign PHS.Smart3D.LinkCommand.Profile to a factory returning that implementation during startup. Supports must return a complete owned set in a pinned model, and Validate must enforce the catalog, association, checkout and transaction rules. PlaceSupport must return a fresh support. Map width, height and depth through the project's native parameters. Only commit an isolated, approved transaction. Each object must expose ObjectID, a writable position, and IJUAPHSLink text properties PHSProject, PHSRef, PHSUid, PHSFamily, PHSPart and PHSGrade. The in-memory catalog in simulations is for testing only.

### Repeat the simulated checks

From the extracted source directory with .NET SDK 8 run the following commands in PowerShell.

    .\build.ps1 -Target Simulate
    .\build.ps1 -Target Test
    dotnet run --project simulations/Simulate.csproj --configuration Release -- --all

The --all option exercises correct fit, wrong OD and wrong nominal bore on every scheduled code for each host. To use the web project fixtures, run tests/plant-contacts.test.mjs with PHS_SIM_FIXTURES set to an output JSON path from the site repository. Append --phs-rows and that file path to the --all command. The source data extraction and viewer build scripts need the PHS web repository and original data assets. The extracted kit is sufficient to run the standalone simulation.

Generate the web assembly library by appending --web-geometry and the target file path instead of --all. Draw and CAD load these bodies on demand for matching, unrotated layouts. The coordinates refer to the plug-in surfaces. The export checks quantization against those graphics, without any claim about physical part accuracy. The family viewer shows one example per direct connection family.

The simulator compiles the managed sync code and Plant adapter against test-only interfaces, exercises E3D element and Smart catalog doubles, and saves temporary JSON snapshots. These checks do not write a DWG, perform licensed database operations or certify a vendor release. The web repository also includes scripts/managed-simulation.mjs for an isolated six-revision integration test with each host and the real project worker. Run it from the site root with Node after the simulator build.

## Map existing objects without managing their lifecycle

1. Sign in at [PHS Draw](https://pipehangers.co.in/#draw) or [PHS CAD](https://pipehangers.co.in/#cad). Open a saved project or save a new one. Close other editing sessions for the same project.
2. Open the appropriate desktop connector. Choose **New code**. In **PHS Link** in the browser enter the code from your own desktop and choose **Link this project**. The code is single-use. Keep it private.
3. Choose **Fetch project** on the desktop. Check the tag, project ID, version, units and coordinate system. Select an existing unconstrained support in the native model and the corresponding PHS component. The short occurrence ID distinguishes repeated parts. Use **Bind selected** for each required pair. Confirm all mappings before starting. To fix a wrong mapping, disconnect and pair again.
4. Record the plan angle in degrees from east towards north **before binding each object**. At zero, positive PHS X moves east, positive Y moves down and positive depth moves south. Mapping keeps each original placement and exchanges subsequent displacements. No automatic absolute georeferencing occurs.
5. Choose **Start sync** and confirm. Initial part number and grade come from PHS and replace any mapped metadata. Motion and text are checked every four seconds during an active session. To edit text in the panel, choose a mapping, change its part number or grade and select **Update part**. Finish or cancel edits before leaving the panel. Web changes autosave after an editing pause.
6. Verify revisions and the BOM. Save or commit the native model separately. **Disconnect** in the desktop or the web app before switching projects. Review both sides if an exchange was interrupted. Sessions expire after four hours. Bindings are held in memory and must be made again on reconnect.

Only component identity, part and material text, placement and inspection dimensions are exchanged with the native client alongside project ID, tag and version. No browser login or API key is stored in a DWG. Mapped edits reset engineering approvals to work in progress. An edited grade is a project override and requires engineering review. Catalog certification, host specification, routing, connections and other users' data are outside this exchange.

## Plant 3D 2026

On an approved test workstation, close Plant 3D and copy the supplied PHSPlantLink.bundle directory to the approved Autodesk ApplicationPlugins directory, for example %ProgramData%\Autodesk\ApplicationPlugins. Keep the folder structure intact. Start Plant 3D 2026, open a piping project in millimetre model space and run **PHSPLANT**. The manifest limits demand loading to Plant3D R25.1. No change to SECURELOAD, trusted paths or the existing AutoCAD installer is required by this package.

For ordinary mapping mode select one actual Plant Support entity with a valid piping data link. The plug-in checks its drawing, PnP row, handle and model space. It reads and writes Support.Position in WCS. PHS part and material text live in the support extension dictionary record PHS_PLANT_V1 and can be edited through this panel. This version leaves Data Manager, native material specifications and pipe connections alone. Save the DWG and verify the Plant project database manually. Disconnect, close Plant and remove only the PHSPlantLink.bundle directory to uninstall.

To rebuild from the source directory, use .NET SDK 8, AutoCAD.NET 25.1.0 and the [Autodesk base Plant 3D 2026 SDK](https://aps.autodesk.com/developer/overview/autocad-plant-3d-objectarx-sdk-downloads). The inspected 2026.2 download required System.Runtime 10. This build used the 2026 base reference PnP3dObjectsMgd 17.0.60.1.

    .\build.ps1 -Target Plant3D -Sdk 'C:\SDK\AutoCAD Plant 3D 2026 SDK'

## E3D and Smart 3D build kits

These are uncompiled host entry points. The shared library compiles separately. The following examples assume Windows x64 and .NET Framework 4.8-compatible vendor APIs. Use matching assemblies for the exact host release. Adjust the bridge and project settings if a newer runtime is required. Run from source in an approved PowerShell environment. Replace example directories with licensed local installations.

    .\build.ps1 -Target Test
    .\build.ps1 -Target E3D -Sdk 'C:\Vendor\E3D\bin'
    .\build.ps1 -Target Smart3D -Sdk 'C:\Vendor\Smart3D\Common\Client\Bin'

For libraries split across folders, supply -References with an explicit array of full DLL paths instead of -Sdk. Build output is in out. Keep the resulting PHS.E3D.dll or PHS.Smart3D.dll beside that build's PHS.PlantLink.dll. No vendor redistributables are included. The compiled shared DLL alone cannot register a host command.

### E3D

Use the [AVEVA CAF add-in interface](https://help.aveva.com/AVEVA_E3D_Design/2.1/NCUG/NCUG2.03.02.html) and [MODEL configuration procedure](https://help.aveva.com/AVEVA_E3D_Design/2.1/NCUG/NCUG2.03.10.html) for your release. Register the full path of PHS.E3D.dll as one string in the test profile's DesignAddins.xml. Preserve existing entries. Restart MODEL, select the support as the current element and use the panel. Closing the panel minimizes it. Disconnect before leaving MODEL. Remove the added entry to unregister.

Verify DbElement, REFNO, OWNER, GetPosition, SetAttribute and the POS representation on that release. Use only claimed, writable test elements in a stationary, aligned owner in mm. Do not reparent objects or change the current model during a session. Optional project metadata uses site-defined text UDAs **:PHSPART** and **:PHSGRADE**. Without that checkbox the part and grade are exchanged in the panel only. Review model changes and use the site's Save Work process.

### Smart 3D

Use the vendor's [Custom Commands and Programming Resources](https://docs.hexagonppm.com/r/en-US/Intergraph-Smart-3D-Common/14/290762). Register PHS.Smart3D.LinkCommand from PHS.Smart3D.dll in the test profile's Custom Commands. Verify the correct command base class and modeless window lifecycle on that release. Remove the command entry to unregister.

Verify ObjectID and a writable Position, Origin or Location in metres for the site's support class. A detached point must expose readable double coordinates and a supported constructor or factory. For a constrained support, implement a vendor-approved placement adapter before enabling synchronization. Optional property binding expects the site-defined interface **IJUAPHSLink** and writable text properties **PHSPart** and **PHSGrade**. With it off, part and grade are exchanged in the panel only. No shared transaction is committed or aborted automatically. Verify staged writes, Compute, approval and commit with the site's administrator. Hosts requiring an active transaction on each callback need their own dispatcher before use.

## Acceptance checklist for each host version

- Record release, assembly versions, permissions, units, frame and owner. Use two disposable supports and a third unbound one. Confirm that only the intended project and native objects are linked.
- Verify no movement on start. At zero plan angle, move one support +10 mm east, +20 mm north and +30 mm up. Confirm PHS changes of +10 X, −30 Y and −20 depth. Repeat in reverse from both web editors and with a 90° plan rotation. Verify the other objects remain unchanged.
- Change a test grade and part number from both directions. Verify the BOM, retained quantities, prices and notes, and reset approvals. Check mapped native fields where enabled. Save and reopen both models and confirm persistence.
- Check a locked or constrained support, deleted mapping, size or rotation change in PHS, a conflicting browser revision, disconnection and expired code. Inspect both models after failures. Individual object writes can succeed before a later failure. There is no cross-system rollback. Review staged changes before committing.
- Record results for native undo, project switching, permission loss, loss of connectivity and re-pairing. Obtain the site's engineering and CAD administrator acceptance before production.

- In managed mode verify creation, read-back, resizing, removal and a save followed by reopening in a fresh process. Record native object identities before and after replacement. Check the safety stops with an unrelated object, a deliberately denied save and a database permission change.
- In ordinary mapping mode, dimension and rotation changes still stop synchronization for review. Native saving remains manual in this mode.
