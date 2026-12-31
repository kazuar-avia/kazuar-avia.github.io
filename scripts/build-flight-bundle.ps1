$ErrorActionPreference = 'Stop'
# One implementation for Windows and the scheduled GitHub workflow.
$script = Join-Path $PSScriptRoot 'build_flight_archive.py'
if (Get-Command python -ErrorAction SilentlyContinue) {
    & python $script @args
} else {
    & py -3 $script @args
}
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
