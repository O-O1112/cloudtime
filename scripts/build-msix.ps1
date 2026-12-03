param(
  [string]$Version = "0.1.2.0",
  [string]$IdentityName = "O-O1112.CloudTime",
  [string]$Publisher = "CN=O-O1112",
  [string]$PublisherDisplay = "O-O1112",
  [switch]$SelfSign
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$ExePath = Join-Path $Root "src-tauri\target\release\cloudtime.exe"
$TemplatePath = Join-Path $Root "packaging\msix\AppxManifest.xml.template"
$AssetsSrc = Join-Path $Root "packaging\msix\Assets"
$Staging = Join-Path $Root "packaging\msix\staging"
$OutDir = Join-Path $Root "src-tauri\target\release\bundle\msix"
$OutMsix = Join-Path $OutDir ("CloudTime_{0}_x64.msix" -f $Version)

if (-not (Test-Path $ExePath)) {
  throw "Missing release executable at $ExePath. Run 'npm run tauri build' first."
}

$MakeAppx = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin" -Recurse -Filter "makeappx.exe" -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -match "\\x64\\" } |
  Sort-Object FullName -Descending |
  Select-Object -First 1 -ExpandProperty FullName

if (-not $MakeAppx) {
  throw "Could not find Windows SDK x64 makeappx.exe under C:\Program Files (x86)\Windows Kits\10\bin."
}

if (Test-Path $Staging) {
  Remove-Item -Recurse -Force $Staging
}
New-Item -ItemType Directory -Force -Path (Join-Path $Staging "Assets") | Out-Null
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

Copy-Item $ExePath (Join-Path $Staging "cloudtime.exe") -Force
Copy-Item (Join-Path $AssetsSrc "*") (Join-Path $Staging "Assets") -Force

$ManifestText = Get-Content $TemplatePath -Raw -Encoding UTF8
$ManifestText = $ManifestText.Replace("__IDENTITY_NAME__", $IdentityName)
$ManifestText = $ManifestText.Replace("__PUBLISHER__", $Publisher)
$ManifestText = $ManifestText.Replace("__PUBLISHER_DISPLAY__", $PublisherDisplay)
$ManifestText = $ManifestText.Replace("__VERSION__", $Version)
[System.IO.File]::WriteAllText((Join-Path $Staging "AppxManifest.xml"), $ManifestText, [System.Text.UTF8Encoding]::new($false))

& $MakeAppx pack /d $Staging /p $OutMsix /o
if ($LASTEXITCODE -ne 0) {
  throw "makeappx.exe failed with exit code $LASTEXITCODE"
}

Write-Host "MSIX package created: $OutMsix"

if ($SelfSign) {
  $SignTool = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin" -Recurse -Filter "signtool.exe" -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match "\\x64\\" } |
    Sort-Object FullName -Descending |
    Select-Object -First 1 -ExpandProperty FullName
  if ($SignTool) {
    $cert = New-SelfSignedCertificate -Type Custom -Subject $Publisher -KeyUsage DigitalSignature -FriendlyName "CloudTime Dev Signing" -CertStoreLocation "Cert:\CurrentUser\My" -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
    & $SignTool sign /fd SHA256 /sha1 $cert.Thumbprint $OutMsix
    Write-Host "Signed MSIX with self-signed dev certificate ($($cert.Thumbprint))."
  } else {
    Write-Warning "signtool.exe not found; Microsoft Store submission will sign the unsigned .msix automatically during store ingestion."
  }
}
