[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$PagesPath = Join-Path $RepoRoot "src\ui\pages.tsx"
$ProductPath = Join-Path $RepoRoot "src\config\product.ts"
$PublicDirectory = Join-Path $RepoRoot "public"
$Pages = Get-Content -Raw -LiteralPath $PagesPath
$Product = Get-Content -Raw -LiteralPath $ProductPath

if ($Pages.Contains('data-template-surface="replace-before-release"')) {
    throw "Replace the starter workspace with the product-specific interface before release"
}

if ($Pages.Contains('class="hero"') -or $Pages.Contains('class="product-flow"')) {
    throw "Text-led hero and generic product-flow sections are not releaseable product surfaces"
}

if (-not $Pages.Contains("bouquet-art") -or $Pages -notmatch 'id="bloom-form"') {
    throw "Yose Bloom must ship its visual bouquet and contribution workspace"
}

if ($Pages -match '(?i)public validation|success criteria|experiment|仮説|成功条件') {
    throw "Research and experiment copy must not appear on the product surface"
}

if ($Product.Contains('"web-product-starter"') -or $Product.Contains('"Web Product Starter"')) {
    throw "Replace the starter product identity before release"
}

$OgPath = Join-Path $PublicDirectory "og.png"
if (-not (Test-Path -LiteralPath $OgPath) -or (Get-Item -LiteralPath $OgPath).Length -lt 10000) {
    throw "Expected a product-specific OG image larger than 10 KB"
}

$KeyFiles = @(
    Get-ChildItem -LiteralPath $PublicDirectory -File |
        Where-Object { $_.Name -match "^[a-zA-Z0-9-]{8,128}\.txt$" }
)
if ($KeyFiles.Count -ne 1) {
    throw "Expected exactly one generated IndexNow key file, found $($KeyFiles.Count)"
}

$Key = (Get-Content -Raw -LiteralPath $KeyFiles[0].FullName).Trim()
if ($Key -ne $KeyFiles[0].BaseName) {
    throw "IndexNow key file name and content do not match"
}

Write-Output "Product release contract is satisfied"
