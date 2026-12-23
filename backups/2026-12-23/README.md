# PipeHangers recovery snapshot · 23 December 2026

This folder contains encrypted backup volumes and a local recovery tool for the PipeHangers main application, SupportIQ, QualityIQ and documentation. The private recovery key is held separately. The tool reconstructs files in a new directory on your computer. It does not publish code, connect to live databases or start any services.

## Recover from GitHub

Use a trusted, private machine with Python 3.11 or later, Git and at least 6 GB of free space. Use a full clone with history. A ZIP downloaded from GitHub or a shallow checkout may omit Git objects needed for reconstruction. Check that this script matches your trusted copy before giving it access to your key.

Example for Windows PowerShell, using a private key file on drive E and a new destination on drive D. Change the drive letters and paths to match your machine.

```powershell
git clone https://github.com/ssathvick/pipehangers.git
Set-Location -LiteralPath .\pipehangers
py -3.11 -m pip install cryptography
py -3.11 .\backups\2026-12-23\restore.py --key "E:\PHS-20261223-RECOVERY-KEY.txt" --destination "D:\PHS-Restored"
```

Use `python3` in place of `py -3.11` on a system with a suitable Python installation. If you have a separate encrypted offline kit, extract it and run the next command from the extracted folder. The offline kit includes the original Git objects in encrypted form and works without a clone.

```powershell
py -3.11 .\2026-12-23\restore.py --offline-base .\Offline-base --key "E:\PHS-20261223-RECOVERY-KEY.txt" --destination "D:\PHS-Restored"
```

## Check the result

- Wait for `Local recovery complete` and check `RECOVERY-VERIFIED.json` in the new folder. The tool checks encrypted parts, file hashes, source and deployment manifests, SQLite consistency, row counts and recovered storage objects. If verification stops, treat the output as incomplete and retry with a new destination.
- Review `Database/RECOVERY-NOTES.md`, `Database/Coverage.json` and `Database/unavailable.json` before using the data. These are logical extracts from the available read interfaces. They have limitations and are not an atomic provider snapshot.
- `Source` and `Deployed` contain separate copies. `Pilot` and `Records` contain the frozen release and supporting documents. Keep any `Unpublished-workspace` changes separate. `Recovery/projects.json` records release and configuration information.
- Use a separate staging environment with separate databases and storage for each application. Provision hosting, access settings and external secrets separately. Keep outbound messaging disabled during validation. Confirm private access and test the handover using simulated records before considering any live use.
- The optional flag `--applications-only` skips database and storage recovery. Keep all restored files private, including the documents. Never commit the decrypted output or recovery key.

The encrypted indexes and parts use AES-256-GCM. Keep the key file on separate secure media. The public checksums help detect download errors. Trust the pinned backup commit and the independently stored script checksum when validating the recovery tool.
