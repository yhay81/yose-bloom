[CmdletBinding()]
param(
    [switch]$Local
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$SqlPath = Join-Path $PSScriptRoot "product-metrics.sql"
$Wrangler = Join-Path $RepoRoot "node_modules\.bin\wrangler.cmd"
$Target = if ($Local) { "--local" } else { "--remote" }
$Sql = (Get-Content $SqlPath) -join " "

$Output = & $Wrangler d1 execute yose-bloom $Target --json --command $Sql
if ($LASTEXITCODE -ne 0) {
    throw "D1 metrics query failed with exit code $LASTEXITCODE"
}

$Payload = ($Output -join [Environment]::NewLine) | ConvertFrom-Json
$Row = $Payload[0].results[0]
if (-not $Row) {
    throw "D1 metrics query returned no result"
}

function Get-Percent {
    param(
        [int]$Numerator,
        [int]$Denominator
    )

    if ($Denominator -eq 0) { return $null }
    return [Math]::Round(($Numerator / $Denominator) * 100, 1)
}

$Users = [int]$Row.users
$Bouquets = [int]$Row.bouquets_created
$Shared = [int]$Row.shared_bouquets
$WithBlooms = [int]$Row.bouquets_with_blooms
$WithTen = [int]$Row.bouquets_with_ten_blooms
$Closed = [int]$Row.closed_bouquets
$Revealed = [int]$Row.revealed_bouquets

[ordered]@{
    generated_at = (Get-Date).ToUniversalTime().ToString("o")
    service = "yose-bloom"
    environment = if ($Local) { "local" } else { "production" }
    funnel = [ordered]@{
        users = $Users
        bouquets_created = $Bouquets
        shared_bouquets = $Shared
        blooms_saved = [int]$Row.blooms_saved
        bouquets_with_blooms = $WithBlooms
        bouquets_with_ten_blooms = $WithTen
        closed_bouquets = $Closed
        revealed_bouquets = $Revealed
        repeat_organizers = [int]$Row.repeat_organizers
        returned = [int]$Row.returned
        users_7d = [int]$Row.users_7d
        bouquets_7d = [int]$Row.bouquets_7d
    }
    rates = [ordered]@{
        creation_percent = Get-Percent $Bouquets $Users
        share_percent = Get-Percent $Shared $Bouquets
        first_contribution_percent = Get-Percent $WithBlooms $Bouquets
        ten_bloom_percent = Get-Percent $WithTen $Bouquets
        completion_percent = Get-Percent $Closed $WithBlooms
        delivery_percent = Get-Percent $Revealed $Closed
    }
} | ConvertTo-Json -Depth 4
