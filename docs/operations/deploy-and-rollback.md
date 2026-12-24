---
title: Deploy and rollback
owner: TBD
sources:
  - construir_release.ps1
  - Instalador_LiraLoud.iss
  - LiraLoud.spec
  - package.json
verified: ed42828
status: current
---

# Deploy and rollback

As a local Windows desktop application, LiraLoud does not employ cloud-based container deployment or web-server canary rollouts. Deployment consists of building a standalone executable bundle via PyInstaller and packaging an installer via Inno Setup 6. Distribution is performed by publishing release binaries (`LiraLoud_Setup.exe` and `LiraLoud.exe`) alongside SHA-256 checksums.

## Deploy

### 1. Build and Packaging Pipeline

The release pipeline is automated through `construir_release.ps1` (`construir_release.ps1:1-118`), which performs the following five phases:

1. **Pre-flight verification (`Assert-PreFlight`)**:
   - Confirms Python path (`entorno_lira\Scripts\python.exe` or local venv).
   - Confirms Inno Setup compiler executable (`C:\Program Files (x86)\Inno Setup 6\ISCC.exe`).
   - Verifies existence of `Instalador_LiraLoud.iss` and `LiraLoud.spec`.
   - Validates localized license and EULA files for 7 supported languages (`licencias/TERMINOS_Y_CONDICIONES_{es,en,fr,de,pt,ar,ru}.txt`).
2. **Quality gate (`Invoke-TestSuites`, optional with `-RunTests`)**:
   - Runs frontend tests: `tests\run_js_tests.bat nopause` or `npm run verify` (`package.json:15`).
   - Runs backend unit tests: `python -m unittest discover -s tests -p "test_*.py"`.
3. **Executable compilation (`Invoke-PyInstallerBuild`)**:
   - Compiles desktop binaries with PyInstaller in `onedir` mode targeting `dist\LiraLoud\`:
     ```powershell
     python -m PyInstaller --noconfirm --clean LiraLoud.spec
     ```
   - Bundles `web/` assets, layout models, audio tutorial cache, and ONNX runtime hooks (`LiraLoud.spec:11-105`).
4. **Distribution directory preparation (`Invoke-DistPrep`)**:
   - Runs `preparar_dist.ps1` (if present) or validates that `dist\LiraLoud\LiraLoud.exe` was generated with non-zero size (`construir_release.ps1:51-59`).
5. **Installer generation (`Invoke-InnoSetupBuild`)**:
   - Invokes Inno Setup (`ISCC.exe`) with multi-language installer script `Instalador_LiraLoud.iss` (default `AppVersion` `2.1.0` in `Instalador_LiraLoud.iss:8`):
     ```powershell
     & "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" /DAppVersion="2.1.0" /DDistDir="dist\LiraLoud" /DOutputBaseFilename="LiraLoud_Setup" /DCompressionLevel="lzma2/normal" Instalador_LiraLoud.iss
     ```
   - Outputs `installer\LiraLoud_Setup.exe` configured for per-user installation without elevation requirement (`PrivilegesRequired=lowest`, `DefaultDirName={localappdata}\Programs\LiraLoud`).
6. **Artifact verification and hashing (`Write-ReleaseChecksums`)**:
   - Computes SHA-256 digests for `installer\LiraLoud_Setup.exe` and `dist\LiraLoud\LiraLoud.exe`.
   - Generates `installer\SHA256SUMS.txt`.

### 2. Manual Command Execution

```powershell
# Standard release build
powershell -ExecutionPolicy Bypass -File construir_release.ps1 -Version "2.1.0"

# Release build with automated test suites execution
powershell -ExecutionPolicy Bypass -File construir_release.ps1 -Version "2.1.0" -RunTests

# Quick installer re-packaging skipping PyInstaller
powershell -ExecutionPolicy Bypass -File construir_release.ps1 -Version "2.1.0" -SkipPyInstaller
```

## Verify

After compilation and before client distribution, verify artifacts using the following steps:

1. **Hash integrity**: Compare computed SHA-256 checksums in `installer\SHA256SUMS.txt` against generated files:
   ```powershell
   Get-FileHash installer\LiraLoud_Setup.exe -Algorithm SHA256
   ```
2. **Clean sandbox install test**:
   - Run `installer\LiraLoud_Setup.exe` in a clean Windows Sandbox or VM environment without pre-existing Python or Node.js runtimes.
   - Verify setup finishes cleanly under `%LOCALAPPDATA%\Programs\LiraLoud`.
3. **Application smoke check**:
   - Launch `%LOCALAPPDATA%\Programs\LiraLoud\LiraLoud.exe`.
   - Confirm splash/loading screen dismisses and main window displays UI.
   - Open a sample PDF and test text rendering and text-to-speech reading.
4. **Log health check**:
   - Run log check script to ensure no silent exceptions occurred:
     ```bash
     node scripts/check-logs.mjs
     ```

## Roll back

Because client machines run standalone installed software, server-side rollback does not apply. Rollback operations depend on the delivery channel:

### 1. Rolling Back a Broken Release Distribution

If a published installer version contains defects:

1. **Deprecate / Withdraw Artifacts**: Mark or remove the broken GitHub release tag or installer binary from distribution hosts to prevent new downloads.
2. **Re-publish Known Stable Version**: Repackage the previous stable git commit (e.g. `git checkout <previous_stable_tag>` and re-run `construir_release.ps1 -Version "<stable_version>"`).
3. **Client Remediation**:
   - Instruct affected users to run the uninstaller located at `%LOCALAPPDATA%\Programs\LiraLoud\unins000.exe` (or via Windows Settings > Installed Apps > LiraLoud).
   - Install the stable build installer.

### 2. Client-Side Data & Configuration Rollback

User data, library bookmarks, notes, and preferences are stored as independent JSON files in `%LOCALAPPDATA%\Programs\LiraLoud\` or the application root:
- `ajustes_lectura.json` (reading and UI preferences)
- `biblioteca.json` (reading progress and layout cache)
- `favoritos.json` (favorite voices)
- `abreviaturas.json` (pronunciation abbreviations)
- `teatro.json` (multi-character casting)
- `api_keys.json` (cloud LLM API keys)
- `lira_notas/` and `lira_capturas/` (user notes and screen captures)

Installer updates preserve user configuration files using Inno Setup flag `Flags: onlyifdoesntexist` (`Instalador_LiraLoud.iss:93`) and exclusion patterns (`Instalador_LiraLoud.iss:87`). If configuration schema corruption occurs after an upgrade:
1. Back up `%LOCALAPPDATA%\Programs\LiraLoud\*.json`.
2. Delete the offending JSON configuration file (e.g. `ajustes_lectura.json`).
3. Re-launching LiraLoud recreates the corrupted configuration file with validated defaults (`backend/core/gestor_archivos.py:32-46,140-195`).

## Open questions

- `TBD (owner: TBD)`: Is there an automatic in-app updater mechanism planned (e.g. via WinSparkle or GitHub Release API check)?
- `TBD (owner: TBD)`: What code signing certificate (EV/OV) and timestamp server are designated for signing `LiraLoud.exe` and `LiraLoud_Setup.exe` to avoid Windows SmartScreen warnings?
- `TBD (owner: TBD)`: Where are public release binaries hosted (`GitHub Releases`, `Hugging Face Spaces`, or a custom CDN)?
