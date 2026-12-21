param(
    [string]$Label = 'current',
    [string]$Url = 'http://127.0.0.1:3274/games/meh-na-meh/index.html',
    [ValidateSet('game', 'separate', 'atlas')][string]$Mode = 'game',
    [ValidateRange(0, 1000)][int]$BandwidthMbps = 0,
    [string]$QaRoot = (Join-Path $PSScriptRoot '../../../playwright-qa')
)

$ErrorActionPreference = 'Stop'
if ($Label -notmatch '^[a-zA-Z0-9_-]+$') { throw 'Use an alphanumeric benchmark label.' }
if ($Mode -eq 'game' -and $BandwidthMbps -gt 0) { throw 'Bandwidth emulation is for the atlas comparison.' }
$QaRoot = (Resolve-Path $QaRoot).Path
$session = 'meh-benchmark-' + $Label
$artifactDir = Join-Path $QaRoot 'artifacts/meh-audit'
New-Item -ItemType Directory -Force $artifactDir | Out-Null
$scriptPath = Join-Path $artifactDir "benchmark-$Label.txt"
$reportPath = Join-Path $artifactDir "benchmark-$Label.json"
$scriptName = if ($Mode -eq 'game') { 'benchmark-browser.js' } else { 'benchmark-atlas.js' }
$checkpoints = if ($Mode -eq 'game') { 5 } else { 1 }
$script = [IO.File]::ReadAllText((Join-Path $PSScriptRoot $scriptName))
$script = $script.Replace('"__MEH_BENCHMARK_URL__"', (ConvertTo-Json $Url -Compress))
$script = $script.Replace('"__MEH_BENCHMARK_MODE__"', (ConvertTo-Json $Mode -Compress))
$script = $script.Replace('"__MEH_BENCHMARK_BANDWIDTH__"', [string]$BandwidthMbps)
[IO.File]::WriteAllText($scriptPath, $script, [Text.UTF8Encoding]::new($false))
$report = @()
try {
    npm.cmd --prefix $QaRoot run browser -- "-s=$session" open about:blank --idle-timeout=0
    if ($LASTEXITCODE -ne 0) { throw 'Failed to start Chromium.' }
    for ($index = 0; $index -lt $checkpoints; $index++) {
        $output = @(npm.cmd --prefix $QaRoot run browser -- "-s=$session" run-code --filename $scriptPath 2>&1 | ForEach-Object { "$_" })
        if ($LASTEXITCODE -ne 0) { throw ($output -join "`n") }
        $resultIndex = [Array]::IndexOf($output, '### Result')
        if ($resultIndex -lt 0) { throw ($output -join "`n") }
        $checkpoint = $output[$resultIndex + 1] | ConvertFrom-Json
        $memory = @(
            foreach ($process in $checkpoint.processes) {
                $windowsProcess = Get-Process -Id $process.id -ErrorAction SilentlyContinue
                if ($windowsProcess) {
                    [PSCustomObject]@{
                        type = $process.type
                        id = $process.id
                        privateBytes = $windowsProcess.PrivateMemorySize64
                        workingSetBytes = $windowsProcess.WorkingSet64
                    }
                }
            }
        )
        $checkpoint | Add-Member -NotePropertyName windowsMemory -NotePropertyValue $memory
        $checkpoint | Add-Member -NotePropertyName privateBytes -NotePropertyValue (($memory | Measure-Object privateBytes -Sum).Sum)
        $checkpoint | Add-Member -NotePropertyName workingSetBytes -NotePropertyValue (($memory | Measure-Object workingSetBytes -Sum).Sum)
        $report += $checkpoint
        [IO.File]::WriteAllText($reportPath, (ConvertTo-Json -InputObject $report -Depth 15), [Text.UTF8Encoding]::new($false))
        if ($Mode -eq 'game') {
            Write-Output ("{0}: art {1}, effects {2}, private {3:N1} MiB, load {4} ms" -f
                $checkpoint.name, $checkpoint.fighterArt.count, $checkpoint.effectArt.count,
                ($checkpoint.privateBytes / 1MB), $checkpoint.loadMs)
        } else {
            Write-Output ("{0}: {1} requests, {2:N2} MiB transferred, private {3:N1} MiB, load {4:N1} ms" -f
                $checkpoint.name, $checkpoint.requests, ($checkpoint.transferredBytes / 1MB),
                ($checkpoint.privateBytes / 1MB), $checkpoint.loadMs)
        }
    }
    Write-Output $reportPath
} finally {
    npm.cmd --prefix $QaRoot run browser -- "-s=$session" close
}
