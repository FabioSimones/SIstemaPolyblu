# Índice de evidências (2026-12-03)

Evidências da demonstração do que já existia (etapa 1) e das entregas de imagem do perfil, mural, aniversariantes e
informativos (etapas 2 a 5). Todos os dados são fictícios e vêm de ambientes descartáveis (PostgreSQL efêmero, contas
de desenvolvimento com senha aleatória da execução). Nenhuma captura mostra senha, cookie, token ou corpo de requisição
com credencial; nas capturas do Swagger, o bloco `curl` e a URL da requisição foram ocultados por CSS antes da captura,
porque mostrariam o cabeçalho `X-XSRF-TOKEN`.

**Verificação automatizada não é aprovação.** A coluna "Resultado" diz o que foi observado. "Aprovação humana" fica
**Pendente** até o Fábio revisar; nenhuma proposta vira decisão por ter sido demonstrada.

## Etapa 1: demonstração do que já existia (código do commit `78ef157`)

Ambiente: cópia isolada do commit `78ef157` (worktree temporária, já removida), backend real no perfil `dev`, banco
efêmero, Playwright MCP com janela visível (Edge, 1440 × 900 e 390 × 844). Pasta:
`docs/imagens/validacao-usuarios/`.

| # | Cenário | Arquivo | Resultado observado | Limitações | Aprovação humana |
|---|---|---|---|---|---|
| 1 | Nome completo, apelido e login com o mesmo valor ("bruna") | `01-cadastro-campos-coincidentes-desktop.png` | Formulário preenchido com os três campos iguais, sem aviso | Captura antes do envio | Pendente |
| 2 | O cadastro com valores coincidentes é aceito | `02-cadastro-aceito-ficha-desktop.png` | Ficha criada; os três valores aparecem como informados | — | Pendente |
| 3 | Lista depois dos cadastros da demonstração | `03-lista-apos-cadastros-desktop.png` | bruna, carlos.mendes e debora.ribeiro com "Troca de senha pendente"; contas antigas com "Não informado" | — | Pendente |
| 4 | E-mail opcional e repetido entre contas | `04-swagger-email-repetido-aceito.png` | `GET /api/usuarios/7` mostra o mesmo e-mail de outra conta (`setor.laminacao@exemplo.com.br`), aceito no cadastro | A aceitação do cadastro está no resultado 200; a captura mostra a consulta | Pendente |
| 5 | Nome completo já preenchido não pode ser apagado | `05-swagger-nome-apagado-recusado.png` | `PUT …/dados-pessoais` com nome vazio: 400, erro no campo `nomeCompleto` | — | Pendente |
| 6 | Nascimento já preenchido não pode ser apagado | `06-swagger-nascimento-apagado-recusado.png` | Nascimento nulo: 400, "Informe a data de nascimento." no campo `dataNascimento` | — | Pendente |
| 7 | Nome e nascimento podem ser corrigidos | `07-swagger-nome-e-nascimento-corrigidos.png` | 200; "Bruna Carvalho Nunes", 1992-07-15; versão dos dados pessoais 1 → 2; versão da conta continua 0 (sessões mantidas) | — | Pendente |
| 8 | Dados pessoais só pelo gestor na hierarquia: supervisor sobre o gerente | `08-swagger-supervisor-dados-de-gerente-404.png` | 404 "Usuário não encontrado entre as contas que você gerencia." (não revela que a conta existe) | — | Pendente |
| 9 | Supervisor sobre a própria conta | `09-swagger-supervisor-propria-conta-403.png` | 403 "Sua própria conta não é alterada por esta tela. Peça a outro gestor." | — | Pendente |
| 10 | Perfil sem autorização na API: operador lista usuários | `10-swagger-operador-lista-de-usuarios-403.png` | 403 "Seu usuário não tem permissão para este recurso." | — | Pendente |
| 11 | Perfil sem autorização na tela | `11-operador-administracao-acesso-negado-desktop.png` | "Acesso negado"; o módulo Administração não aparece para o operador | Texto "Voltar à área de trabalho" é do código antigo (hoje "Voltar ao mural") | Pendente |
| 12 | Primeiro acesso: troca obrigatória | `12-primeiro-acesso-troca-obrigatoria-desktop.png` | Só a troca de senha, sem navegação de módulos | — | Pendente |
| 13 | Primeiro acesso concluído | `13-primeiro-acesso-concluido-ajudante-desktop.png` | Área de trabalho (rótulo da época) com a notificação "Senha trocada." | — | Pendente |
| 14 | Promoção de Ajudante a Operador | `14-promocao-ajudante-a-operador-desktop.png` | Ficha com o perfil Operador e a notificação de sucesso | — | Pendente |
| 15 | Sessão do promovido encerrada | `15-sessao-do-promovido-encerrada-desktop.png` | A sessão anterior da conta promovida volta à tela Entrar na próxima ação | A captura mostra só a tela Entrar; o encerramento foi conferido pela navegação | Pendente |
| 16 | Inativação: confirmação | `16-inativacao-confirmacao-desktop.png` | Diálogo de confirmação antes de inativar | — | Pendente |
| 17 | Inativação concluída | `17-inativacao-concluida-desktop.png` | Situação "Inativo" e notificação "Usuário debora.ribeiro inativado." | — | Pendente |
| 18 | Conta inativa não entra | `18-conta-inativa-login-recusado-desktop.png` | Mensagem genérica de falha de entrada (não revela que a conta está inativa) | — | Pendente |
| 19 | Lista no celular | `19-lista-celular.png` | Lista legível em 390 px, sem rolagem lateral | — | Pendente |

As quatro interpretações conferidas (nome completo/apelido/login separados e com valores que podem coincidir; nome e
nascimento corrigíveis, mas não apagáveis; dados pessoais editados pelo gestor na hierarquia; e-mail opcional e não
único) **são o comportamento implementado e observado**, não decisões novas. Continuam com o status que têm em
`docs/funcional/04-GESTAO-DE-USUARIOS.md`.

## Etapas 2 a 5: imagem do perfil, mural, aniversariantes e informativos (código local, sem commit)

Ambiente: ambiente efêmero (`frontend/e2e/integracao-efemera.ps1`) mantido de pé por um apoio temporário, já apagado,
que entregava sessões das contas fictícias direto ao navegador. Playwright MCP com Edge visível: 1440 × 900 no desktop
e 390 × 844 no celular, além de 320 px com o texto a 200 %. Pasta: `docs/imagens/mural/`.

Dados fictícios: nomes completos inventados nas contas de desenvolvimento e em três contas novas. A "foto" de perfil é
uma paisagem abstrata e a ilustração do informativo são réguas de forro estilizadas, ambas desenhadas por código
(Java2D) para estas capturas, sem pessoa, rosto, marca ou material de terceiros. Os avatares são os oito SVG do projeto
(`frontend/src/assets/avatares/ORIGEM.md`). Data da empresa nas capturas: 03/12/2026 (America/Sao_Paulo).

| # | Cenário | Arquivo | Resultado observado | Limitações | Aprovação humana |
|---|---|---|---|---|---|
| M1 | Acesso pela conta: link "Imagem do perfil" no painel da conta | `conta-menu-imagem-do-perfil-desktop.png` | Link antes de "Sair"; ausente na troca obrigatória de senha (conferido no código; sem teste próprio) | — | Pendente |
| M2 | Escolha de avatar | `imagem-do-perfil-escolha-de-avatar-desktop.png` | Oito avatares em rádios; "Forro em réguas" selecionado, com a imagem padrão (inicial) ainda como atual | — | Pendente |
| M3 | Avatar salvo | `imagem-do-perfil-avatar-escolhido-desktop.png` | Notificação "Avatar escolhido."; o controle de conta já mostra o avatar | Uma opção aparece com borda de hover (posição do mouse) | Pendente |
| M4 | Foto enviada | `imagem-do-perfil-foto-enviada-desktop.png` | Foto recortada em círculo, "Foto enviada por você.", botão "Remover imagem"; a resposta da foto é `image/jpeg` | — | Pendente |
| M5 | Arquivo que não é imagem | `imagem-do-perfil-arquivo-recusado-desktop.png` | "Escolha uma imagem em JPEG ou PNG." junto ao campo, sem envio | A notificação do envio anterior ainda aparece no canto | Pendente |
| M6 | Imagem do perfil no celular | `imagem-do-perfil-celular.png` | Grade em duas colunas, sem rolagem lateral | **Defeito encontrado nesta validação e corrigido** (a grade passava da tela); captura feita depois da correção | Pendente |
| M7 | Mural no desktop | `mural-desktop.png` | Carrossel "1 de 2" com o informativo de ordem 1 e imagem; aniversariantes de dezembro com três "Hoje" | — | Pendente |
| M8 | Lista ordenada de aniversariantes | `aniversariantes-lista-ordenada-desktop.png` | 01/12, 03/12 (Carlos, Juliana, Rafael: desempate por nome), 18/12, 27/12; conta de janeiro fora; foto, avatar ou inicial; sem ano | — | Pendente |
| M9 | Modal com uma pessoa | `modal-aniversario-uma-pessoa-desktop.png` | Abre sozinha na primeira visita do dia, com o foco no título (sem anel em "Fechar"); não reaparece ao recarregar | Frequência é **proposta** (M-11). **Refeita em 2026-12-03 (revisão R)**, depois da troca do foco inicial | Pendente |
| M10 | Modal com várias pessoas (desktop) | `modal-aniversario-varias-pessoas-desktop.png` | Três pessoas em ordem alfabética (inicial, avatar e foto); foco no título; ao fechar sozinha, o foco vai ao título "Mural" | Refeita na revisão R | Pendente |
| M11 | Modal com várias pessoas (celular) | `modal-aniversario-varias-pessoas-celular.png` | Abre sozinha a 390 px com `scrollTop` 0 e o foco no título; Esc fecha e o foco vai ao título "Mural" (reaberta pelo botão, o foco volta ao botão: teste de navegador) | Refeita na revisão R | Pendente |
| M12 | Mural no celular | `mural-celular.png`, `mural-celular-pagina-inteira.png` | Informativos acima, aniversariantes abaixo, sem rolagem lateral | A página inteira foi capturada com a janela na altura do documento | Pendente |
| M13 | Segundo informativo no carrossel | `mural-celular-segundo-informativo.png` | "Próximo informativo" leva a "2 de 2", sem animação | Sem avanço automático (M-13; P-10 pendente) | Pendente |
| M14 | Mural com texto a 200 % em 320 px | `mural-texto-ampliado-320.png` | Sem rolagem lateral; "Parada programada da linha 2" com "programada" inteira (revisão R) | Um só informativo vigente nesta captura (sem botões do carrossel) | Pendente |
| M15 | Modal com texto a 200 % em 320 px | `modal-aniversario-texto-ampliado-320.png` | Abre no topo: título visível e focado, primeira pessoa à vista, `scrollTop` 0; rola por dentro; Tab leva a "Fechar" (`modal-aniversario-texto-ampliado-320-fechar.png`) | "Aniversariantes" no título quebra no meio (palavra mais larga que a modal a 320 px) | Pendente |
| M16 | Informativos: cadastro | `informativos-cadastro-desktop.png` | Título, texto, início, término, ordem e descrição da imagem; nasce como rascunho | — | Pendente |
| M17 | Informativos: detalhe publicado | `informativos-detalhe-publicado-desktop.png` | Conteúdo, imagem com prévia, "Retirar do mural"; situação Vigente | — | Pendente |
| M18 | Informativos: lista | `informativos-lista-desktop.png` | Agendado, Rascunho e dois Vigentes, com período e ordem | — | Pendente |
| M19 | API do mural no Swagger | `swagger-mural-aniversariantes.png` | Só `nome`, `dia`, `mes`, `hoje` e `imagem`; sem ano, idade, e-mail, telefone ou id | `curl` e URL ocultados | Pendente |

**Texto ampliado (200 %, pelo tamanho de fonte do navegador e pela raiz), medido pelo MCP:**
- 390 px: mural, imagem do perfil, modal, lista, detalhe e cadastro de informativo sem rolagem lateral nos dois métodos.
- 320 px: depois da revisão R, nenhuma tela rola de lado (antes dela, detalhe e cadastro de informativo e as telas de
  usuários rolavam).

## Revisão R: correções finais da entrega (2026-12-03, revisão do assistente)

**Revisão do assistente** (agente de frontend, `code-reviewer` e Playwright MCP), **sem aprovação humana do Fábio** e
sem aprovar nenhuma decisão pendente. Causas e correções: `docs/design/02-DIRECAO-VISUAL.md`, 17.4. Ambiente
efêmero novo, com contas e dados fictícios; Edge pelo Playwright MCP. Capturas a 320 px com a fonte do navegador em
32 px, página inteira (cortadas em 4000 px), em `docs/imagens/texto-ampliado/`.

| # | Cenário | Arquivo | Resultado observado | Limitações | Aprovação humana |
|---|---|---|---|---|---|
| R1 | Lista de usuários, 320 px, texto a 200 % | `texto-ampliado/usuarios-lista-320-texto-200.png` | Contas em blocos, etiqueta "Troca de senha pendente" quebra entre palavras; sem rolagem lateral | Contas do ambiente de teste aparecem na lista (fictícias) | Pendente |
| R2 | Cadastro de usuário | `texto-ampliado/usuarios-cadastro-320-texto-200.png` | Campos na largura, data "dd/mm/aaaa" inteira, "Cadastrar usuário" em duas linhas sem partir palavra | `select` fechado recorta "Escolha o perfil" (controle nativo) | Pendente |
| R3 | Detalhe de usuário | `texto-ampliado/usuarios-detalhe-320-texto-200.png` | Cada dado abaixo do rótulo; data "03/12/1988" inteira no campo | Título "carlos.mendes" quebra no meio (nome de usuário mais largo que a linha); captura cortada em 4000 px | Pendente |
| R4 | Cadastro de informativo | `texto-ampliado/informativos-cadastro-320-texto-200.png` | Datas inteiras; "Salvar rascunho" sem palavra partida | — | Pendente |
| R5 | Detalhe de informativo | `texto-ampliado/informativos-detalhe-320-texto-200.png` | Datas "03/12/2026" inteiras; "Salvar alterações" e "Escolher arquivo" inteiros | Captura cortada em 4000 px | Pendente |
| R6 | Mural ampliado | `mural/mural-texto-ampliado-320.png` | Ver M14 | Ver M14 | Pendente |
| R7 | Modal ampliada ao abrir e depois do Tab | `mural/modal-aniversario-texto-ampliado-320.png`, `mural/modal-aniversario-texto-ampliado-320-fechar.png` | Ver M15; depois do Tab, "Fechar" focado no fim da lista; Esc devolve o foco ao título "Mural" | Ver M15 | Pendente |
| R8 | Modais refeitas | `mural/modal-aniversario-uma-pessoa-desktop.png`, `-varias-pessoas-desktop.png`, `-varias-pessoas-celular.png` | Ver M9 a M11 | — | Pendente |

**Medições pelo MCP (rolagem lateral e elementos fora da tela),** em mural, lista, cadastro e detalhe de usuários e de
informativos e na imagem do perfil:
- 320 e 390 px, pelos dois métodos, e 1440 px com texto normal: nenhuma rolagem lateral, nenhum elemento fora da tela;
- palavras partidas a 390 px: nenhuma;
- palavras partidas a 320 px: só as mais largas que a linha disponível ("Aniversariantes" no cartão e na modal,
  "carlos.mendes", "Informativos" por fração de pixel e o texto de espera "Cadastrando…", visível só durante o envio).
  Reduzir a fonte resolveria e não é permitido; ficam como limitação;
- desktop com texto normal: o cadastro de informativo ficou igual (os tetos em px valem o mesmo que os rem a 16 px).

**Teste Vitest intermitente ("Supervisor vê Administração no cabeçalho e a lista das contas que gerencia"):**
- **Falha capturada:** o título "Usuários" estava na tela, mas o foco estava no `body`. Numa outra rodada, com o
  computador sobrecarregado pelo agente, o título não apareceu em 1 s, e outros 4 testes também estouraram o tempo.
  São dois modos: o segundo é carga da máquina, não defeito.
- **Causa:** o título recebia o foco num `useEffect` (efeito passivo, agendado pelo React com `setImmediate`). O
  `findByRole` da Testing Library termina com um `setTimeout(0)`:
  - com a máquina livre, o efeito roda antes desse temporizador;
  - com carga, o laço de eventos chega à fase dos temporizadores com mais de 1 ms passado, o temporizador vence, e o
    teste confere o foco antes de ele existir.
- **Correção:** foco em `useLayoutEffect`, que roda na mesma atualização em que o título entra na página. Feita no
  `Titulo` das telas de administração e nas páginas com o mesmo padrão (mural, funções da Laminação, imagem do perfil,
  troca de senha e verificação da sessão). Sem `sleep`, sem repetição e sem aumentar prazos.
- **Regressão determinística:** um teste novo usa um `MutationObserver` para conferir que o título já tem foco no
  instante em que aparece:
  - falha sempre com o `useEffect` antigo (conferido revertendo a correção);
  - passa com a correção.
- **Depois da correção:**
  - foram 47 execuções completas e 1 falhou. Ela ocorreu na primeira série, cuja saída não foi guardada, por isso o
    teste que falhou **não foi identificado**;
  - as 35 execuções seguintes, com a saída guardada, passaram todas, e mais uma no fim (80/80);
  - isso fica registrado aqui e não é dado como resolvido com certeza.

## Verificação automatizada (2026-12-03)

| Verificação | Resultado |
|---|---|
| Backend `mvnw verify` (Testcontainers, PostgreSQL 18.7) | 251 testes, 0 falhas (28 novos: processamento de imagem 8, imagem da conta 6 + 2 por HTTP real, aniversariantes 7, informativos 5; OpenAPI e Flyway atualizados) |
| Frontend `npm test` (Vitest) | 80 testes (79 + a regressão do foco), aprovados; intermitência analisada na revisão R |
| `npm run typecheck`, `npm run lint`, `npm run build` | Sem erros |
| Navegador (`integracao-efemera.ps1`, desktop 1440 e celular 390) | Depois da revisão R: 52 aprovados, 26 ignorados (todos por seleção de projeto), 0 falhas, em ambiente limpo; antes: 49 e 23 |

Teste intermitente: causa encontrada e corrigida na revisão R (acima). Antes, falhava em 2 de 8 execuções completas.

## O que é verificação e o que é aprovação

- **Verificado automaticamente:** os resultados das tabelas acima e os testes listados.
- **Depende do Fábio:** aprovação visual das telas; frequência da modal (M-11, proposta); imagem padrão (M-03,
  proposta); rótulo "Mural" (proposta); P-08 (participação no mural e base legal, bloqueia a produção), P-10 (avanço
  automático e link), P-12 (retenção da foto de conta inativada) e as demais pendências dos documentos 04 e 05.
