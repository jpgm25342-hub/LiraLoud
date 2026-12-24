---
title: Deployment
owner: TBD
sources:
  - construir_release.ps1
  - preparar_dist.ps1
  - publicar_release.ps1
  - LiraLoud.spec
  - Instalador_LiraLoud.iss
  - package.json
  - vite.config.ts
verified: ed42828
status: current
---

# Deployment

LiraLoud is distributed as a standalone, offline-first native desktop application for 64-bit Windows systems (Windows 10 build 17763 or higher, and Windows 11) (`Instalador_LiraLoud.iss:35-37`). Rather than relying on cloud hosting, container orchestrators, or remote server fleets, deployment in LiraLoud is defined as the automated pipeline that compiles the web presentation assets, bundles the Python backend runtime with machine learning model runtimes via PyInstaller, builds a signed or checksummed multi-language Inno Setup installer, and publishes release artifacts to GitHub Releases.

```mermaid
flowchart TB
    developer["Developer / Release Engineer"]

    subgraph pipeline["Automated Release Pipeline (construir_release.ps1 & publicar_release.ps1)"]
        preflight["0. Pre-Flight Verification<br/><i>Python, ISCC.exe, 7 License Translations</i>"]
        testSuite["1. Quality Gate & Tests<br/><i>npm run verify, unittest discover</i>"]
        webBuild["2. Frontend Compilation<br/><i>Vite build -> web/dist/ (v3-main.js + manual chunks)</i>"]
        pyinstaller["3. Backend Bundling<br/><i>PyInstaller --clean LiraLoud.spec</i><br/>Produces dist/LiraLoud/ (onedir)"]
        distPrep["4. Distribution Assembly<br/><i>preparar_dist.ps1</i><br/>Locates FFmpeg, cleans session state"]
        innoSetup["5. Installer Generation<br/><i>Inno Setup 6 (ISCC.exe)</i><br/>Produces installer/LiraLoud_Setup.exe"]
        checksums["6. Checksums & Verification<br/><i>SHA256SUMS.txt computation</i>"]
    end

    subgraph distribution["Target Environments & Distribution Channels"]
        githubRelease["GitHub Releases<br/><i>https://github.com/jpgm25342-hub/LiraLoud/releases</i>"]
        endUserMachine["End-User Windows 10/11 PC<br/><i>%LOCALAPPDATA%\Programs\LiraLoud</i>"]
    end

    developer -->|"Invokes release script"| preflight
    preflight --> testSuite
    testSuite --> webBuild
    webBuild --> pyinstaller
    pyinstaller --> distPrep
    distPrep --> innoSetup
    innoSetup --> checksums
    checksums -->|"publicar_release.ps1 (GitHub API)"| githubRelease
    githubRelease -->|"Downloads & executes installer"| endUserMachine
```

## Target Environments

| Environment | Target Platform / Location | Deployment Method | Data Classification | Source Reference |
|---|---|---|---|---|
| Local Development (`dev`) | Local Windows developer workstation running Python virtualenv (`entorno_lira\Scripts\python.exe`) and Vite dev server (`npm run dev`) | Direct script execution: `python app_principal.pyw` | Ephemeral test data and developer configuration files | `construir_release.ps1:19-25`, `package.json:7` |
| Staging / QA Distribution | Windows 10/11 test machines or developer testbeds running uncompressed PyInstaller bundle (`dist\LiraLoud\LiraLoud.exe`) | Run `construir_release.ps1 -SkipPyInstaller` or manual execution from `dist\LiraLoud\` | Synthetic sample documents and integration test files | `construir_release.ps1:51-60` |
| Production Release (`prod`) | End-user 64-bit Windows desktop machines installed per-user to `%LOCALAPPDATA%\Programs\LiraLoud\` | Inno Setup multi-language installer executable (`installer\LiraLoud_Setup.exe`) distributed via GitHub Releases | User personal documents, private reading notes, and local model weights | `Instalador_LiraLoud.iss:22-38`, `publicar_release.ps1:1-35` |

## Deployment and Build Flow

The end-to-end packaging and release procedure follows these stages:

1. **Pre-flight Prerequisites Check (`construir_release.ps1:27-41`)**:
   - Confirms that Python 3.10+ exists in `entorno_lira\Scripts\python.exe`.
   - Confirms the presence of Inno Setup compiler (`C:\Program Files (x86)\Inno Setup 6\ISCC.exe`).
   - Verifies configuration files `LiraLoud.spec` and `Instalador_LiraLoud.iss`.
   - Validates localized Terms and Conditions documents for all 7 supported installer languages (`licencias/TERMINOS_Y_CONDICIONES_{es,en,fr,de,pt,ar,ru}.txt`).

2. **Quality Gate Execution (`construir_release.ps1:43-50`)**:
   - If invoked with `-RunTests`, triggers the frontend test and verification pipeline (`tests\run_js_tests.bat nopause` or `npm run verify` via `package.json:15`).
   - Executes Python backend unit tests via `python -m unittest discover -s tests -p "test_*.py"`.

3. **Frontend Compilation (`package.json`, `vite.config.ts:62-90`)**:
   - Compiles TypeScript/Preact sources into bundled assets using Vite: `npm run build`.
   - Emits `web/dist/assets/v3-main.js` alongside manual chunks (`vendor-preact`, `i18n-locales`, `feature-lira-ai`, and dynamic `LazyModalSlot` chunks) and mirrors static resources (`assets`, `docs`, `LiraLoud.ico`, `CREDITS.txt`).

4. **PyInstaller Binary Bundling (`LiraLoud.spec:1-105`, `construir_release.ps1:51-57`)**:
   - Executes `python -m PyInstaller --noconfirm --clean LiraLoud.spec`.
   - Packages `app_principal.pyw` into an optimized `onedir` distribution in `dist\LiraLoud\`.
   - Hooks all dynamic binary dependencies: ONNX Runtime, RapidOCR, Kokoro ONNX, Argos Translate CTranslate2, Faster-Whisper Silero VAD assets, Piper TTS phoneme data (`espeak-ng-data`), and Windows SDK / COM types (`LiraLoud.spec:35-59`).

5. **Distribution Assembly and Sanitization (`preparar_dist.ps1:1-68`)**:
   - Copies required runtime assets including `web\LiraLoud.ico` into `dist\LiraLoud\web\`.
   - Locates system or package-installed FFmpeg binaries (`ffmpeg.exe`, `ffprobe.exe`) via WinGet paths or known installation folders and bundles them alongside `LiraLoud.exe`.
   - Cleans local session files, logs, caches, and test artifacts (`api_keys.json`, `ajustes_lectura.json`, `hf_token.json`, `.github_token`, `lira_db/`, `temp_converted/`) to ensure the distributed bundle contains no developer state.

6. **Inno Setup Multi-Language Installer Compilation (`Instalador_LiraLoud.iss:1-166`, `construir_release.ps1:61-71`)**:
   - Compiles `installer\LiraLoud_Setup.exe` (default `AppVersion` `2.1.0` in `Instalador_LiraLoud.iss:8`, overridable via `-Version`) with `lzma2/normal` or `lzma2/ultra64` solid compression.
   - Configures non-elevated user-level installation (`PrivilegesRequired=lowest`) to avoid UAC administrative permission prompts.
   - Sets up PDF file associations (`.pdf`), desktop shortcuts, uninstaller entries, and multi-language UI messages (Spanish, English, French, German, Portuguese, Arabic, Russian).

7. **Artifact Hashing and Release Publication (`construir_release.ps1:73-86`, `publicar_release.ps1:70-150`)**:
   - Generates SHA-256 checksums in `installer\SHA256SUMS.txt`.
   - Uses the GitHub REST API (`https://api.github.com/repos/jpgm25342-hub/LiraLoud/releases`) to create a tagged draft or published release and upload the setup executable and checksum files.

## Rollback Strategy

Because LiraLoud is a client-side installed application, rollback does not occur via automated container rollbacks:
- **Installer Uninstallation**: Users can cleanly uninstall or reinstall a previous version using Windows "Add or Remove Programs" or `{localappdata}\Programs\LiraLoud\unins000.exe` (`Instalador_LiraLoud.iss:30-31`).
- **Configuration Isolation**: User documents, reading databases (`lira_db/`), and bookmarks reside in user application folders, preserving user data across installations.
- **GitHub Release History**: Previous stable release installers remain archived on GitHub Releases for manual downgrade.

## Cross-Document References

- For operational deployment commands and detailed PowerShell arguments, see [Deploy and rollback](../operations/deploy-and-rollback.md).
- For local development setup and prerequisites, see [Local setup](../operations/local-setup.md).
- For configuration files and environment overrides, see [Configuration](../operations/config.md).
- For high-level system context and components, see [System context (C4 level 1)](./c4-context.md).
- For internal container structure, see [Containers (C4 level 2)](./c4-containers.md).

## Open questions

- Will code signing certificates (e.g. Authenticode / EV code signing) be added to the build script to eliminate Windows SmartScreen warnings on newly built installers? (owner: TBD)
- Should an in-app auto-update mechanism (e.g. checking GitHub Releases API for new versions) be implemented inside LiraLoud? (owner: TBD)
- Should an MSIX or Microsoft Store packaging target be added alongside Inno Setup? (owner: TBD)
