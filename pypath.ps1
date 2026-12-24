# PyPath helper. Run it from the project folder:
#
#   .\pypath.ps1 install   Test, build, and install the latest version on the connected phone
#   .\pypath.ps1 build     Test and build the APK only
#   .\pypath.ps1 test      Check types, game rules, lessons, and every Python and Django example
#   .\pypath.ps1 dev       Open the app in the laptop browser while working on it
#   .\pypath.ps1 schema    Refresh content/lesson.schema.json after changing the schema
#   .\pypath.ps1 doctor    Show what is installed and what is missing

param(
    [Parameter(Position = 0)]
    [ValidateSet('install', 'build', 'test', 'dev', 'schema', 'doctor')]
    [string]$Command = 'install'
)

$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
Set-Location $Root

$NodeDir = Join-Path $Root '.tools\node24'
# Java and the Android SDK live in .tools, next to Node. If they are not there, use the ones from Android Studio.
$Jdk = Join-Path $Root '.tools\jdk21'
if (-not (Test-Path $Jdk)) { $Jdk = 'C:\Program Files\Android\Android Studio\jbr' }
$Sdk = Join-Path $Root '.tools\android-sdk'
if (-not (Test-Path $Sdk)) { $Sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' } }
$Adb = Join-Path $Sdk 'platform-tools\adb.exe'
$KeyProps = Join-Path $Root 'keystore\keystore.properties'
$Apk = Join-Path $Root 'releases\PyPath.apk'

function Write-Step($Text) { Write-Host "`n== $Text" -ForegroundColor Yellow }
function Stop-WithHelp($Text) { Write-Host "`n$Text" -ForegroundColor Red; exit 1 }

function Invoke-Tool([string]$What, [scriptblock]$Action) {
    & $Action
    if ($LASTEXITCODE -ne 0) { Stop-WithHelp "$What failed. Read the message above." }
}

function Get-Checks {
    @(
        @{ Name = 'Node 24';             Ok = Test-Path "$NodeDir\node.exe";                   Fix = 'Download the Node 24 "win-x64.zip" from https://nodejs.org/en/download and unzip it as .tools\node24' }
        @{ Name = 'App packages';        Ok = Test-Path "$Root\node_modules\vite";             Fix = 'Run: .\.tools\node24\npm.cmd ci' }
        @{ Name = 'Java (JDK 21)';       Ok = Test-Path "$Jdk\bin\java.exe";                   Fix = 'Download the JDK 21 zip for Windows x64 from https://adoptium.net and unzip it as .tools\jdk21' }
        @{ Name = 'Android platform 37'; Ok = Test-Path "$Sdk\platforms\android-37*";          Fix = 'See "Android tools" in docs\INSTALL.md' }
        @{ Name = 'adb';                 Ok = Test-Path $Adb;                                  Fix = 'See "Android tools" in docs\INSTALL.md' }
        @{ Name = 'Signing key';         Ok = Test-Path $KeyProps;                             Fix = 'Copy your backup of the "keystore" folder here. Do NOT make a new key: a new key cannot update the app on your phone.' }
    )
}

function Assert-Ready {
    $missing = Get-Checks | Where-Object { -not $_.Ok }
    if ($missing) {
        $missing | ForEach-Object { Write-Host "Missing: $($_.Name)`n  $($_.Fix)" -ForegroundColor Red }
        exit 1
    }
    $env:JAVA_HOME = $Jdk
    $env:ANDROID_HOME = $Sdk
    $env:Path = "$NodeDir;$Root\node_modules\.bin;$env:Path"
}

function Invoke-Tests {
    Write-Step 'Checking types'
    Invoke-Tool 'The type check' { tsc.cmd }
    Write-Step 'Checking lessons and running every Python and Django example'
    Invoke-Tool 'Getting Django for the tests' { node.exe scripts/get-django.mjs }
    Invoke-Tool 'A test' { vitest.cmd run }
}

function Invoke-Build {
    Write-Step 'Building the app'
    Invoke-Tool 'Copying Python' { node.exe scripts/copy-pyodide.mjs }
    Invoke-Tool 'The web build' { vite.cmd build --logLevel warn }
    Invoke-Tool 'Capacitor sync' { cap.cmd sync android }

    Write-Step 'Building the APK (the first time is slow)'
    # Minutes since 2026 began. It always goes up, so Android accepts each build as an update.
    $code = [int][math]::Floor(([DateTime]::UtcNow - [DateTime]'2026-01-01').TotalMinutes)
    $name = (Get-Content package.json -Raw | ConvertFrom-Json).version
    Push-Location android
    try {
        # No daemon: Gradle gives its memory back when it is done.
        Invoke-Tool 'The Android build' {
            .\gradlew.bat assembleRelease --no-daemon --console=plain -q "-PpypathVersionCode=$code" "-PpypathVersionName=$name"
        }
    } finally { Pop-Location }

    New-Item -ItemType Directory -Force (Split-Path $Apk) | Out-Null
    Copy-Item android\app\build\outputs\apk\release\app-release.apk $Apk -Force
    $size = [math]::Round((Get-Item $Apk).Length / 1MB, 1)
    Write-Host "`nBuilt: $Apk ($size MB, version $name, build $code)" -ForegroundColor Green
}

function Get-Phone {
    # Emulators are skipped: this script is for the real phone.
    $lines = @(& $Adb devices | Select-Object -Skip 1 | Where-Object { $_ -match '\S' -and $_ -notmatch '^emulator-' })
    if ($lines.Count -eq 0) {
        Stop-WithHelp "No phone found.`n- Plug in the USB cable (it must be a data cable).`n- Turn on USB debugging. Steps are in docs\INSTALL.md.`n- On the phone, choose 'File transfer' in the USB notification."
    }
    if ($lines.Count -gt 1) { Stop-WithHelp 'More than one phone is connected. Leave only one plugged in.' }
    $serial, $state = $lines[0] -split '\s+'
    if ($state -eq 'unauthorized') { Stop-WithHelp "Look at your phone. Tap 'Allow' on the USB debugging question, then run this again." }
    if ($state -ne 'device') { Stop-WithHelp "The phone is '$state'. Unplug it, plug it in again, then run this again." }
    return $serial
}

function Install-App([string]$Serial) {
    Write-Step 'Installing on your phone'
    # -r keeps all saved progress. Never use 'adb uninstall': it deletes the progress.
    $result = (& $Adb -s $Serial install -r $Apk) -join "`n"
    Write-Host $result
    if ($LASTEXITCODE -ne 0 -or $result -notmatch 'Success') {
        Stop-WithHelp ("The install did not work. Your progress is still safe. Do NOT uninstall the app.`n" +
            "- INSTALL_FAILED_UPDATE_INCOMPATIBLE: this APK has a different signing key. Restore your backup of the keystore folder.`n" +
            "- INSTALL_FAILED_USER_RESTRICTED: tap 'Install' on the phone. On Xiaomi, Redmi or POCO, turn on 'Install via USB' in Developer options.`n" +
            "- INSTALL_FAILED_INSUFFICIENT_STORAGE: free some space on the phone.")
    }
    & $Adb -s $Serial shell am start -n app.pypath.personal/.MainActivity | Out-Null
    Write-Host "`nDone. PyPath is open on your phone." -ForegroundColor Green
    Write-Host 'Remember: keep a backup of the "keystore" folder. Without it, you cannot update the app.'
}

switch ($Command) {
    'doctor' {
        Get-Checks | ForEach-Object {
            if ($_.Ok) { Write-Host "OK       $($_.Name)" -ForegroundColor Green }
            else { Write-Host "MISSING  $($_.Name)`n         $($_.Fix)" -ForegroundColor Red }
        }
    }
    'test' { Assert-Ready; Invoke-Tests }
    'schema' { Assert-Ready; Invoke-Tool 'Writing the schema' { node.exe scripts/write-schema.ts } }
    'dev' { Assert-Ready; Invoke-Tool 'Copying Python' { node.exe scripts/copy-pyodide.mjs }; vite.cmd --open }
    'build' { Assert-Ready; Invoke-Tests; Invoke-Build }
    'install' {
        Assert-Ready
        $serial = Get-Phone # Check the phone first, so you do not wait for a build and then find a problem.
        Invoke-Tests
        Invoke-Build
        Install-App $serial
    }
}
