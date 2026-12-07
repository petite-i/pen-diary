param([Parameter(Mandatory=$true)][string]$File)
$ErrorActionPreference = 'Stop'
$handle = [System.IO.File]::Open($File, [System.IO.FileMode]::Open, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
try {
    [Console]::WriteLine('locked')
    [Console]::Out.Flush()
    [void][Console]::ReadLine()
} finally { $handle.Dispose() }
