# Ambiente EFÊMERO de integração (testes de navegador com o backend real).
# - Sobe um PostgreSQL 18.7 descartável (sem volume) em 127.0.0.1:55470.
# - Empacota e inicia a API (perfil dev) em 127.0.0.1:8081, apontando para esse banco, com as contas fictícias
#   habilitadas e uma senha ALEATÓRIA gerada para esta execução (nunca exibida nem gravada em arquivo).
# - Roda o Playwright (Edge do sistema) com o Vite em 127.0.0.1:5174, cujo proxy /api vai para a API efêmera.
# - Ao final, encerra a API e remove o banco. Os bancos de desenvolvimento (55460) e antigo (55450) não são tocados.
# Uso (na pasta frontend):  .\e2e\integracao-efemera.ps1 -JavaHome "<caminho do JDK 25>"
param([Parameter(Mandatory = $true)][string]$JavaHome, [string[]]$ArgumentosDoPlaywright = @())
# Comandos externos (docker, mvnw, npx) escrevem avisos na saída de erro: as falhas são decididas pelo código de saída.
$ErrorActionPreference = 'Continue'
$frontend = Split-Path -Parent $PSScriptRoot
$backend = Join-Path (Split-Path -Parent $frontend) 'backend'
$container = 'polyline-e2e-postgres'

function Nova-Senha {
    $caracteres = [char[]]"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
    $bytes = New-Object byte[] 32
    $gerador = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $gerador.GetBytes($bytes) } finally { $gerador.Dispose() }
    -join ($bytes | ForEach-Object { $caracteres[$_ % $caracteres.Length] })
}

$senhaDoBanco = Nova-Senha
$senhaDasContas = Nova-Senha
$api = $null
$log = $null
# Variáveis de ambiente alteradas por este script: os valores anteriores são restaurados no final.
$anteriores = @{}
function Definir([string]$nome, [string]$valor) {
    if (-not $anteriores.ContainsKey($nome)) { $anteriores[$nome] = [Environment]::GetEnvironmentVariable($nome, 'Process') }
    [Environment]::SetEnvironmentVariable($nome, $valor, 'Process')
}
try {
    # O Vite 8 não admite dois servidores de desenvolvimento do mesmo projeto: pare o "npm run dev" (porta 5173) antes.
    foreach ($porta in 55470, 8081, 5174, 5173) {
        if (Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue) { throw "A porta $porta já está em uso; libere-a antes (na 5173, pare o npm run dev)." }
    }
    if (docker ps -a --filter "name=^/$container$" --format '{{.Names}}') { throw "O container $container já existe; remova-o antes (docker rm -f $container)." }
    # "-e POSTGRES_PASSWORD" sem valor: o Docker herda a variável deste processo (a senha não vai na linha de comando).
    Definir 'POSTGRES_PASSWORD' $senhaDoBanco
    docker run -d --rm --name $container -e POSTGRES_DB=polyline -e POSTGRES_USER=polyline -e POSTGRES_PASSWORD `
        -p 127.0.0.1:55470:5432 postgres:18.7 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível iniciar o PostgreSQL efêmero.' }
    $pronto = $false
    for ($i = 0; $i -lt 60 -and -not $pronto; $i++) { Start-Sleep -Milliseconds 500; docker exec $container pg_isready -U polyline -d polyline *> $null; $pronto = ($LASTEXITCODE -eq 0) }
    if (-not $pronto) { throw 'O PostgreSQL efêmero não ficou pronto.' }

    Definir 'JAVA_HOME' $JavaHome
    Push-Location $backend
    try { & .\mvnw.cmd -B -q -ntp -DskipTests package; if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar a API.' } } finally { Pop-Location }
    $jar = Get-ChildItem (Join-Path $backend 'target') -Filter 'polyline-backend-*.jar' | Where-Object { $_.Name -notlike '*plain*' } | Select-Object -First 1
    if (-not $jar) { throw 'JAR da API não encontrado em backend/target.' }

    # Configuração da API efêmera por variáveis de ambiente do próprio processo (têm prioridade sobre arquivos).
    Definir 'SPRING_PROFILES_ACTIVE' 'dev'
    Definir 'SERVER_PORT' '8081'
    Definir 'SPRING_DATASOURCE_URL' 'jdbc:postgresql://127.0.0.1:55470/polyline'
    Definir 'SPRING_DATASOURCE_PASSWORD' $senhaDoBanco
    Definir 'POLYLINE_JAVA_DB_PASSWORD' $senhaDoBanco
    Definir 'POLYLINE_CONTAS_DEV_HABILITADAS' 'true'
    Definir 'POLYLINE_CONTAS_DEV_SENHA' $senhaDasContas
    $log = Join-Path $env:TEMP 'polyline-e2e-api.log'
    $api = Start-Process -FilePath (Join-Path $JavaHome 'bin\java.exe') -ArgumentList '-jar', ('"' + $jar.FullName + '"') -WorkingDirectory $backend -PassThru -NoNewWindow -RedirectStandardOutput $log -RedirectStandardError "$log.err"
    $pronta = $false
    for ($i = 0; $i -lt 120 -and -not $pronta; $i++) {
        Start-Sleep -Milliseconds 500
        if ($api.HasExited) { throw "A API efêmera encerrou durante a inicialização. Veja $log." }
        try { $pronta = (Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8081/api/saude -TimeoutSec 2).StatusCode -eq 200 } catch { }
    }
    if (-not $pronta) { throw "A API efêmera não respondeu. Veja $log." }

    # A API já leu suas variáveis: as senhas e a configuração dela não seguem para o Playwright, o Vite e o navegador.
    foreach ($v in 'POSTGRES_PASSWORD', 'SPRING_DATASOURCE_PASSWORD', 'POLYLINE_JAVA_DB_PASSWORD', 'POLYLINE_CONTAS_DEV_SENHA', 'SPRING_PROFILES_ACTIVE', 'SERVER_PORT', 'SPRING_DATASOURCE_URL', 'POLYLINE_CONTAS_DEV_HABILITADAS') { Definir $v $null }
    Definir 'POLYLINE_E2E_SENHA' $senhaDasContas
    Definir 'POLYLINE_API_ALVO' 'http://127.0.0.1:8081'
    Definir 'POLYLINE_PORTA_INTERFACE' '5174'
    Push-Location $frontend
    try { & npx playwright test @ArgumentosDoPlaywright; $codigo = $LASTEXITCODE } finally { Pop-Location }
    exit $codigo
}
finally {
    if ($api -and -not $api.HasExited) { Stop-Process -Id $api.Id -Force }
    docker rm -f $container *> $null
    if ($log) { Remove-Item $log, "$log.err" -ErrorAction SilentlyContinue }
    foreach ($nome in $anteriores.Keys) { [Environment]::SetEnvironmentVariable($nome, $anteriores[$nome], 'Process') }
}
