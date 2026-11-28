# Sistema Polyline

Sistema web para gestão de processos industriais de PVC: laminação/recobrimento, extrusão, refilação, mistura, estoque, qualidade e manutenção.

## Estágio atual

**Existe só a fundação do backend.** A API inicia, aplica a migration inicial no PostgreSQL e expõe um único endpoint, de verificação de saúde, documentado no Swagger (só no ambiente de desenvolvimento).

**Ainda não existem:**
- autenticação e usuários;
- cadastros (perfis, lados), ordens de produção e demais módulos;
- frontend;
- integração contínua (CI);
- implantação.

O trabalho segue por funcionalidade: backend → testes automatizados → demonstração no Swagger → frontend correspondente.

| Etapa | Situação |
|---|---|
| TJ01: preparação do repositório | Concluída |
| TJ03: fundação do backend (Spring Boot, Flyway, PostgreSQL de desenvolvimento, Swagger, saúde) | Concluída |
| TJ06a: sessão e permissões na API | Próxima |
| TJ04, TJ05, TJ06b: esqueleto do frontend, prova interativa e telas de entrada | Não iniciadas |
| TJ07a/TJ07b, TJ08: perfis e lados (API e telas) e testes de ponta a ponta | Não iniciadas |

## Stack

| Camada | Tecnologia | Versão em uso |
|---|---|---|
| Linguagem | Java | 25 (LTS) |
| Backend | Spring Boot (monólito modular por domínio, verificado com Spring Modulith) | 4.2.0 |
| Banco | PostgreSQL | 18.7 |
| Migrations | Flyway (scripts SQL em `backend/src/main/resources/db/migration`) | 12.11 (gerenciado pelo Spring Boot) |
| Documentação da API | springdoc-openapi + Swagger UI | 3.2.1 |
| Testes | JUnit 6, Spring Boot Test, Testcontainers (PostgreSQL 18.7) | gerenciados pelo Spring Boot |
| Build | Maven Wrapper (Maven 3.10.2, com SHA-256 conferido) | — |
| Frontend (planejado) | React + TypeScript + Vite | ainda não criado |

## Estrutura

```
backend/    API Spring Boot (Maven Wrapper)
  src/main/java/polyline/saude/        verificação de saúde (GET /api/saude)
  src/main/java/polyline/plataforma/   erros (Problem Details), segurança e OpenAPI
  src/main/resources/db/migration/     migrations Flyway
infra/      PostgreSQL de desenvolvimento (Docker Compose)
```

## Como executar (verificado no Windows 11, PowerShell, Docker Desktop)

**Pré-requisitos:**
- Docker em execução;
- um JDK 25, com `JAVA_HOME` apontando para ele;
- o Maven não precisa ser instalado, porque o wrapper baixa a versão fixada e confere o SHA-256.

1. **Senha local do banco de desenvolvimento** (uma vez). O comando cria `infra/.env`, que não é versionado, e não exibe a senha:
   ```powershell
   .\infra\criar-env-dev.ps1
   ```
   Em outros sistemas, copie `infra/.env.example` para `infra/.env` e troque o valor, usando só letras e números.

2. **Banco de desenvolvimento.** Usa o PostgreSQL 18.7 só em `127.0.0.1:55460`, com projeto `polyline-java-dev` e volume próprio:
   ```powershell
   docker compose -f infra/compose.dev.yaml up -d
   ```
   **Nunca** use `down -v`, que apaga o volume.

3. **Testes**, executados de dentro de `backend/`. O Testcontainers sobe um PostgreSQL 18.7 descartável, e o banco de desenvolvimento não é usado:
   ```powershell
   cd backend
   $env:JAVA_HOME = "<caminho do JDK 25>"
   .\mvnw.cmd verify
   ```

4. **API** no perfil de desenvolvimento, também de dentro de `backend/`, com o banco do passo 2 ligado:
   ```powershell
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
   ```
   - A API escuta só em `127.0.0.1:8080`. A migration é aplicada na inicialização.
   - Swagger UI: http://localhost:8080/swagger-ui/index.html
   - Saúde: http://localhost:8080/api/saude, que responde `{"status":"ok","banco":"ok"}`.

**Fora do perfil `dev`:**
- não há banco configurado nem migration automática;
- a documentação interativa fica desligada;
- toda rota não liberada responde `401`, em Problem Details.

## Configuração e segredos

- Credenciais nunca entram no repositório. A senha do banco de desenvolvimento fica em `infra/.env`, que é ignorado pelo git.
- `infra/.env.example` mostra o formato, com valor fictício.
- A resolução de dependências fica restrita ao Maven Central (`backend/.mvn/settings.xml`).

## Como contribuir

- Cada commit identifica a etapa, por exemplo `TJ06a: sessão e permissões na API`.
- Antes do commit:
  - executar `.\mvnw.cmd verify`;
  - revisar o diff, inclusive em busca de credenciais e arquivos locais.
- Sem force push e sem contornar a proteção da branch `main`.

## Licença

Ainda não definida.
