# Sistema Polyline

Sistema web para gestão de processos industriais de PVC: laminação/recobrimento, extrusão, refilação, mistura, estoque, qualidade e manutenção.

## Estágio atual

**Disponível hoje: o backend (fundação e autenticação) e o frontend de autenticação.**
- A API inicia e aplica as migrations no PostgreSQL.
- Expõe a verificação de saúde e a autenticação por sessão com proteção CSRF (`/api/auth`).
- As roles Admin, Gerente, Supervisor e Operador existem, mas ainda não há recurso de negócio que as use.
- Tudo fica documentado no Swagger, só no ambiente de desenvolvimento.
- O frontend (React) tem tela de entrada, verificação da sessão, uma área autenticada simples (usuário e funções no controle de conta) e saída, com erros gerais e resultados em notificações. É integrado à API real.

**Planejado, ainda não existe:**
- cadastros (perfis, lados), ordens de produção e demais módulos;
- gestão de usuários, cadastro público, recuperação de senha e 2FA;
- telas além da autenticação (a estrutura A/B e a tipografia ainda estão em avaliação; o visual atual é provisório);
- integração contínua (CI);
- implantação.

O trabalho segue por funcionalidade: backend → testes automatizados → demonstração no Swagger → frontend correspondente.

| Etapa | Situação |
|---|---|
| TJ01: preparação do repositório | Concluída |
| TJ03: fundação do backend (Spring Boot, Flyway, PostgreSQL de desenvolvimento, Swagger, saúde) | Concluída |
| TJ06a: sessão e permissões na API | Concluída |
| TJ04 (fundação do frontend) e TJ06b (telas de entrada, sessão e saída) | Concluídas |
| TJ05: prova interativa da interface | Não iniciada |
| TJ07a/TJ07b, TJ08: perfis e lados (API e telas) e testes de ponta a ponta | Não iniciadas |

## Telas

Capturas reais da versão atual, feitas no Edge com zoom de 100%, backend real e conta fictícia. Só a autenticação e a
área de trabalho mínima existem; as demais telas são planejadas. Todas as capturas, inclusive as de erro, estão na
[galeria de telas](docs/design/GALERIA.md).

![Tela de entrada no desktop: imagem ilustrativa de forro de PVC à esquerda e formulário com usuário, senha e botão Entrar à direita](docs/imagens/login-desktop.png)

*Tela de entrada no desktop. A imagem é ilustrativa, gerada por IA.*

| Erro de entrada | Controle de conta | Entrada no celular |
|---|---|---|
| ![Notificação "Não foi possível entrar" no canto superior direito, sem cobrir o formulário](docs/imagens/login-erro-desktop.png) | ![Área de trabalho com o controle de conta aberto, mostrando usuário, função e o botão Sair](docs/imagens/area-de-trabalho-menu-conta-desktop.png) | ![Tela de entrada no celular, com faixa da marca no topo e formulário em largura total](docs/imagens/login-mobile.png) |
| Credenciais recusadas: notificação no canto superior direito e foco de volta na senha. | Área de trabalho, ainda sem módulos, com o controle de conta aberto. | No celular, a imagem vira uma faixa e o formulário ocupa a largura toda. |

## Stack

| Camada | Tecnologia | Versão em uso |
|---|---|---|
| Linguagem | Java | 25 (LTS) |
| Backend | Spring Boot (monólito modular por domínio, verificado com Spring Modulith) | 4.2.0 |
| Banco | PostgreSQL | 18.7 |
| Migrations | Flyway (scripts SQL em `backend/src/main/resources/db/migration`) | 12.11 (gerenciado pelo Spring Boot) |
| Documentação da API | springdoc-openapi + Swagger UI | 3.2.1 |
| Segurança | Spring Security (sessão por cookie, CSRF, BCrypt) | 7.2 (gerenciado pelo Spring Boot) |
| Testes | JUnit 6, Spring Boot Test, Testcontainers (PostgreSQL 18.7) | gerenciados pelo Spring Boot |
| Build | Maven Wrapper (Maven 3.10.2, com SHA-256 conferido) | — |
| Frontend | React + TypeScript + Vite; React Router; TanStack Query | React 19.3.1; TypeScript 6.0.3; Vite 8.4.0; React Router 8.5.3; TanStack Query 5.108.4 |
| Testes do frontend | Vitest + Testing Library (jsdom 29); Playwright Test com o Edge do sistema | Vitest 5.1.2; Playwright 1.65.1 |

## Estrutura

```
backend/    API Spring Boot (Maven Wrapper)
  src/main/java/polyline/saude/        verificação de saúde (GET /api/saude)
  src/main/java/polyline/identidade/   usuários, roles, autenticação (/api/auth) e políticas
  src/main/java/polyline/plataforma/   erros (Problem Details), segurança e OpenAPI
  src/main/resources/db/migration/     migrations Flyway
frontend/   interface React + TypeScript (Vite)
  src/api/          cliente HTTP (/api na mesma origem, CSRF) e contrato de autenticação
  src/sessao/       estado da sessão (TanStack Query) e caminho de retorno seguro
  src/componentes/  componentes compartilhados (botão, campo, marca, controle de conta, moldura, notificações)
  src/paginas/      telas (entrar, área autenticada, indisponibilidade, não encontrada)
  e2e/              testes no navegador com o backend real (ambiente efêmero)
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
   Em outros sistemas, copie `infra/.env.example` para `infra/.env` e troque os valores, usando só letras e números.

   **Contas fictícias de desenvolvimento** (`admin`, `gerente`, `supervisor`, `operador`, uma role cada):
   - ficam desligadas por padrão;
   - para habilitá-las explicitamente:
     ```powershell
     .\infra\criar-env-dev.ps1 -HabilitarContasDev
     ```
   - a senha (a mesma para as quatro) é o valor de `POLYLINE_CONTAS_DEV_SENHA` em `infra/.env`;
   - só são criadas no perfil `dev`, com o banco na própria máquina;
   - uma conta existente nunca tem a senha redefinida.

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

5. **Autenticação pelo Swagger**, no grupo "Autenticação":
   1. `GET /api/auth/csrf`;
   2. `POST /api/auth/login`, com `{"usuario":"supervisor","senha":"…"}`;
   3. `GET /api/auth/eu`;
   4. `POST /api/auth/logout`.
   - O Swagger lê o cookie `XSRF-TOKEN` e envia o cabeçalho `X-XSRF-TOKEN` sozinho, sem desligar a proteção.
   - Respostas:
     - 401 = sem sessão ou credenciais recusadas, com mensagem sempre genérica;
     - 403 = sessão sem permissão ou token CSRF ausente/inválido;
     - 503 = credenciais impossíveis de verificar no momento.
   - Cinco tentativas erradas bloqueiam a conta por 5 minutos.

**Fora do perfil `dev`:**
- não há banco configurado nem migration automática;
- a documentação interativa fica desligada;
- toda rota não liberada responde `401`, em Problem Details.

### Frontend (verificado no Windows 11, Node 24.11.1)

**Pré-requisitos:** Node 24 ou superior. O `frontend/.npmrc` do projeto:
- fixa as versões exatas;
- recusa Node incompatível;
- não executa scripts de instalação de dependências.

```powershell
cd frontend
npm ci                 # instala exatamente o que está no package-lock.json
npm run dev            # http://localhost:5173 (com a API do passo 4 ligada; /api é repassado para 127.0.0.1:8080)
npm test               # testes de unidade e integração (Vitest)
npm run typecheck      # TypeScript
npm run lint           # ESLint
npm run build          # build de produção em frontend/dist
```

**Testes no navegador com o backend real** (Edge do sistema, desktop 1440 px e celular 390 px), em ambiente efêmero:
```powershell
cd frontend
.\e2e\integracao-efemera.ps1 -JavaHome "<caminho do JDK 25>"
```
- O script sobe um PostgreSQL 18.7 descartável e a API em `127.0.0.1:8081`, com contas fictícias e uma senha aleatória gerada só para a execução.
- Depois roda o Playwright, com o Vite em `127.0.0.1:5174`, e remove tudo ao final.
- Os bancos de desenvolvimento não são usados.
- Pare o `npm run dev` antes de rodar: o Vite 8 não admite dois servidores de desenvolvimento do mesmo projeto.

## Configuração e segredos

- Credenciais nunca entram no repositório. A senha do banco de desenvolvimento fica em `infra/.env`, que é ignorado pelo git.
- `infra/.env.example` mostra o formato, com valor fictício.
- A resolução de dependências fica restrita ao Maven Central (`backend/.mvn/settings.xml`).
- O frontend não guarda senha, sessão nem token no navegador. A sessão fica num cookie HttpOnly, e o token CSRF vem do cookie `XSRF-TOKEN` emitido pela API.

## Como contribuir

- Cada commit identifica a etapa, por exemplo `TJ07a: perfis e lados na API`.
- Antes do commit:
  - executar `.\mvnw.cmd verify`;
  - revisar o diff, inclusive em busca de credenciais e arquivos locais.
- Sem force push e sem contornar a proteção da branch `main`.

## Licença

Ainda não definida.
