# Pipe Hangers & Supports

[Live application](https://pipehangers.co.in/) · [Illustrated user guides](https://docs.pipehangers.co.in/) · [Installation and hosting](handbook/operations.md) · [First project and staff workflows](handbook/workflows.md) · [Engineering review](STANDARDS.md)

Explore 99 hanger and support families, check a proposed duty against published tables, assemble a support in PHS Draw, then reopen the same project in PHS CAD. The application also manages catalogue changes, engineering data returns and desktop connections.

[![PHS digital catalogue with product search and product cards](docs-site/dist/media/catalog.jpg)](https://pipehangers.co.in/#catalog)

## Choose how to use PHS

| Goal | What you need | Where to start |
| --- | --- | --- |
| Browse products, view the factory or use the selector | A current desktop or mobile browser with WebGL 2 and graphics acceleration | [Catalogue](https://pipehangers.co.in/#catalog) · [Selector](https://pipehangers.co.in/#selector) |
| Save assemblies and drawings on the hosted service | A separate PHS email and password account per person | [Projects](https://pipehangers.co.in/#projects) · [Draw](https://pipehangers.co.in/#draw) · [CAD](https://pipehangers.co.in/#cad) |
| Run the whole web application on one computer | Git, Node.js 24.12+ or 26, npm, a browser and network access for the initial dependency download | [Local setup](#install-on-a-new-computer) |
| Host a shared installation | HTTPS, a Workers-compatible backend, static assets and a D1 database. A Cloudflare example is provided | [Deployment](handbook/operations.md#shared-deployment-with-cloudflare) |
| Manage products, product codes or engineering data | Two different verified accounts with server-assigned roles | [Review workflow](handbook/workflows.md#designer-and-manager) |
| Rehearse an enquiry with seven departments | The local build and a browser | [Start SupportIQ](#run-supportiq-locally) · [Illustrated workbench guide](https://docs.pipehangers.co.in/#iq-workbench) |
| Connect a desktop CAD installation | The relevant licensed Windows software and a connector built for your server | [AutoCAD](autocad/README.md) · [Plant integrations](native/README.md) |

The web app runs without AutoCAD, Blender, Excel, Python, IIS, Apache, a separate SQL server or a cloud account. Local storage uses Node's built-in SQLite. The repository includes the 3D models, 71 PDF documents, factory media, plugin packages and browser simulations. Allow about 3 GB for Git, dependencies and the build, plus space for optional desktop SDKs.

The first `npm ci` downloads six Excel files from the PHS website and verifies their SHA-256 checksums. The installer can also retrieve the original release copies from GitHub. A repeat install reuses matching local files. If install scripts are disabled, run `npm run prepare` before testing or building. Keep completed returns outside the checkout. Anything in `public/` can be served to visitors.

## Install on a new computer

1. Install [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org/en/download) with npm. Use a 64-bit installation. In a new PowerShell, Command Prompt or terminal window, run the following commands. Public cloning needs no GitHub login.
2. Start from a folder where you want the new `pipehangers` directory to be created.

```sh
git --version
node --version
npm --version
git clone https://github.com/ssathvick/pipehangers.git
cd pipehangers
npm ci
npm run dev
```

3. Leave the terminal running. Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) and choose **Catalog**. A fresh database starts with 99 published products. Use the same host spelling each time so the browser keeps its session.
4. Open [Projects](http://127.0.0.1:5173/#projects) to create a **local** account. Use a unique password of at least 15 characters and keep the recovery code. The hosted service and this installation have independent accounts and projects.
5. Press **Ctrl+C** to stop the server. To return later, open a terminal inside the repository and run `npm run dev` again. On Windows, use `npm.cmd` in place of `npm` if PowerShell blocks the script launcher.

**Do not expose the Vite development or preview server to a LAN or the internet.** For several people to use the same projects and approvals, install one HTTPS deployment as described in [Operations](handbook/operations.md). A static file host alone cannot serve the authenticated APIs.

### Hosted account email

Open the [illustrated account guide](handbook/account/README.md) for screenshots and instructions. Select **Guided tour** on the sign-in screen or in **My projects** to practise. The tours use sample screens and store progress in the current browser. They do not send email or change an account.

| Task | Instructions | Interactive practice |
| --- | --- | --- |
| Register for PHS Draw and PHS CAD | [Create an account](https://docs.pipehangers.co.in/#registration) | [8 steps](https://pipehangers.co.in/#projects/guide-register) |
| Verify an existing email address | [Confirm your address](https://docs.pipehangers.co.in/#verification) | [5 steps](https://pipehangers.co.in/#projects/guide-verify) |
| Reset a forgotten password | [Use a verified email](https://docs.pipehangers.co.in/#password-reset) | [9 steps](https://pipehangers.co.in/#projects/guide-reset) |
| Use a saved recovery code | [Backup recovery](https://docs.pipehangers.co.in/#password-reset/s2) | [7 steps](https://pipehangers.co.in/#projects/guide-backup) |

On [PHS Projects](https://pipehangers.co.in/#projects), new users confirm their email before creating a private account. Existing users can select **Verify email** in My projects to enable email recovery. Registration, password reset and approved SupportIQ notifications use `info@pipehangers.co.in` for sending and replies.

For your own deployment, follow [Account email setup and delivery checks](handbook/email.md). Apply migration `0011` and configure the Worker secrets before opening registration. The local Vite preview uses separate accounts and sends no email.

### Run the checks and production preview

Stop the development server first so both processes do not share the local database.

```sh
npm test
npm run build
npm run smoke
npm run preview
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). The smoke check runs against a temporary in-memory database. It checks the built application, all public listings and thumbnails, the PDF checksums, the consolidated workbook, both staff roles, demo response headers, project save and reopen, and denial of access to another account. Use a clean clone for a release check.

### Run SupportIQ locally

After `npm ci` and `npm run build`, run the following command from the checkout.

```sh
npm run supportiq
```

Open the address printed in the terminal. The temporary login file is outside the repository. Sign in as Engineering, select **Guided tour**, choose an enquiry, then open **Workbench lessons**. Sign out to switch roles or use separate browser profiles. Keep the terminal open until everyone finishes. Stopping the server ends the session and clears the in-memory database.

The three samples use the training numbers 22925, 23495 and 23924 with one illustrative line each. The original customer schedules, correspondence, price sheets and hosted logins stay private. Exercises that compare the original quantities, documents or approvals require a separate authorised practice pack. [Local and shared setup](handbook/operations.md#supportiq-workspaces) covers both options.

| Workbench task | What to check |
| --- | --- |
| [Calculation validation](https://docs.pipehangers.co.in/#iq-validation) | Compare the reference formulas and investigate differences before reviewing a drawing. |
| [Mail and document intake](https://docs.pipehangers.co.in/#iq-reader) | Open an exported message or schedule. Check OCR results, signs, units and item tags against the source. |
| [Cost and revision history](https://docs.pipehangers.co.in/#iq-master) | Purchase proposes a rate revision, the Director decides it and Engineering checks the impact on the draft. |
| [Tender schedules](https://docs.pipehangers.co.in/#iq-tender) | Review clauses, drawings, inspection requirements and price holds before exporting a customer draft. |
| [Order and handover](https://docs.pipehangers.co.in/#iq-orders) | Compare an order against the accepted revision. Assign discrepancies and record drawing and department decisions. |

To test the guided tours with Chrome installed, run `npm run test:tours`. The test uses separate desktop and phone browser contexts for each role and checks both tour modes across the three enquiry numbers.

### Pull a newer version

Stop the local server and back up `.phs-preview.sqlite` and any adjacent SQLite sidecar files to a private location. If `git status` shows your own edits, save them on a branch before updating.

```sh
cd pipehangers
git status
git switch main
git pull --ff-only origin main
npm ci
npm test
npm run build
npm run smoke
npm run dev
```

A pull updates the source. It does not copy user data, replace a hosted database or deploy to the live domain. See [upgrades and backups](handbook/operations.md#upgrades-and-backups).

### Read the manual locally

In a second terminal in the repository run `npm run docs` and visit [http://127.0.0.1:5174/](http://127.0.0.1:5174/). The [manual source and illustrations](docs-site/dist) are a complete static site. To use it from in-app Help, put `VITE_DOCS_URL=http://127.0.0.1:5174/` in `.env.local` before starting the app or building. The default Help destination is the hosted manual.

## What is included

| Area | Workflows |
| --- | --- |
| Company and product site | Three.js product scenes, an 18-location [360° factory tour](https://pipehangers.co.in/#factory) with fullscreen and separate-window viewing, manufacturing information, services, certificates, contacts and PDF resources |
| SupportIQ demo | Enquiry register, estimation, workbook approvals, notification previews, order handover, seven role-based tours and the Director's training report |
| Product engineering | Search by figure or part number, compare products, review source pages, change dimensions and service inputs, inspect 3D assemblies and eligible sizing results |
| PHS Draw | Start from a support selection, add linked parts, adjust the arrangement, check views, edit the drawing frame, review sheets, BOM and exports |
| PHS CAD | Reopen the same project, place and adjust parts, add steel and pipe geometry, use snapping, inspect location and drawing views, review the parts list and connect desktop tools |
| Projects | Email verification, password reset and backup recovery, private revisions, reopening, copies, archive and restore, conflict handling and linked project updates |
| Catalogue administration | Designer proposals for new or revised listings, part codes, visibility and archive. Separate manager review, return, approval and history |
| Engineering administration | One [21-sheet Excel return](https://pipehangers.co.in/PHS-Consolidated-Engineering-Return.xlsx), validation, scope and evidence review, release or suspension. Earlier templates remain available |
| Training and integration | Guided tours, isolated staff exercises, pipe and support simulation, two-way project checks, PHS Link for AutoCAD and Plant Link pilot adapters |

| PHS Draw | PHS CAD |
| --- | --- |
| [![Drawing workspace](docs-site/dist/media/draw.jpg)](https://docs.pipehangers.co.in/#draw) | [![CAD workspace](docs-site/dist/media/cad.jpg)](https://docs.pipehangers.co.in/#cad) |

## Architecture and source map

```text
Browser · React 19, TypeScript, Three.js
   |-- company pages, PDFs, models and plugin downloads
   |-- /api/*   -> Worker handlers -> D1 on a hosted instance
   |                               -> SQLite on loopback
   |-- Help     -> separate static documentation site
Desktop connectors -> HTTPS /api/cad-link -> paired project revision
```

| Path | Contents |
| --- | --- |
| [src](src) | React views, engineering tables, sizing, Three.js, drawings, import checks and exports |
| [src/published-listings.json](src/published-listings.json) | Public catalogue baseline with 99 entries. A new installation starts its own revision history at zero |
| [worker](worker) · [drizzle](drizzle) | Account, project, catalogue, review, simulation and link APIs with ordered SQL migrations |
| [public](public) | Runtime assets, catalogue PDFs, factory media, downloadable templates and packaged connectors |
| [autocad](autocad) · [native](native) | C# source, WiX setup, CAD adapters, geometry data, browser bridge and simulator tests |
| [scripts](scripts) · [tests](tests) | Build, preview database, verification, reference generation and regression tests |
| [docs-site/dist](docs-site/dist) · [handbook](handbook) | User manual, screenshots, local setup, server configuration and operational workflows |

The public baseline was captured from the published catalogue on 20 December 2026. It includes 29 added listings and 35 revised descriptions or specifications alongside the unchanged listings. Original engineering algorithms and managed catalogue entries are separate. Adding a model or publishing a listing does not qualify it for automatic sizing.

## Distribution and engineering limits

This is an independent source distribution. It excludes private accounts, passwords, client work, approval evidence, sessions, hosting identifiers, server secrets, backups and original network-share archives. It includes the web-ready assets and the reference processing scripts. Regenerating some assets requires the original licensed inputs. The operational site is deployed separately.

The AutoCAD installer is unsigned and configured for the hosted PHS endpoint. The other three plant integrations include simulators and pilot source. Check the [desktop requirements](handbook/operations.md#desktop-tools-and-simulators) before installing or pairing anything.

Use the [catalogue source notes](handbook/engineering-notes.md), [review scope](STANDARDS.md) and controlled PHS drawings when reviewing engineering output. Simulations, approximated shapes and software checks are preliminary. A qualified engineer must approve the actual design and release for fabrication.

The public repository does not grant a licence to reuse PHS branding, catalogues, models or third-party materials. Obtain the necessary permissions for redistribution. Included third-party notices continue to apply. Keep credentials, recovery codes, drawings and completed engineering returns out of public issues and commits.
