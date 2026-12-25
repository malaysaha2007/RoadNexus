# Start the RoadNexus API from any working directory.
$ErrorActionPreference = 'Stop'
$backend = Join-Path $PSScriptRoot 'backend'
$python = Join-Path $backend 'venv\Scripts\python.exe'
$base = 'http://127.0.0.1:8010'
$client = New-Object System.Net.Sockets.TcpClient
try {
    try { $client.Connect('127.0.0.1', 8010) }
    catch [System.Net.Sockets.SocketException] {
        if ($_.Exception.SocketErrorCode -ne 'ConnectionRefused') { throw }
    }
    $listening = $client.Connected
} finally {
    $client.Dispose()
}

if ($listening) {
    try {
        $paths = (Invoke-RestMethod "$base/openapi.json" -TimeoutSec 5).paths
        if (-not $paths.'/auth/session' -or -not $paths.'/dashboard') {
            throw 'Unexpected API on this port.'
        }
        if ((Invoke-RestMethod "$base/health" -TimeoutSec 20).ok -ne $true) {
            throw 'Database check failed.'
        }
    } catch {
        throw "Port 8010 is occupied. RoadNexus health could not be verified. $($_.Exception.Message)"
    }
    Write-Host "RoadNexus is already running at $base. Database check passed."
    return
}

if (-not (Test-Path -LiteralPath $python)) {
    throw "Missing backend virtual environment at $python"
}
Push-Location $backend
try {
    & $python -m uvicorn main:app --reload --host 0.0.0.0 --port 8010
    if ($LASTEXITCODE -ne 0) { throw "Uvicorn exited with code $LASTEXITCODE" }
} finally {
    Pop-Location
}
