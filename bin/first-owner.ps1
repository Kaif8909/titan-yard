$ErrorActionPreference = 'Stop'
$name = Read-Host 'Owner display name'
$email = Read-Host 'Owner email'
$secret = Read-Host 'Choose an owner password (15-72 bytes)' -AsSecureString
$confirm = Read-Host 'Confirm password' -AsSecureString
try {
    $plain = [Net.NetworkCredential]::new('', $secret).Password
    if ($plain -cne [Net.NetworkCredential]::new('', $confirm).Password) { throw 'Passwords differ.' }
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    @{ name=$name; email=$email; password=$plain } | ConvertTo-Json -Compress | php (Join-Path $PSScriptRoot 'first-owner.php')
    exit $LASTEXITCODE
} finally {
    $plain = $null
    $secret.Dispose()
    $confirm.Dispose()
}
