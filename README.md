# Sistema Polyline

Sistema web para gestão de processos industriais de PVC: laminação/recobrimento, extrusão, refilação, mistura, estoque, qualidade e manutenção.

## Estágio atual

**Disponível hoje: o backend (fundação, autenticação, gestão de usuários, imagem do perfil, mural e informativos) e o frontend correspondente.**
- A API inicia e aplica as migrations no PostgreSQL.
- Expõe a verificação de saúde e a autenticação por sessão com proteção CSRF (`/api/auth`).
- As roles Admin, Gerente, Supervisor, Operador e Ajudante de operador existem. A API de perfis de PVC (`/api/perfis`) usa as roles (o Ajudante consulta como o Operador, sem escrita); suas telas ainda não existem.
- Gestão de usuários (Administração → Usuários), para Admin, Gerente e Supervisor:
  - hierarquia: o Admin gerencia todos; o Gerente, Supervisor, Operador e Ajudante; o Supervisor, Operador e Ajudante (que pode ser promovido a Operador);
  - cadastro com dados pessoais (nome completo e data de nascimento obrigatórios; apelido, e-mail e telefone opcionais), senha temporária e troca obrigatória no primeiro acesso;
  - dados pessoais editáveis sem encerrar as sessões da pessoa; contas anteriores mostram "Não informado";
  - troca de perfil, inativação e reativação com confirmação, sem exclusão;
  - histórico das ações;
  - conta inativada ou alterada perde as sessões abertas na requisição seguinte.
- Imagem do perfil (desde 2026-12-03): cada usuário escolhe um dos 8 avatares do projeto ou envia uma foto (JPEG ou PNG, até 5 MB), pelo menu da própria conta; a foto é conferida pelo conteúdo, recortada, reduzida a 256 × 256 e regravada sem metadados. Mudar a imagem não encerra sessões nem dá acesso a outros dados.
- Mural (página inicial de todos os perfis, depois da entrada e da troca obrigatória de senha):
  - aniversariantes do mês (nome completo, imagem e dia/mês, sem ano nem contatos), em ordem de dia e nome, com destaque para os de hoje;
  - **comunicados depois do login** (desde 2026-12-04, no lugar da janela de aniversário uma vez por dia): uma modal central com um carrossel dos aniversariantes do dia (juntos num slide) e dos informativos vigentes, avanço a cada 5 s, Pausar/Retomar e setas; não reabre ao atualizar nem ao navegar; "Ver comunicados" no mural a reabre;
  - informativos publicados por Admin, Gerente e Supervisor (Supervisor desde 2026-12-04; título, texto, imagem opcional, período e ordem), também consultáveis no mural em carrossel sem avanço automático.
- Tudo fica documentado no Swagger, só no ambiente de desenvolvimento.
- O frontend (React) tem tela de entrada, verificação da sessão, mural, imagem do perfil, controle de conta e saída, com erros gerais e resultados em notificações. É integrado à API real.
- Navegação por módulos: no computador, módulos no cabeçalho (os indisponíveis como "Em breve") e menu lateral só com as funções do módulo aberto. No celular e no tablet, painel em dois níveis: primeiro os módulos e, ao escolher um, as funções dele, com "Voltar aos módulos". As páginas das funções da Laminação só informam que ainda não estão disponíveis.

**Planejado, ainda não existe:**
- as funções da Laminação (ordens de produção, conferência, cadastros de perfis, cores da base e lâminas) e os demais módulos;
- cadastro público, recuperação de senha sem gestor e 2FA;
- composição das telas de trabalho (listas, detalhes, densidade) e tipografia definitiva, ainda em avaliação;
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
| TJ07a: perfis e lados na API | Implementada, aguarda commit |
| Gestão de usuários (API e telas), priorizada antes da TJ07b | Implementada, aguarda commit |
| TJU2 (Ajudante de operador) e TJU3 (dados pessoais) | Implementadas, aguardam commit |
| Imagem do perfil, TJM1 (mural e aniversariantes) e TJM2 (informativos) | Implementadas, aguardam commit |
| TJ07b (telas de perfis) e TJ08 (paridade e ponta a ponta) | Não iniciadas |

## Telas

Capturas reais da versão atual, feitas no Edge com zoom de 100%, backend real e contas fictícias. Existem a autenticação,
o mural, a imagem do perfil, a navegação por módulos e a administração de usuários e de informativos; as funções da Laminação e os demais módulos
são planejados. Todas as
capturas, inclusive as de erro e do menu recolhido, estão na [galeria de telas](docs/design/GALERIA.md).

![Laminação no desktop: módulo destacado no cabeçalho, menu lateral com as funções e a página Ordens de produção, que informa que a função ainda não está disponível](docs/imagens/laminacao-desktop.png)

*Laminação no desktop: módulos no cabeçalho e funções no menu lateral. As funções ainda não existem, e a página diz isso.*

| Entrada | Erro de entrada | Menu no celular (módulos) |
|---|---|---|
| ![Tela de entrada no desktop: imagem ilustrativa de forro de PVC à esquerda e formulário com usuário, senha e botão Entrar à direita](docs/imagens/login-desktop.png) | ![Notificação "Não foi possível entrar" no canto superior direito, sem cobrir o formulário](docs/imagens/login-erro-desktop.png) | ![Painel Navegação no celular: Mural no nível principal, separado da seção Módulos, com Laminação e Administração levando às funções](docs/imagens/menu-principal-mobile.png) |
| Tela de entrada. A imagem é ilustrativa, gerada por IA. | Credenciais recusadas: notificação no canto superior direito e foco de volta na senha. | No celular, o painel mostra primeiro os módulos; escolher um módulo mostra as funções dele. Captura anterior ao mural: o primeiro item hoje se chama "Mural". |

| Mural no celular | Comunicados depois do login | Imagem do perfil |
|---|---|---|
| ![Mural no celular com o carrossel de informativos e a lista de aniversariantes de dezembro, três deles destacados como Hoje](docs/imagens/mural/mural-celular-pagina-inteira.png) | ![Modal Comunicados centrada sobre o mural, com o slide Aniversariantes de hoje, o botão Pausar, as setas e o contador 1 de 3](docs/imagens/mural/comunicados-aniversario-desktop.png) | ![Página Imagem do perfil com a imagem padrão atual e o avatar Rolos de laminação escolhido, ainda não aplicado, com o aviso de que não está em uso](docs/imagens/mural/imagem-do-perfil-escolha-de-avatar-desktop.png) |
| Página inicial de todos os perfis: informativos vigentes e aniversariantes do mês (dados fictícios). | Depois de cada login: aniversariantes do dia e informativos num carrossel de 5 s, com Pausar/Retomar; "Ver comunicados" no mural a reabre. | Avatar ou foto, pelo menu da própria conta. |

| Administração → Usuários | Inativar, com confirmação | Primeiro acesso |
|---|---|---|
| ![Lista de usuários no desktop com usuário, nome completo, perfil, situação e a etiqueta "Troca de senha pendente"](docs/imagens/usuarios-lista-desktop.png) | ![Diálogo "Inativar joao.lima?" sobre o detalhe da conta, com os botões Cancelar e Inativar](docs/imagens/usuarios-inativar-confirmacao-desktop.png) | ![Tela "Troque sua senha" com senha temporária, nova senha e confirmação, sem navegação de módulos](docs/imagens/primeiro-acesso-troca-de-senha-desktop.png) |
| Contas que o perfil do gestor gerencia, inclusive as inativas, com o nome completo (dados fictícios). | A inativação encerra as sessões abertas da conta; o histórico é mantido. | Com senha temporária, só a troca de senha aparece, e a API recusa os módulos até a troca. |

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
  src/navegacao/    módulos, funções da Laminação, menu lateral e painel do celular
  src/paginas/      telas (entrar, área de trabalho, funções, indisponibilidade, não encontrada)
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

   **Contas fictícias de desenvolvimento** (`admin`, `gerente`, `supervisor`, `operador`, `ajudante`, uma role cada, sem dados pessoais):
   - ficam desligadas por padrão;
   - para habilitá-las explicitamente:
     ```powershell
     .\infra\criar-env-dev.ps1 -HabilitarContasDev
     ```
   - a senha (a mesma para as cinco) é o valor de `POLYLINE_CONTAS_DEV_SENHA` em `infra/.env`;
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
