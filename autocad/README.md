# PHS Link 1.2.0 for Windows AutoCAD 2026

## Install or remove

- Target is full Autodesk AutoCAD 2026 for 64-bit Windows. This release is unsigned. Check the SHA256.txt file and follow your CAD administrator's approval process.
- Extract the ZIP to a local folder. For an upgrade, close AutoCAD after saving your drawings. Run PHSLink-2026-x64.msi and choose Next, Install, then Finish. A Windows administrator must approve installation for all users.
- Start AutoCAD 2026 and open a drawing. Look for PHS Link on the ribbon. Choose About or type PHSABOUT to see the load time, process ID, assembly path and plug-in version. Manual NETLOAD is unnecessary.
- Installed files are in %ProgramFiles%\Autodesk\ApplicationPlugins\PHSLink.bundle. The MSI leaves SECURELOAD, APPAUTOLOAD, trusted paths, startup scripts and drawing templates alone. If company policy disables automatic loading, contact your CAD administrator. Avoid loading older DLLs manually.
- To repair or remove the plug-in, save your work, disconnect any session and close AutoCAD. Run the same MSI and choose Repair or Remove, or uninstall PHS Link for AutoCAD 2026 in Windows Installed apps. Project revisions and drawings are stored separately.
- The plug-in loads on startup. Private projects are never paired automatically.

## Connect

1. Save or open a private PHS CAD project in the web application. Keep an independent copy of important work.
2. Save a blank millimetre model-space drawing as a writable DWG in the desired folder. To resume with a saved linked DWG, use the corresponding cloud project at matching geometry. If versions differ, keep the DWG for comparison and link a fresh blank drawing.
3. On the PHS Link tab choose Connect or run PHSCONNECT. Enter the six groups shown in your own AutoCAD window under AutoCAD link in the browser. Link this project. Never pair a code supplied by someone else.
4. Choose Start sync or run PHSSTART. Check the project tag and the current DWG before choosing Yes. This allows PHS Link to save the entire drawing, including other unsaved edits. Use ZOOM Extents to see the 1:1 metric blocks.

## Local drawing saves

- PHS Link uses AutoCAD QSAVE for the first insertion into an empty DWG, each model update received from the cloud and each linked edit accepted by the cloud. Wait for the DWG saved message before closing or disconnecting. Use PHSSTATUS or About to check the last saved model revision.
- QSAVE uses the current AutoCAD format and backup settings. An idle poll or web-only price change does not trigger another save. Save unrelated edits normally. Only linked component data goes to PHS CAD.
- The original DWG must remain active, idle and writable. Disconnect before using SAVEAS to move or rename it. A missing or read-only file, a failed save or a changed destination produces a local warning. Cloud sync can still continue. Preserve your work with SAVEAS and verify the DWG before reconnecting.
- Network errors, unconfirmed edits and version conflicts can delay or prevent automatic saving. Keep a separate copy before closing if the cloud and local save statuses differ. Disconnecting cancels outstanding automatic DWG saves.

## Work with the link

- Move, rotate in XY, scale on positive axes, copy or erase PHS block references in model space. Keep 1 to 150 linked components. Use PHSSET to change a part number or grade. Changing a label never re-engineers the part. Verify sizing and thread compatibility.
- Once AutoCAD is idle, changes create cloud revisions and update modeled quantities. Manual quantity overrides on changed counts are removed. Other BOM supplements and pricing stay with the web project. Model changes clear checker and approval entries and set work in progress. Confirm every change before issue.
- After you confirm Start sync and PHS CAD shows Auto-save on, editing the latest version saves a cloud revision after a 1.2-second pause. Wait for Saved before leaving the editor. The active, idle drawing checks for changes about every five seconds. PHSSTATUS lists the last model received, including quantities.
- A new project needs its first cloud save. Earlier revisions, PHS Draw and unlinked projects still require an explicit save. Automatic saves pause while browsing projects, dragging a component or resolving invalid fields. If the network fails, keep the editor open for automatic retries. After disconnection, check for unsaved changes.
- The connector tracks whole components. Loose primitives, annotations, paper space, block definition edits, arbitrary imported solids, mirrors, tilted components and exploded geometry are outside its scope. Avoid editing block definitions. Check catalog limits and load paths independently.
- If versions diverge, preserve the DWG and unsaved browser changes. Use project history to compare and reconcile. Do not rely on undo across a sync. An expired, disconnected or conflicting drawing cannot silently replace newer data. Pair a fresh blank drawing if your DWG differs from the cloud.
- PHSSTOP ends local monitoring. Use Disconnect AutoCAD in the browser to revoke immediately, including after a crash. Only one project can be linked per running connector. The four-hour grant expires independently of browser sign-out. Sign-in is required to pair and revoke. A closed browser does not interrupt an active grant. If you close the drawing or AutoCAD, pair again.

## Scope and build

A random device secret stays in memory and travels in HTTPS requests to the specified service. The DWG stores part IDs and component data. The server authorizes an expiring session for one project via a public device identifier derived from the secret. No browser credentials, file paths, unrelated geometry or DWG binary are exchanged. The session allows edits to the linked assembly and exposes its tag and modeled components to that AutoCAD session. Share drawings only with authorized recipients.

The build uses the .NET 8 Windows SDK, Autodesk AutoCAD.NET 25.1.0 NuGet references, WiX Toolset 5.0.2 and the matching WixToolset.UI.wixext extension. See Build-Setup.ps1 for the build and verification steps. The package includes only the PHS connector, manifest and user guide. Do not redistribute Autodesk runtime libraries. Review use only. This connector does not certify an assembly for fabrication.
