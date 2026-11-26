# Optional code signing of the desktop release (US-27), run by .github/workflows/desktop-release.yml.
#
# With a certificate (env CERTIFICATE: the .pfx file in base64; CERTIFICATE_PASSWORD: its password),
# imports it into the current user's certificate store and writes a Tauri config file that turns
# signing on (bundle.windows.certificateThumbprint): `tauri build --config <file>` then signs the
# app, backend.exe and both installers with signtool. tauri.conf.json itself stays unsigned, so
# local builds need no certificate. TIMESTAMP_URL: timestamp server (empty: no timestamp; the
# signature then stops being valid when the certificate expires).
#
# Without a certificate: nothing to do, the build is unsigned.
# Outputs (GITHUB_OUTPUT when set, else printed): signed=true|false, args=--config <file>, publisher=<CN>.
# Works in Windows PowerShell 5.1 and PowerShell 7.

$ErrorActionPreference = 'Stop'

function Write-Output-Value([string]$name, [string]$value) {
  if ($env:GITHUB_OUTPUT) { Add-Content -Path $env:GITHUB_OUTPUT -Value "$name=$value" -Encoding utf8 }
  else { Write-Host "$name=$value" }
}

if (-not $env:CERTIFICATE) {
  Write-Host 'No code signing certificate (secret WINDOWS_CERTIFICATE): the installers are not signed.'
  Write-Output-Value 'signed' 'false'
  exit 0
}
if (-not $env:CERTIFICATE_PASSWORD) { throw 'WINDOWS_CERTIFICATE is set but WINDOWS_CERTIFICATE_PASSWORD is empty.' }

$temp = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { [IO.Path]::GetTempPath() }
$pfx = Join-Path $temp 'textchecker-signing.pfx'
try {
  [IO.File]::WriteAllBytes($pfx, [Convert]::FromBase64String($env:CERTIFICATE))
  $password = ConvertTo-SecureString $env:CERTIFICATE_PASSWORD -Force -AsPlainText
  $cert = Import-PfxCertificate -FilePath $pfx -CertStoreLocation Cert:\CurrentUser\My -Password $password
} finally {
  Remove-Item $pfx -ErrorAction SilentlyContinue
}
if (-not $cert.HasPrivateKey) { throw "Certificate $($cert.Thumbprint) has no private key." }
$codeSigning = $cert.EnhancedKeyUsageList | Where-Object { $_.ObjectId -eq '1.3.6.1.5.5.7.3.3' }
if (-not $codeSigning) { throw "Certificate $($cert.Thumbprint) is not a code signing certificate." }

$windows = [ordered]@{ certificateThumbprint = $cert.Thumbprint; digestAlgorithm = 'sha256' }
if ($env:TIMESTAMP_URL) { $windows.timestampUrl = $env:TIMESTAMP_URL }
$config = Join-Path $temp 'tauri.signing.json'
# No byte order mark (Set-Content -Encoding utf8 writes one in Windows PowerShell 5.1).
[IO.File]::WriteAllText($config, (@{ bundle = @{ windows = $windows } } | ConvertTo-Json -Depth 4))

$publisher = $cert.GetNameInfo([Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false)
Write-Host "Signing with $publisher (thumbprint $($cert.Thumbprint), valid until $($cert.NotAfter.ToString('yyyy-MM-dd')))."
Write-Output-Value 'signed' 'true'
Write-Output-Value 'args' "--config $config"
Write-Output-Value 'publisher' $publisher
