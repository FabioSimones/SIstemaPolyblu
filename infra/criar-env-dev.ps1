# Cria infra/.env com uma senha aleatória para o PostgreSQL de desenvolvimento.
# Não sobrescreve um arquivo existente e não exibe a senha.
# Uso (na raiz do repositório): .\infra\criar-env-dev.ps1
$ErrorActionPreference = 'Stop'
$destino = Join-Path $PSScriptRoot '.env'
if (Test-Path $destino) { Write-Output "infra/.env já existe; nada foi alterado."; exit 0 }
$caracteres = [char[]]"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
$bytes = New-Object byte[] 32
$gerador = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $gerador.GetBytes($bytes) } finally { $gerador.Dispose() }
$senha = -join ($bytes | ForEach-Object { $caracteres[$_ % $caracteres.Length] })
# UTF-8 sem BOM: o Spring lê o arquivo como .properties.
[System.IO.File]::WriteAllText($destino, "POLYLINE_JAVA_DB_PASSWORD=$senha`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Output "infra/.env criado com uma senha aleatória (não exibida)."
