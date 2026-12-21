# PHS account email

[Installation](operations.md) · [Using PHS](workflows.md) · [Account screen](https://pipehangers.co.in/#projects)

The hosted application sends account messages through Resend. The sender is **Pipe Hangers & Supports**. Both the sender and reply address are **info@pipehangers.co.in**. Replies go to the existing cPanel mailbox. Catalogue enquiry buttons open the user's own mail app with that address filled in.

## Using a PHS account

The [illustrated account guide](account/README.md) shows the forms and links to four guided tours. For missing emails and expired codes, see [verification troubleshooting](https://docs.pipehangers.co.in/#verification/s2).

| Task | Steps |
| --- | --- |
| Register | Open **Projects → Create account**. Enter your email, select **Send verification code** and check your inbox. Enter the eight digits and a new password of at least 15 characters. Select **Verify and create account**. Store the separate recovery code in a password manager. Expect a welcome message. |
| Verify an older account | Sign in and open **My projects → Verify email**. Enter the code while signed in. The original projects stay with the same account. |
| Reset a password | Select **Forgot password? → Send reset code** for a verified address. Enter the latest code and new password, then select **Reset password**. Store the new recovery code and sign in again. Check for the password change notice. |
| Use backup recovery | Select **Forgot password? → Use a saved recovery code**. Enter your address, saved recovery code and new password. Save the replacement code. The local Vite preview opens this form directly. |

Each email code expires after ten minutes and allows five attempts. **Resend code** becomes available after one minute. A new code replaces the previous one for that action. Enter codes only on the site where you requested them. Password resets end existing sessions and active CAD pairings. Reconnect drawings after signing back in. Staff roles require a separate [administrator assignment](operations.md#assign-the-two-staff-roles).

## Deploying the sender

### 1. Check the target and the database

Use the [Cloudflare installation steps](operations.md) to select the Worker, D1 database and private bucket. Back up the target database before upgrading. Apply the numbered migrations through [0011_account_email.sql](../drizzle/0011_account_email.sql) once using the migration tool. Existing users retain their projects and can continue to sign in. They must confirm their address before using email reset.

The code includes PHS addresses and links. For an independent installation, first replace the sender, site links and endpoint in [mail.js](../worker/mail.js), the [SupportIQ links](../worker/iq-delivery.js), the optional PHP template and the contact and account screens. Use a sending domain and mailbox you control. Keep staging credentials and test recipients separate from production.

### 2. Check the sending domain

Verify outbound sending in Resend. Use the exact records issued for the target domain and region. These public DNS records describe the PHS installation and can help diagnose drift.

| Cloudflare name in pipehangers.co.in | Record | Purpose and value |
| --- | --- | --- |
| `resend._domainkey` | TXT | DKIM public value from the verified Resend domain |
| `rsend` | CNAME, DNS only | `rsend-apne1.forge.rmta.net` |
| `send` | CNAME, DNS only | `send.forge.rmta.net` |
| `@` | MX | Existing inbound mail goes to `mail.pipehangers.co.in` |

Preserve the mailbox host, root SPF, cPanel DKIM selector and DMARC policy. Leave Resend receiving and tracking disabled for this setup. Confirm the domain shows verified before testing. Keep the existing mailbox available for replies.

### 3. Set server secrets

| Worker secret | Purpose |
| --- | --- |
| `PHS_RESEND_KEY` | Sending-only Resend API key restricted to the verified domain. Its presence selects transactional delivery. |
| `PHS_MAIL_SIGNING_KEY` | Required with either sender. The Worker uses it to protect stored verification code digests. The optional PHP route also uses it to sign outgoing requests. Use a single-line base64 encoding of an RSA private key in PKCS#8 DER format. |

For a fresh installation generate a dedicated RSA key pair of at least 2048 bits in a secure environment. Keep the private material in a secret manager. For an existing deployment keep the current signing key. Rotating it invalidates pending codes and requires updating the public key if the PHP route is in use.

With the intended staging Worker selected and access still restricted, use the Worker secret prompts for a **new** environment. Skip keys that are already configured. Do not put values in Git, the Wrangler configuration, command arguments, build variables or browser code.

```sh
npx wrangler@4.176.0 secret put PHS_RESEND_KEY
npx wrangler@4.176.0 secret put PHS_MAIL_SIGNING_KEY
```

Deploy the matching Worker and client together. Keep `PHS_LOCAL_ACCOUNTS` out of hosted environments. The [Vite server](../vite.config.mjs) supplies that setting only for isolated local development and preview.

### 4. Check SupportIQ and the optional cPanel route

SupportIQ simulates external delivery by default. Only an explicitly selected demo room matching `PHS_IQ_EMAIL_ROOM` can send email. Configure the intended role's recipient in the Worker, for example `PHS_IQ_DIRECTOR_EMAIL` or `PHS_IQ_ENGINEERING_EMAIL`. Leave the room unset for training without external messages. See [delivery rules](../worker/iq-delivery.js).

When the Resend key is absent, account mail uses the signed HTTPS sender. For that installation only, replace `__PHS_MAIL_PUBLIC_KEY__` in a private copy of [the PHP template](../scripts/mail-sender.php.template) with the matching **public** SPKI PEM. Install the rendered copy as `send.php` on the dedicated `authmail.pipehangers.co.in` HTTPS host. Provide PHP with OpenSSL, local mail delivery and a writable private directory above the web root for duplicate detection. Check that unsigned and repeated requests are rejected. Keep the private key off the web server.

If Resend returns an error, redirects or fails to confirm acceptance, the Worker cancels the pending verification code and returns a service error. It never retries the same email through cPanel.

## Release checks

1. Run `npm test`, `npm run build` and `npm run smoke`. The [mail tests](../tests/mail.test.mjs) use generated keys, a temporary database and mocked transports. They send no real messages.
2. Run `PHS_TEST_DIST=1 node --test tests/account.test.mjs tests/mail.test.mjs` in a POSIX shell to check the bundled Worker. In PowerShell set `$env:PHS_TEST_DIST = '1'`, run `node --test tests/account.test.mjs tests/mail.test.mjs`, then run `Remove-Item Env:PHS_TEST_DIST`.
3. On restricted staging use a new address you control. Check for the verification, welcome, reset and password change messages in the actual inbox. Check spam and inspect the message authentication results for SPF, DKIM and DMARC. A provider receipt confirms submission only.
4. Save a test project before reset. Confirm the old session is closed, the old password fails and the new password reopens the same project. Check that no staff role was assigned.
5. For missing messages check the verified sender domain, delivery events, quotas and the recipient's spam folder. Confirm older accounts have completed verification. Avoid repeated requests during the resend interval. Keep codes, addresses, credentials and message bodies out of diagnostics.
