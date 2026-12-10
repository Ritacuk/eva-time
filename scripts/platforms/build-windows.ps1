$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '../..')
node scripts/upstream/check.mjs
if ($LASTEXITCODE) { exit $LASTEXITCODE }
node scripts/build-native-web.mjs
if ($LASTEXITCODE) { exit $LASTEXITCODE }
Set-Location platforms/desktop
npm exec -- tauri build --bundles nsis
exit $LASTEXITCODE
