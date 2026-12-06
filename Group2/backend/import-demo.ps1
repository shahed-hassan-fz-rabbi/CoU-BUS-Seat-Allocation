$ErrorActionPreference = 'Stop'
$psqlCommand = Get-Command psql.exe -ErrorAction SilentlyContinue
if ($psqlCommand) {
    $psql = $psqlCommand.Source
} else {
    $psql = Get-ChildItem "$env:ProgramFiles/PostgreSQL/*/bin/psql.exe" -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $psql) { throw 'Install PostgreSQL with its command-line tools first.' }

# Use the same local URL as the API, including an optional password override.
$connection = $env:DATABASE_URL
if (-not $connection) {
    $line = Get-Content -LiteralPath "$PSScriptRoot/.env" | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
    $connection = $line -replace '^DATABASE_URL=', ''
}
$uri = [uri]$connection
$dbName = $uri.AbsolutePath.TrimStart('/')
if ($dbName -ne 'cou_bus_g2') { throw 'The demo import requires the cou_bus_g2 database name.' }
$user, $password = $uri.UserInfo -split ':', 2
$env:PGPASSWORD = [uri]::UnescapeDataString($password)
$env:PGCLIENTENCODING = 'UTF8'
$common = @('-X', '-w', '-v', 'ON_ERROR_STOP=1', '-h', $uri.Host, '-p', $uri.Port, '-U', [uri]::UnescapeDataString($user))
$exists = & $psql @common -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname='cou_bus_g2'"
if ($LASTEXITCODE -ne 0) { throw 'Database login failed. Check backend/.env and the local PostgreSQL service.' }
if ($exists -ne '1') {
    & $psql @common -d postgres -c 'CREATE DATABASE cou_bus_g2'
    if ($LASTEXITCODE -ne 0) { throw 'Could not create the demo database.' }
}
& $psql @common -d $dbName -1 -f "$PSScriptRoot/../database/cou_bus_group2.sql"
exit $LASTEXITCODE
