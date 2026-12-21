# PHS installation and operations

[Repository overview](../README.md) · [Using the application](workflows.md) · [AutoCAD](../autocad/README.md) · [Plant Link](../native/README.md)

## Decide where the data will live

| Installation | Web address | App and API | Data |
| --- | --- | --- | --- |
| Existing hosted service | https://pipehangers.co.in/ | Already deployed | Existing accounts and private projects |
| Local development | http://127.0.0.1:5173/ | Vite with the local API adapter | `.phs-preview.sqlite` in this checkout |
| Local compiled preview | http://127.0.0.1:4173/ | Vite serving the compiled browser files with the local adapter | Same SQLite file as local development |
| Independent shared site | An HTTPS name you manage | Built Worker, static assets, D1, a private R2 bucket and server roles | Your own D1 database and private uploads |
| Manual | http://127.0.0.1:5174/ or a static host | HTML, CSS, JavaScript, Three.js and media | No application database |

Choose one shared site for a team. Two copies of the repository on two computers have separate local databases. Source control never synchronizes project data. Use the same hosted origin for the web app, private API and linked desktop clients.

## Workstation setup

Install Git and a 64-bit build of Node.js with npm. The release checks ran with Node 24.24.0 and 26.15.0. Node provides TypeScript stripping for the test runner and `node:sqlite` for local storage. Use a supported Windows, macOS or Linux workstation and a current WebGL 2 browser. Only the Windows environment was exercised here. Keep hardware acceleration enabled. Prefer a local writable folder with a short path, outside a shared drive.

```sh
git clone https://github.com/ssathvick/pipehangers.git
cd pipehangers
npm ci
npm run dev
```

Open the address printed in the terminal. Use `127.0.0.1` consistently. Open `/api/catalog` and confirm the response has an `items` array. Opening `index.html` directly skips the API and the build tool. The first launch applies [the migrations](../drizzle) automatically. Port 5173 is fixed to avoid switching between origins silently.

For the manual, run `npm run docs` from another terminal. Configure `VITE_DOCS_URL=http://127.0.0.1:5174/` in the repository's ignored `.env.local` to point Help at the local manual. The locally served manual points back to the development app on 5173. Restart the app after editing this variable. Every `VITE_` value becomes public in a client build.

### Verify a new install

```sh
npm test
npm run build
npm run smoke
npm run preview
```

- `npm ci` installs from the exact lockfile and replaces the local dependency directory. Do not copy another computer's `node_modules`.
- `npm test` exercises catalogue accuracy, engineering rules, BOM, drawings, accounts, private revisions, reviews, workbooks and connector contracts.
- `npm run build` type-checks the UI, then creates `dist/client` and `dist/server/index.js`. The optional managed hosting manifest is intentionally absent in the public checkout.
- `npm run smoke` starts the built UI on loopback with an in-memory database. It creates temporary users, checks private access, verifies the supplied catalogue and files and closes the server. No real login is needed.
- `npm run preview` is for local inspection. Use the compiled Worker and a persistent database for a shared service.
- For an end-to-end manual check, use [the operator checklist](workflows.md#acceptance-checklist).

## Assign the two staff roles

1. Start the target instance. Create the designer and manager as **two separate PHS accounts** in separate browser profiles. A database begins with zero users. Keep the recovery codes in an approved password manager.
2. Confirm each person's identity and staff role through your organisation. On a hosted instance, complete [email verification](email.md) as well. The local Vite preview skips email delivery. Mailbox access alone never grants staff permissions.
3. While signed in as each person, open `/api/account` on that same site in a separate tab. For development use [the local account endpoint](http://127.0.0.1:5173/api/account). Check the returned email and copy only `account.scope`, the 64-character hexadecimal account identifier. Never collect passwords, cookies or recovery codes. Scope values are specific to that database.
4. Stop Vite. Set these variables in the same shell that starts the server. Replace both placeholders. Do not prefix them with `VITE_`. The adapter reads the shell environment, not a client environment file.

**PowerShell**

```powershell
$env:PHS_PRODUCT_DESIGNER = 'DESIGNER_SCOPE'
$env:PHS_PRODUCT_MANAGER = 'MANAGER_SCOPE'
npm run dev
```

**Command Prompt**

```bat
set "PHS_PRODUCT_DESIGNER=DESIGNER_SCOPE"
set "PHS_PRODUCT_MANAGER=MANAGER_SCOPE"
npm run dev
```

**macOS or Linux**

```sh
export PHS_PRODUCT_DESIGNER='DESIGNER_SCOPE'
export PHS_PRODUCT_MANAGER='MANAGER_SCOPE'
npm run dev
```

5. Refresh both sessions. In `/api/account`, check that `account.role` is respectively `designer` or `manager`. Open `/#manage` and `/#manage/engineering`. Use a third client profile to verify that it cannot access staff reviews.
6. Repeating the same value for both roles disables both. Remove a variable and restart the server to revoke that assignment. Only one account per role can be configured at once. For a hosted installation use Worker secrets in place of shell variables.

## SupportIQ workspaces

For a disposable rehearsal use [the local launcher](../README.md#run-supportiq-locally). It listens on loopback port 5239 or the next available port and assigns the seven roles automatically. It creates a fresh workspace each time. To start with an authorised SupportIQ JSON export instead of the short examples, pass its path after `--`.

```sh
npm run supportiq -- "../private/enquiries.json"
```

Keep the input and login file outside the repository. Never reuse a hosted password. The launcher uses temporary storage for uploads and progress. The ordinary Vite server keeps the SQLite database on disk but holds uploaded originals in memory, so use a private bucket for a shared deployment. Full rehearsal data and original attachments must come from the project owner.

For a persistent team, create separate accounts in the target database and verify their identities as described [above](#assign-the-two-staff-roles). Assign each account's scope to its server variable. Keep the catalogue designer and manager separate from these seven accounts.

| Team | Server variable |
| --- | --- |
| Engineering | `PHS_IQ_ENGINEERING` |
| Director | `PHS_IQ_DIRECTOR` |
| Sales Manager | `PHS_IQ_SALES_MANAGER` |
| Sales Assistant | `PHS_IQ_SALES_ASSISTANT` |
| Purchase | `PHS_IQ_PURCHASE` |
| Planning | `PHS_IQ_PLANNING` |
| Contracts | `PHS_IQ_CONTRACTS` |

Check `account.iqRole` in each session. Engineering can start a new workspace from `/?demo=workbook#supportiq/cloud` and share the resulting private link with the assigned team. When a positive `PHS_IQ_MANAGER_LIMIT` is configured and the Sales Manager is enabled, estimates below the limit route to that manager in new shared rooms. At or above the limit the Director reviews them. Without a limit the Director reviews all estimates.

Email and WhatsApp use simulation by default. The rehearsal does not issue quotes, place orders or release drawings for manufacture. Use the Director's training dashboard to review completed and pending lessons before resetting any progress.

## Shared deployment with Cloudflare

This is an example for a **new** deployment. It does not administer the original PHS hosting account, recreate its database or update its DNS. Use your own account and a separate database. Test in staging first. The application requires static content, a Worker entry point and D1. The runtime uses a CPU-intensive password verifier and handles large workbooks. Choose a plan with adequate CPU, memory, request and database limits. Test registration, recovery and a full upload on the actual plan before opening access. See [Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

### 1. Configure a staging account and database

Install the repository dependencies first. Run these commands from the repository root. The examples use Wrangler 4.176.0, the version checked with this release. Review the CLI account selection before making remote changes.

```sh
npm run build
npx wrangler@4.176.0 login
npx wrangler@4.176.0 whoami
npx wrangler@4.176.0 d1 create phs-engineering-example-db
npx wrangler@4.176.0 r2 bucket create phs-engineering-example-uploads
```

Copy [wrangler.example.jsonc](../wrangler.example.jsonc) to `wrangler.jsonc`. On PowerShell use `Copy-Item wrangler.example.jsonc wrangler.jsonc`. On macOS or Linux use `cp wrangler.example.jsonc wrangler.jsonc`. Set a unique Worker name. Replace the all-zero `database_id` with the UUID printed at creation. Use the same database name throughout if you change the example.

| Setting | Required target |
| --- | --- |
| `main` | `./dist/server/index.js` |
| `assets.directory` and `assets.binding` | `./dist/client` and `ASSETS` |
| `assets.run_worker_first` | `["/api/*"]` so authenticated and catalogue requests reach the Worker |
| D1 `binding` and `migrations_dir` | `DB` and `./drizzle` |
| Private R2 binding | `BUCKET` for SupportIQ attachments. Match the bucket name in the configuration and keep public access disabled. |
| `PHS_MAIL_SIGNING_KEY` and `PHS_RESEND_KEY` | [Account email secrets](email.md) for the Worker. Store them in the target environment only. |
| `PHS_PRODUCT_DESIGNER` and `PHS_PRODUCT_MANAGER` | Server-side staff scopes, assigned after users exist |
| `VITE_DOCS_URL` | Optional public manual URL, set before the frontend build |

### 2. Test the package and schema locally

```sh
npx wrangler@4.176.0 d1 migrations apply phs-engineering-example-db --local
npx wrangler@4.176.0 deploy --dry-run
npx wrangler@4.176.0 dev --local
```

Open the loopback address printed by Wrangler, check the catalogue and sign-in page, then stop it with Ctrl+C. Wrangler's local state is independent of both the Vite SQLite file and remote D1. Apply the twelve migrations from `0000` through `0011` in filename order through the migration tool. Migration `0011` adds the account verification timestamp and pending email codes. Only the Vite preview and development server provide local registration without mail.

### 3. Publish to the new staging environment

The following commands change the selected Cloudflare account. Confirm the target name and database first. Use a restricted staging address until setup and validation are complete.

```sh
npx wrangler@4.176.0 d1 migrations list phs-engineering-example-db --remote
npx wrangler@4.176.0 d1 migrations apply phs-engineering-example-db --remote
npx wrangler@4.176.0 deploy
```

Complete the [sender setup and inbox checks](email.md) before opening registration. Create and verify the two staff accounts on this deployment. Follow the [role setup](#assign-the-two-staff-roles) and paste one corresponding scope at each secret prompt. Keep them out of Git and CLI arguments.

```sh
npx wrangler@4.176.0 secret put PHS_PRODUCT_DESIGNER
npx wrangler@4.176.0 secret put PHS_PRODUCT_MANAGER
```

Confirm the role assignments from both browsers. Check the catalogue, test a disposable project and use the isolated demo for engineering approvals. Verify that a signed-out request to `/api/catalog/engineering` returns HTTP 401.

### 4. Attach a domain and the manual

- Under the deployed Worker's settings, add a custom domain in an authorised Cloudflare zone. Select a new hostname and verify HTTPS. Preserve unrelated DNS, MX and TXT records. Avoid caching `/api/*` or logging cookies, request bodies, recovery codes or linking secrets at a reverse proxy.
- Serve only `docs-site/dist` as a static site at the root of the documentation hostname. These files are maintained directly. No separate build is needed. For a different app domain, replace the hosted base address in `docs-site/dist/app.js` and the two corresponding links in `docs-site/dist/index.html`. Review links in the guides too.
- Set `VITE_DOCS_URL` to the public manual root, rebuild the web app and redeploy. Check a context-sensitive Help button. Verify that the API, assets, documents and private sessions all use the intended host.
- Before using desktop connections, follow the endpoint instructions below. Keeping the original binary downloads on an independent fork can direct users to the original service. Replace or disable these downloads before inviting users.

Cloudflare references are available for [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [static assets and request routing](https://developers.cloudflare.com/workers/static-assets/binding/), [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) and [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

## Desktop tools and simulators

No desktop CAD package is required for the browser lessons. Native builds are optional.

| Component | Requirements and procedure |
| --- | --- |
| PHS Link 1.2.0 | Full 64-bit AutoCAD 2026 on Windows. Extract [the archive](../public/PHSLink-2026.zip), verify its checksum and obtain CAD administrator approval for the unsigned all-user MSI. Save work and close the application before installing. Check `PHSABOUT` after restart. See [the connector guide](../autocad/README.md). |
| Rebuild the AutoCAD installer | Windows x64, PowerShell, .NET 8 Windows SDK, NuGet access for AutoCAD.NET 25.1.0 and WiX 5.0.2 with matching UI extension. Read [Build-Setup.ps1](../autocad/Build-Setup.ps1) before running it. |
| Browser simulation | Prebuilt WebAssembly and geometry live in `public/plant-demo-v1` and the model directories. Rebuilding the bridge is a separate task described by [the packaging script](../native/browser/package.ps1). |
| Plant 3D | Windows, .NET 8 and matching AutoCAD Plant 3D 2026 SDK. The [Plant Link archive](../public/PHS-Plant-Link.zip) contains the pilot bundle. Follow the vendor and site requirements before registering it. |
| AVEVA E3D and Hexagon Smart 3D | Matching licensed applications, vendor SDKs and assemblies, Windows tools, the .NET Framework compiler, project-specific adapter and transaction setup. See [the native guide](../native/README.md) for target-specific build flags, profiles and limitations. |

To run the source-level simulation checks, install the .NET 8 SDK, check `dotnet --list-sdks` and run the following commands from the repository root.

```sh
node tests/native-catalogue.mjs
node tests/native-frame.mjs
node tests/native-run.mjs
```

**Independent server endpoints.** The downloadable binaries point to `https://pipehangers.co.in/api/cad-link`. To pair against your own deployment, change the endpoint in [autocad/Link.cs](../autocad/Link.cs) and [native/Shared/Transport.cs](../native/Shared/Transport.cs), review displayed host names and links, then rebuild, verify, sign and distribute the replacement packages through your CAD administrator. Use a test DWG in a separate location. Desktop end-to-end behavior requires testing in the licensed hosts. A successful simulation does not verify a vendor installation.

## Upgrades and backups

1. Record the running commit with `git rev-parse HEAD`. Make a private backup and verify a restore in a disposable environment. For local SQLite, fully stop the process before copying the file and any sidecars. For hosted D1 use the provider's backup or export tools and record a recovery point. Store copies outside this checkout.
2. Review `git status`, preserve local changes on a branch and run `git pull --ff-only origin main` on main. Resolve diverged history deliberately. Avoid hard resets on a working installation.
3. Run `npm ci`, `npm test`, `npm run build` and `npm run smoke`. Review new migrations before starting the server or changing a hosted database. Preserve existing role settings and secrets.
4. Test your upgrades in staging. Back up before applying new remote migrations. Then deploy the matching Worker and static bundle together. Refresh the manual if it changed.
5. Verify a public page, a private project, a manager review and a test link. If rollback is necessary, restore a compatible application and database pair. A code rollback cannot undo database writes. Stop writes and preserve intervening changes before any restore.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `node:sqlite` missing or TypeScript import errors | Install the supported Node version, restart the shell, check `node -v` and reinstall with `npm ci`. |
| Port in use | Stop the previous local process or choose another port deliberately. Use the matching URL for browser sessions and documentation. |
| Blank 3D area | Enable WebGL 2 and hardware acceleration. Open the app through the HTTP server and check for missing models in the network panel. |
| Empty catalogue or HTTP 503 | Confirm the API is served, the local folder is writable or D1 has binding `DB`, and all migrations have run. Check CPU limits on account operations. |
| HTTP 401, 403 or 412 | Sign in again on the correct host. Check the two role scopes and reload tabs after changing accounts. Desktop pairing is disabled in demo mode. |
| Local project missing | Verify the checkout and database filename. A local login cannot access the production account database. |
| Engineering import fails | Use the current original workbook. Keep all 21 sheets and original IDs. Review the named errors and approval scope before resubmitting. |
| Local preview differs from development | Rebuild after code, assets or public environment changes. Check that the correct compiled bundle is being served. |
| Native host cannot pair | Check the endpoint, HTTPS trust, signed-in project, plugin version and host SDK. Never post codes or account information in a bug report. |
