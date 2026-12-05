# ==============================================================================
# LiraLoud - Pipeline Automatizado de Compilacion (.exe + Instalador Inno Setup)
# ==============================================================================
# Uso:
#   powershell -ExecutionPolicy Bypass -File construir_release.ps1
#   powershell -ExecutionPolicy Bypass -File construir_release.ps1 -Version "2.0.1" -RunTests
#   powershell -ExecutionPolicy Bypass -File construir_release.ps1 -SkipPyInstaller
# ==============================================================================
param(
    [string]$Version = "2.0.0",
    [string]$OutputBaseName = "LiraLoud_Setup",
    [string]$DistDir = "dist\LiraLoud",
    [string]$Compression = "lzma2/normal",
    [switch]$SkipPyInstaller,
    [switch]$RunTests
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$PyExe = Join-Path $PSScriptRoot "entorno_lira\Scripts\python.exe"
$IsccExe = "C:\Program Files (x86)\Inno Setup 6\ISCC.exe"
$IssFile = Join-Path $PSScriptRoot "Instalador_LiraLoud.iss"
$SpecFile = Join-Path $PSScriptRoot "LiraLoud.spec"

function Assert-PreFlight {
    Write-Host "[0/5] Verificando prerequisitos del pipeline..." -ForegroundColor Cyan
    if (-not (Test-Path $PyExe)) { throw "No se encontro Python en $PyExe" }
    if (-not (Test-Path $IsccExe)) { throw "No se encontro Inno Setup (ISCC.exe) en $IsccExe" }
    if (-not (Test-Path $IssFile)) { throw "No se encontro $IssFile" }
    if (-not (Test-Path $SpecFile)) { throw "No se encontro $SpecFile" }

    foreach ($lang in @("es","en","fr","de","pt","ar","ru")) {
        $eula = Join-Path $PSScriptRoot "licencias\TERMINOS_Y_CONDICIONES_$lang.txt"
        if (-not (Test-Path $eula)) {
            throw "Falta archivo de terminos traducido: $eula"
        }
    }
    Write-Host "   OK: PyInstaller, ISCC y 7 licencias traducidas verificados." -ForegroundColor Green
}

function Invoke-TestSuites {
    Write-Host "[Tests] Ejecutando pruebas de backend y frontend antes de compilar..." -ForegroundColor Cyan
    & cmd /c "tests\run_js_tests.bat nopause"
    if ($LASTEXITCODE -ne 0) { throw "Fallaron las pruebas unitarias de frontend." }
    & $PyExe -m unittest discover -s tests -p "test_*.py"
    if ($LASTEXITCODE -ne 0) { throw "Fallaron las pruebas unitarias de backend." }
    Write-Host "   OK: Suites de pruebas en verde." -ForegroundColor Green
}

function Invoke-PyInstallerBuild {
    Write-Host "[1/5] Compilando ejecutable con PyInstaller ($SpecFile)..." -ForegroundColor Cyan
    & $PyExe -m PyInstaller --noconfirm --clean $SpecFile
    if ($LASTEXITCODE -ne 0) { throw "PyInstaller fallo con codigo $LASTEXITCODE." }
}

function Invoke-DistPrep {
    Write-Host "[2/5] Preparando carpeta de distribucion ($DistDir)..." -ForegroundColor Cyan
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "preparar_dist.ps1") -Destino $DistDir
    if ($LASTEXITCODE -ne 0) { throw "preparar_dist.ps1 fallo con codigo $LASTEXITCODE." }

    $exePath = Join-Path $PSScriptRoot "$DistDir\LiraLoud.exe"
    if (-not (Test-Path $exePath)) { throw "No se encontro el ejecutable compilado: $exePath" }
    $sizeMB = [math]::Round((Get-Item $exePath).Length / 1MB, 2)
    Write-Host "   OK: LiraLoud.exe listo ($sizeMB MB)." -ForegroundColor Green
}

function Invoke-InnoSetupBuild {
    Write-Host "[3/5] Compilando instalador multiidioma con Inno Setup (v$Version, $Compression)..." -ForegroundColor Cyan
    & $IsccExe "/DAppVersion=$Version" "/DDistDir=$DistDir" "/DOutputBaseFilename=$OutputBaseName" "/DCompressionLevel=$Compression" $IssFile
    if ($LASTEXITCODE -ne 0) { throw "ISCC.exe fallo con codigo $LASTEXITCODE." }
}

function Write-ReleaseChecksums {
    Write-Host "[4/5] Generando huella SHA-256 de artefactos..." -ForegroundColor Cyan
    $setupPath = Join-Path $PSScriptRoot "installer\$OutputBaseName.exe"
    $appExePath = Join-Path $PSScriptRoot "$DistDir\LiraLoud.exe"
    if (-not (Test-Path $setupPath)) { throw "No se encontro el instalador generado: $setupPath" }

    $hSetup = (Get-FileHash $setupPath -Algorithm SHA256).Hash
    $hApp = (Get-FileHash $appExePath -Algorithm SHA256).Hash
    $checksumFile = Join-Path $PSScriptRoot "installer\SHA256SUMS.txt"
    @(
        "# LiraLoud v$Version - SHA256 Checksums"
        "$hSetup  $OutputBaseName.exe"
        "$hApp  LiraLoud.exe"
    ) | Set-Content -Path $checksumFile -Encoding UTF8

    $setupMB = [math]::Round((Get-Item $setupPath).Length / 1MB, 2)
    Write-Host "   OK: installer\$OutputBaseName.exe ($setupMB MB)" -ForegroundColor Green
    Write-Host "   OK: installer\SHA256SUMS.txt actualizado." -ForegroundColor Green
}

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Magenta
Write-Host "  LiraLoud v$Version - Build Automatizado (.exe + Setup)" -ForegroundColor Magenta
Write-Host "==========================================================" -ForegroundColor Magenta

Assert-PreFlight
if ($RunTests) { Invoke-TestSuites }
if (-not $SkipPyInstaller) { Invoke-PyInstallerBuild } else { Write-Host "[1/5] PyInstaller omitido (-SkipPyInstaller)." -ForegroundColor Yellow }
Invoke-DistPrep
Invoke-InnoSetupBuild
Write-ReleaseChecksums

Write-Host ""
Write-Host "[5/5] BUILD COMPLETADO CON EXITO." -ForegroundColor Green
