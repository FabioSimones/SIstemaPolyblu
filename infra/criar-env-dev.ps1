# Cria ou completa infra/.env (não versionado) para o ambiente de desenvolvimento.
# - Acrescenta só as chaves que faltarem; nunca sobrescreve um valor existente.
# - Senhas aleatórias (letras e números); nenhuma senha é exibida.
# - As contas fictícias (admin, gerente, supervisor, operador) ficam DESABILITADAS, a menos que se use -HabilitarContasDev.
# Uso (na raiz do repositório):
#   .\infra\criar-env-dev.ps1                       # cria/completa, contas desabilitadas
#   .\infra\criar-env-dev.ps1 -HabilitarContasDev   # habilita explicitamente as contas fictícias
#   .\infra\criar-env-dev.ps1 -DesabilitarContasDev
# A senha das contas fictícias está em POLYLINE_CONTAS_DEV_SENHA, dentro de infra/.env (abra o arquivo para consultá-la).
param([switch]$HabilitarContasDev, [switch]$DesabilitarContasDev)
$ErrorActionPreference = 'Stop'
$destino = Join-Path $PSScriptRoot '.env'

function Nova-Senha {
    $caracteres = [char[]]"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
    $bytes = New-Object byte[] 32
    $gerador = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $gerador.GetBytes($bytes) } finally { $gerador.Dispose() }
    -join ($bytes | ForEach-Object { $caracteres[$_ % $caracteres.Length] })
}

$linhas = New-Object System.Collections.Generic.List[string]
if (Test-Path $destino) { foreach ($l in [System.IO.File]::ReadAllLines($destino)) { $linhas.Add($l) } }
function Tem-Chave($chave) { foreach ($l in $linhas) { if ($l -match "^\s*$chave=") { return $true } }; return $false }

$acrescentadas = @()
if (-not (Tem-Chave 'POLYLINE_JAVA_DB_PASSWORD')) { $linhas.Add("POLYLINE_JAVA_DB_PASSWORD=$(Nova-Senha)"); $acrescentadas += 'POLYLINE_JAVA_DB_PASSWORD' }
if (-not (Tem-Chave 'POLYLINE_CONTAS_DEV_SENHA')) { $linhas.Add("POLYLINE_CONTAS_DEV_SENHA=$(Nova-Senha)"); $acrescentadas += 'POLYLINE_CONTAS_DEV_SENHA' }
if (-not (Tem-Chave 'POLYLINE_CONTAS_DEV_HABILITADAS')) { $linhas.Add('POLYLINE_CONTAS_DEV_HABILITADAS=false'); $acrescentadas += 'POLYLINE_CONTAS_DEV_HABILITADAS' }

if ($HabilitarContasDev -or $DesabilitarContasDev) {
    $valor = if ($HabilitarContasDev) { 'true' } else { 'false' }
    for ($i = 0; $i -lt $linhas.Count; $i++) {
        if ($linhas[$i] -match '^\s*POLYLINE_CONTAS_DEV_HABILITADAS=') { $linhas[$i] = "POLYLINE_CONTAS_DEV_HABILITADAS=$valor" }
    }
}

# UTF-8 sem BOM e LF: o Spring lê o arquivo como .properties.
[System.IO.File]::WriteAllText($destino, (($linhas -join "`n") + "`n"), (New-Object System.Text.UTF8Encoding($false)))
if ($acrescentadas.Count -gt 0) { Write-Output "infra/.env: chaves acrescentadas (valores não exibidos): $($acrescentadas -join ', ')." }
else { Write-Output 'infra/.env: nenhuma chave nova; valores existentes mantidos.' }
if ($HabilitarContasDev) { Write-Output 'Contas fictícias de desenvolvimento HABILITADAS (perfil dev).' }
if ($DesabilitarContasDev) { Write-Output 'Contas fictícias de desenvolvimento desabilitadas.' }
