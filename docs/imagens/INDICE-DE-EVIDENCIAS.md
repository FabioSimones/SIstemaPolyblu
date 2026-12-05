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
| M2 | Escolha de avatar | `imagem-do-perfil-escolha-de-avatar-desktop.png` | Oito avatares em rádios; "Forro em réguas" selecionado, com a imagem padrão (inicial) ainda como atual **Arquivo refeito em 2026-12-05** (seção "Ajustes TJU4 a TJU7 e TJN1"); esta descrição vale para a captura anterior. | — | Pendente |
| M3 | Avatar salvo | `imagem-do-perfil-avatar-escolhido-desktop.png` | Notificação "Avatar escolhido."; o controle de conta já mostra o avatar | Uma opção aparece com borda de hover (posição do mouse) | Pendente |
| M4 | Foto enviada | `imagem-do-perfil-foto-enviada-desktop.png` | Foto recortada em círculo, "Foto enviada por você.", botão "Remover imagem"; a resposta da foto é `image/jpeg` **Arquivo refeito em 2026-12-05** (seção "Ajustes TJU4 a TJU7 e TJN1"); esta descrição vale para a captura anterior. | — | Pendente |
| M5 | Arquivo que não é imagem | `imagem-do-perfil-arquivo-recusado-desktop.png` | "Escolha uma imagem em JPEG ou PNG." junto ao campo, sem envio | A notificação do envio anterior ainda aparece no canto | Pendente |
| M6 | Imagem do perfil no celular | `imagem-do-perfil-celular.png` | Grade em duas colunas, sem rolagem lateral | **Defeito encontrado nesta validação e corrigido** (a grade passava da tela); captura feita depois da correção | Pendente |
| M7 | Mural no desktop | `mural-desktop.png` | Carrossel "1 de 2" com o informativo de ordem 1 e imagem; aniversariantes de dezembro com três "Hoje" **Arquivo refeito em 2026-12-05** (seção "Ajustes TJU4 a TJU7 e TJN1"); esta descrição vale para a captura anterior. | — | Pendente |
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

## Aprovação assistida (2026-12-04 e 2026-12-05, rodada concluída; ambiente e dados fictícios preservados)

Demonstração lenta pedida pelo Fábio para revisar as decisões pendentes. Ambiente descartável: o de
`frontend/e2e/integracao-efemera.ps1` mantido de pé por um lançador temporário fora do projeto, com um apoio local que
entrega ao navegador a sessão das contas fictícias (a senha aleatória nunca é exibida nem gravada). Playwright MCP com
Edge visível. Dados fictícios. Pasta: `docs/imagens/aprovacao-assistida/`.

**Só registra aprovação quando o Fábio a der explicitamente, citando o cenário e o alcance.**

- **Cenário 1 — aprovado pelo Fábio em 2026-12-04:** nome completo, apelido e login são campos independentes e seus
  valores podem coincidir, sem aviso nem bloqueio (comportamento atual mantido). Ajuste pedido à parte, **não
  implementado durante a demonstração**: tarefa TJU4 em `docs/PROXIMOS-PASSOS.md` (retirar da dica do login só a frase
  "diferente do nome completo", mantendo os caracteres aceitos; escopo esclarecido na aprovação do Cenário 2).
- **Cenário 2 — aprovado pelo Fábio em 2026-12-04:** nome completo e nascimento podem ser corrigidos, mas não apagados
  depois de preenchidos. **Alcance da demonstração:** a interface recusou os campos vazios, sem enviar requisição
  (conferido no registro de rede do navegador). A recusa pelo servidor não foi demonstrada nesta rodada, e nenhuma
  verificação direta da API foi feita.
- **Cenário 3 — aprovado pelo Fábio em 2026-12-05, na configuração atual:** gestores editam dados pessoais conforme a
  hierarquia; ninguém usa a administração para editar a própria conta; Operador e Ajudante não administram contas; a
  própria imagem pode ser alterada pelo usuário. **Fora do alcance da aprovação:** uma tela "Minha conta" e a edição
  dos próprios dados pessoais não foram autorizadas (P-04 continua aberta nessa parte). **Alcance da demonstração:** as
  recusas do Supervisor (3e, 403; 3f, 404) foram observadas no servidor; a recusa do Operador (3i) foi demonstrada só
  pela interface, sem nova verificação direta da API nesta rodada. Ajuste pedido à parte, **não implementado durante a
  demonstração**: tarefa TJU5 em `docs/PROXIMOS-PASSOS.md` (retirar "Tentar de novo" das recusas de permissão).
- **Cenário 4 — aprovado pelo Fábio em 2026-12-05:** o e-mail continua opcional e pode ser compartilhado entre contas,
  sem aviso nem bloqueio; o nome de usuário continua único (P-03 respondida). **Alcance da aprovação:** só o e-mail de
  contato; nenhum fluxo novo de autenticação ou de recuperação de senha foi definido. **Alcance da demonstração:** os
  dois cadastros retornaram 201 no registro de rede do navegador; não houve consulta direta à API nem ao banco.
- **Cenário 5 — aprovado pelo Fábio em 2026-12-05, em parte:** imagem padrão com a inicial do login no cabeçalho e na
  conta; escolha de avatar; envio de foto substituindo a imagem atual; confirmação de remoção e volta à imagem padrão.
  A inicial pelo nome completo no mural, pendente aqui, foi demonstrada e **aprovada no Cenário 7**. Ajustes pedidos à parte, **não implementados durante a demonstração**: TJU6 (avatar ainda marcado depois da
  foto) e TJU7 (mensagem da remoção) em `docs/PROXIMOS-PASSOS.md`; a borda escura do cartão não selecionado (5c) fica
  para conferir se é só hover ou foco antes de registrar defeito. Demonstração: imagem padrão (M-03), escolha de
  avatar, envio de foto e volta à imagem padrão, pela própria conta (`operador`). **Origem da inicial:** no cabeçalho,
  no menu da conta e na página "Imagem do perfil", a primeira letra do **nome de usuário**, em maiúscula (a página diz
  "a inicial do seu nome de usuário"); no mural (aniversariantes e comunicados), a do **nome completo**. A segunda parte
  foi conferida no código (`Retrato.tsx`, `MenuDaConta.tsx`, `ImagensDasContasJdbc.java`), não na tela: o banco
  efêmero não tinha aniversariante em dezembro. Pedidos no registro de rede do navegador: `PUT /api/conta/imagem/avatar`,
  `POST /api/conta/imagem/foto` e `DELETE /api/conta/imagem`, todos 200; sem consulta direta à API nem ao banco.
- **Cenário 6 — nome aprovado; navegação com ajuste solicitado, ainda não implementado (Fábio, 2026-12-05).** O nome
  "Mural" para a página inicial está aprovado. A navegação **não** foi aprovada como está: o ajuste é a tarefa TJN1 em
  `docs/PROXIMOS-PASSOS.md` (acesso visível "Mural" no desktop, mantendo o logotipo; no celular, "Mural" no nível
  principal separado do grupo "Módulos"). Demonstração: o rótulo "Mural" (M-07) na página
  inicial e na navegação, conta `operador`. **Desktop:** título "Mural" e aba "Mural — Polyline"; o cabeçalho não tem
  item "Mural" escrito, e o caminho de volta é o logotipo "Polyline" (nome acessível "Polyline, mural").
  **Celular (390 × 844):** título "Mural" e o item "Mural" no topo do painel, sob o título "Módulos"; dentro de um
  módulo, chega-se a ele por "Voltar aos módulos".
- **Cenário 7 — aprovado pelo Fábio em 2026-12-05, nos pontos demonstrados:** aniversariantes ordenados por dia,
  desempate por nome e destaque "Hoje"; inicial do nome completo no mural (completa a M-03); modal com um único slide,
  sem contador, setas nem temporizador, com altura ajustada ao conteúdo. **Alcance:** demonstração só no desktop (1440 × 900), com a modal aberta por "Ver comunicados"; sem nova validação depois do login, no celular ou com texto ampliado. Conferido antes
  contra as decisões atuais: a frequência de uma vez por dia (M-11) foi substituída pela modal depois do login (M-15) e
  **não** foi reapresentada; modal com várias pessoas, fechar e reabrir já estavam aprovados (C01, C07, C10) e não
  foram repetidos; atualizar a página ou entrar de novo seguem M-15, já confirmada. Demonstrado: lista do mês
  (M-08), inicial pelo nome completo no mural (pendente do Cenário 5) e modal com um slide só (regra de M-17). Contas
  fictícias criadas pelo Admin, sem imagem e sem uso: André Luiz Prado (`andre.prado`, 20/12), Beatriz Nogueira Alves
  (`nogueira.b`, 05/12, aniversário hoje), Rafael Antunes Moreira (`rafael.antunes`, 02/12) e Amanda Costa Ribeiro
  (`amanda.ribeiro`, 20/12), nessa ordem de cadastro. A modal foi aberta por "Ver comunicados" (a sessão veio do apoio,
  sem o formulário de login).
- **Cenário 8 — aprovado pelo Fábio em 2026-12-05:** carrossel do mural sem avanço automático, com setas, contador e
  navegação circular (M-13); links pela opção (a), com endereços como texto selecionável e copiável, sem conversão
  automática em link e sem campo próprio de link nesta versão (P-10). A modal continua com o avanço de 5 s já aprovado.
  **Alcance:** demonstração só no desktop (1440 × 900), sem nova validação do celular ou do texto ampliado nesta rodada. O avanço de 5 s
  da modal e seus controles já estavam aprovados e não foram reapresentados. Demonstrado: carrossel **do mural** sem
  avanço automático (M-13, proposta) e o comportamento atual de um endereço no texto do informativo (P-10, link em
  aberto). Informativos fictícios criados e publicados pelo Admin (01/12 a 31/12/2026): "Parada programada da linha 2"
  (ordem 1, com o endereço fictício `https://intranet.exemplo.test/paradas` no texto), "Inventário de bobinas" (2) e
  "Treinamento de segurança" (3). Nenhum link nem avanço automático foi simulado ou implementado.
- **Cenário 9 — demonstrado em 2026-12-05; decisão pendente (P-08).** O Fábio manteve a P-08 pendente, sem aprovar
  nenhuma alternativa de participação, divulgação, aviso ou base legal; **a P-08 continua bloqueando a produção**. Mostra só os dados expostos; **a
  demonstração não define base legal nem política de participação**, e nenhum aviso novo foi criado ou aprovado. Dados
  fictícios: o Admin deu à conta `operador` nome completo "Otávio Ramos Lima", nascimento 12/12/1991, e-mail
  `otavio.lima@exemplo.test` e telefone (11) 90000-0912; o próprio `operador` enviou a ilustração de forro de PVC como
  foto. Resposta de `GET /api/mural/aniversariantes` no registro de rede do navegador (sessão de `ajudante`): só `nome`,
  `dia`, `mes`, `hoje` e `imagem` (`padrao` ou `foto` com `/api/fotos/<uuid>`); sem ano, idade, e-mail, telefone, login,
  apelido ou id. Sem consulta direta à API nem ao banco.
- **Cenário 10 — demonstrado em 2026-12-05; decisão pendente (P-12).** Foto de conta inativada, com a conta fictícia
  `operador` (Otávio Ramos Lima, foto enviada no Cenário 9) observada pela conta `ajudante`; inativação e reativação
  pelo Admin. Nenhuma política de retenção ou exclusão foi implementada. **Observado:** tela; pedidos `fetch` feitos no
  navegador (com `cache: 'no-store'` para ir ao servidor); **consulta só de leitura no banco descartável da
  demonstração** (`ativo`, se há foto e `octet_length` dela, sem ler a imagem). **Só do código:** a consulta da foto
  exige conta ativa (`ImagensDasContasJdbc.foto`); só "Remover imagem" apaga a linha (`remover`); nenhum outro código
  toca `usuario_imagens`; cache privado de 10 min (`ContaController`, `max-age=600`). Três coisas diferentes:
  **sair do mural** (observado, 10c); **perder acesso pela aplicação** (observado, 404 para Ajudante e Admin);
  **apagar o arquivo** (não acontece na inativação: observado no banco, 11 507 bytes guardados). Quem ainda tem a foto
  depois da inativação: o banco e, por consequência, quem o administra e os backups (do código e da infraestrutura,
  não demonstrado); o cache de navegadores que já a exibiram, até 10 min no uso normal (observado com `force-cache`
  neste navegador). Nenhum perfil da aplicação a obtém do servidor.
  **Registro do Fábio (2026-12-05), fatos separados, sem aprovar retenção por prazo indefinido, exclusão, anonimização
  nem política de backups (P-12 continua pendente):**
  - a conta inativada desapareceu do mural;
  - os pedidos da foto retornaram 404 nos perfis efetivamente testados (Admin e Ajudante);
  - a foto permaneceu no banco descartável da demonstração;
  - a reativação restaurou a apresentação (mesma foto e mesma chave);
  - a cópia local do navegador ainda pôde ser acessada;
  - backups e o comportamento em outro computador **não** foram verificados.

| # | Cenário | Arquivo | Resultado observado | Método | Decisão do Fábio |
|---|---|---|---|---|---|
| 1a | Cenário 1: nome completo, apelido e login com o mesmo valor ("marina") | `01a-cadastro-valores-coincidentes-preenchido-desktop.png` | Formulário preenchido, sem aviso | Página inteira (`fullPage`) com a página rolada: o cabeçalho aparece no meio por **artefato da captura** (seção 18 da direção visual); a tela real não era assim | **Aprovado** (2026-12-04) |
| 1b | Cenário 1: cadastro aceito | `01b-cadastro-valores-coincidentes-ficha-desktop.png` | Ficha com nome completo, apelido e título "marina"; Operador; troca de senha pendente | Janela visível, 1440 × 900 | **Aprovado** (2026-12-04) |
| 2a | Cenário 2: nome completo "marina" → "Marina Teixeira Lopes" e nascimento 15/03/1991 → 16/03/1991, antes de salvar | `02a-dados-pessoais-corrigidos-antes-de-salvar-desktop.png` | Campos corrigidos | Janela visível, 1440 × 900, sessão de Admin | **Aprovado** (2026-12-04) |
| 2b | Cenário 2: correção salva | `02b-dados-pessoais-salvos-desktop.png` | Notificação "Dados pessoais de marina salvos."; ficha com os valores novos; apelido e login inalterados | idem | **Aprovado** (2026-12-04) |
| 2c | Cenário 2: tentativa de apagar nome completo e nascimento | `02c-tentativa-de-apagar-nome-e-nascimento-desktop.png` | Recusada na tela: "Informe o nome completo." e "Informe a data de nascimento." junto aos campos, foco no primeiro; nenhum pedido enviado ao servidor | idem | **Aprovado** (2026-12-04) |
| 2d | Cenário 2: ficha recarregada | `02d-ficha-recarregada-sem-alteracao-desktop.png` | Continua "Marina Teixeira Lopes" e 16/03/1991 | idem | **Aprovado** (2026-12-04) |
| 3a | Cenário 3: lista de usuários do Supervisor | `03a-supervisor-lista-so-contas-abaixo-desktop.png` | Só Operadores e Ajudante; a própria conta, Admin e Gerente não aparecem | Janela visível, 1440 × 900, sessão de Supervisor | **Aprovado** (2026-12-05) |
| 3b | Cenário 3: ficha de marina (Operador) aberta pelo Supervisor | `03b-supervisor-ficha-operador-dados-pessoais-editaveis-desktop.png` | Formulário "Dados pessoais" liberado, com "Salvar dados pessoais" | idem | **Aprovado** (2026-12-05) |
| 3c | Cenário 3: telefone fictício (11) 90000-0306 salvo pelo Supervisor | `03c-supervisor-telefone-salvo-desktop.png` | Ficha com o telefone novo (a notificação já tinha sumido na captura) | idem | **Aprovado** (2026-12-05) |
| 3d | Cenário 3: histórico da ficha | `03d-supervisor-historico-telefone-desktop.png` | "Dados pessoais alterados: telefone, por supervisor", sem o valor | idem | **Aprovado** (2026-12-05) |
| 3e | Cenário 3: Supervisor abre a própria conta pelo endereço (`/administracao/usuarios/3`) | `03e-supervisor-propria-conta-recusada-desktop.png` | Servidor responde 403; tela: "Sua própria conta não é alterada por esta tela. Peça a outro gestor." (a tela também oferece "Tentar de novo", que não resolve uma recusa de permissão: observação, sem decisão) | idem | **Aprovado** (2026-12-05) |
| 3f | Cenário 3: Supervisor abre a conta do Gerente pelo endereço (`/administracao/usuarios/2`) | `03f-supervisor-conta-do-gerente-recusada-desktop.png` | Servidor responde 404; tela: "Usuário não encontrado entre as contas que você gerencia." (não confirma que a conta existe) | idem | **Aprovado** (2026-12-05) |
| 3g | Cenário 3: Mural do Operador | `03g-operador-sem-administracao-desktop.png` | Cabeçalho sem o módulo Administração | Janela visível, 1440 × 900, sessão de Operador | **Aprovado** (2026-12-05) |
| 3h | Cenário 3: menu da conta do Operador | `03h-operador-menu-da-conta-desktop.png` | Só "Imagem do perfil" e "Sair"; nenhuma tela para consultar ou corrigir os próprios dados pessoais | idem | **Aprovado** (2026-12-05) |
| 3i | Cenário 3: Operador abre a ficha de marina pelo endereço | `03i-operador-administracao-acesso-negado-desktop.png` | Interface recusa sem chamar a API: "Acesso negado. A administração de usuários é só para Admin, Gerente e Supervisor."; a recusa do servidor (política `gerenciarUsuarios`) não foi exercitada nesta rodada | idem | **Aprovado** (2026-12-05) |
| 4a | Cenário 4: primeira conta, `joana.lima` (Operador), e-mail fictício `setor.laminacao@exemplo.test` | `04a-primeira-conta-email-compartilhado-preenchida-desktop.png` | Formulário preenchido | Janela visível, 1440 × 900, sessão de Admin, **banco efêmero novo** (o da rodada anterior foi removido ao encerrar) | **Aprovado** (2026-12-05) |
| 4b | Cenário 4: primeira conta cadastrada | `04b-primeira-conta-cadastrada-ficha-desktop.png` | "Usuário joana.lima cadastrado."; ficha com o e-mail | idem | **Aprovado** (2026-12-05) |
| 4c | Cenário 4: segunda conta, `carlos.mendes` (Operador), **mesmo e-mail** | `04c-segunda-conta-mesmo-email-preenchida-desktop.png` | Formulário preenchido, sem aviso | idem | **Aprovado** (2026-12-05) |
| 4d | Cenário 4: segunda conta cadastrada | `04d-segunda-conta-mesmo-email-aceita-desktop.png` | Aceita sem aviso nem bloqueio: "Usuário carlos.mendes cadastrado."; ficha com o mesmo e-mail. Os dois `POST /api/usuarios` retornaram 201 no registro de rede do navegador (sem consulta direta à API nem ao banco) | idem | **Aprovado** (2026-12-05) |
| 4e | Cenário 4: lista de usuários | `04e-lista-duas-contas-nomes-distintos-desktop.png` | Duas contas separadas, cada uma com o próprio nome de usuário; a lista não mostra e-mail | idem | **Aprovado** (2026-12-05) |
| 5a | Cenário 5: menu da conta sem imagem escolhida | `05a-imagem-padrao-inicial-do-login-menu-desktop.png` | Imagem padrão: "O" de `operador` em círculo grafite com traço laranja, no cabeçalho e no menu | Janela visível, 1440 × 900, sessão de `operador`, banco efêmero | **Aprovado** (2026-12-05) |
| 5b | Cenário 5: página "Imagem do perfil" | `05b-pagina-imagem-do-perfil-padrao-desktop.png` | "Imagem padrão: a inicial do seu nome de usuário."; 8 avatares; campo de foto (JPEG ou PNG, até 5 MB, 128 a 8000 px, recorte quadrado ao centro) | idem | **Aprovado** (2026-12-05) |
| 5c | Cenário 5: avatar "Bobina" escolhido | `05c-avatar-bobina-escolhido-desktop.png` | "Avatar escolhido."; cabeçalho atualizado; aparece "Remover imagem". Observação, sem decisão: o cartão "Matriz de extrusão" aparece com a borda mais escura sem estar selecionado (causa não investigada; talvez hover) | idem | **Aprovado** (2026-12-05) |
| 5d | Cenário 5: foto enviada | `05d-foto-enviada-desktop.png` | "Foto enviada."; cabeçalho com a foto; campo de arquivo limpo | idem; foto: `frontend/src/assets/fotos/forro-pvc-ilustrativo.png` (ilustração de forro de PVC, sem pessoa) | **Aprovado** (2026-12-05) |
| 5e | Cenário 5: foto como imagem atual | `05e-foto-como-imagem-atual-desktop.png` | "Foto enviada por você.", recortada em círculo. Observação, sem decisão: "Bobina" continua marcado na lista de avatares depois da foto | idem | **Aprovado** (2026-12-05) |
| 5f | Cenário 5: confirmação da remoção | `05f-confirmacao-remover-imagem-desktop.png` | Diálogo "Remover a imagem do perfil?": volta à imagem padrão com a inicial do nome de usuário; a foto é apagada do sistema; foco inicial em "Cancelar" | idem | **Aprovado** (2026-12-05) |
| 5g | Cenário 5: de volta à imagem padrão | `05g-de-volta-a-imagem-padrao-desktop.png` | "Imagem removida."; "O" no cabeçalho e na página; nenhum avatar marcado; sem "Remover imagem". Observação, sem decisão: a notificação repete "A nova imagem já aparece no controle da conta e no mural." | idem | **Aprovado** (2026-12-05) |
| 6a | Cenário 6: página inicial no desktop | `06a-mural-pagina-inicial-desktop.png` | Título "Mural"; aba "Mural — Polyline"; cabeçalho só com os módulos, sem item "Mural" escrito | Janela visível, 1440 × 900, sessão de `operador`, banco efêmero | Nome **aprovado** (2026-12-05) |
| 6b | Cenário 6: Laminação no desktop | `06b-laminacao-logotipo-leva-ao-mural-desktop.png` | Nenhum "Mural" escrito na tela; o caminho de volta é o logotipo "Polyline" (nome acessível "Polyline, mural") | idem | Navegação com **ajuste solicitado** (TJN1, não implementado) |
| 6c | Cenário 6: volta pelo logotipo | `06c-de-volta-ao-mural-pelo-logotipo-desktop.png` | De volta ao "Mural" | idem | Nome **aprovado** (2026-12-05) |
| 6d | Cenário 6: página inicial no celular | `06d-mural-pagina-inicial-celular-390.png` | Título "Mural"; cabeçalho com "Abrir menu", logotipo e conta | Janela visível, 390 × 844, sessão de `operador`, banco efêmero | Nome **aprovado** (2026-12-05) |
| 6e | Cenário 6: painel no mural | `06e-painel-com-mural-no-topo-celular-390.png` | "Mural" no topo do painel, destacado como página atual. Observação, sem decisão: fica sob o título "Módulos", embora o mural não seja módulo | idem | Navegação com **ajuste solicitado** (TJN1, não implementado) |
| 6f | Cenário 6: painel na Laminação | `06f-painel-na-laminacao-celular-390.png` | O painel abre nas funções da Laminação, com "Voltar aos módulos" | idem | Navegação com **ajuste solicitado** (TJN1, não implementado) |
| 6g | Cenário 6: "Voltar aos módulos" | `06g-voltar-aos-modulos-mural-celular-390.png` | Nível principal com "Mural" no topo | idem | Navegação com **ajuste solicitado** (TJN1, não implementado) |
| 6h | Cenário 6: volta pelo painel | `06h-de-volta-ao-mural-pelo-painel-celular-390.png` | De volta ao "Mural" | idem | Nome **aprovado** (2026-12-05) |
| 7a | Cenário 7: aniversariantes de dezembro | `07a-aniversariantes-do-mes-ordem-e-inicial-do-nome-completo-desktop.png` | Ordem por dia (02, 05, 20, 20/12); no empate do dia 20, Amanda antes de André (ordem alfabética, embora André tenha sido cadastrado antes); "Hoje" em Beatriz; **inicial do nome completo**: "B" de Beatriz, não "N" do login `nogueira.b`; sem ano, idade ou contatos | Janela visível, 1440 × 900, sessão de `operador`, banco efêmero | **Aprovado** (2026-12-05) |
| 7b | Cenário 7: modal com uma pessoa | `07b-modal-com-uma-pessoa-sem-controles-desktop.png` | Um slide só, "Aniversariantes de hoje", com Beatriz e a inicial "B"; sem contador, Pausar/Retomar nem setas, só "Fechar"; 640 × 215 px, centrada (observação, sem decisão: a altura acompanha o conteúdo; a aprovada com vários slides tinha 640 × 576) | idem; aberta por "Ver comunicados" | **Aprovado** (2026-12-05) |
| 8a | Cenário 8: carrossel do mural | `08a-carrossel-do-mural-1-de-3-com-endereco-em-texto-desktop.png` | "1 de 3" com "Informativo anterior" e "Próximo informativo"; o endereço aparece como texto comum, sem sublinhado e não clicável; parado 15 s, continuou em "1 de 3" (sem avanço automático) | Janela visível, 1440 × 900, sessão de `operador`, banco efêmero | **Aprovado** (2026-12-05) |
| 8b | Cenário 8: "Próximo informativo" | `08b-carrossel-do-mural-proximo-2-de-3-desktop.png` | "2 de 3", "Inventário de bobinas"; troca imediata, sem animação | idem | **Aprovado** (2026-12-05) |
| 8c | Cenário 8: último e volta | `08c-carrossel-do-mural-3-de-3-desktop.png` | "3 de 3", "Treinamento de segurança"; o próximo clique volta a "1 de 3" | idem | **Aprovado** (2026-12-05) |
| 8d | Cenário 8: "Informativo anterior" no primeiro | `08d-carrossel-do-mural-anterior-volta-ao-3-desktop.png` | Volta a "3 de 3" | idem | **Aprovado** (2026-12-05) |
| 8e | Cenário 8: o mesmo informativo na modal | `08e-modal-informativo-com-endereco-em-texto-desktop.png` | "2 de 4" (pausada pela seta, comportamento já aprovado); endereço como texto comum; nenhum elemento de link no parágrafo (conferido no DOM) | idem; aberta por "Ver comunicados" | **Aprovado** (2026-12-05) |
| 9a | Cenário 9: ficha da gestão | `09a-ficha-da-gestao-dados-completos-desktop.png` | Restrito a Admin, Gerente e Supervisor conforme a hierarquia: nome completo, apelido, nascimento **com ano**, e-mail, telefone, perfil, situação, senha e histórico | Janela visível, 1440 × 900, sessão de Admin, banco efêmero | **Demonstrado; decisão pendente** (P-08) |
| 9b | Cenário 9: foto enviada pelo titular | `09b-foto-enviada-pelo-titular-aviso-atual-desktop.png` | Único aviso hoje: "A imagem aparece no controle da sua conta e no mural." na página "Imagem do perfil"; não há aviso sobre o aniversário | idem, sessão de `operador` | **Demonstrado; decisão pendente** (P-08) |
| 9c | Cenário 9: mural visto pelo Ajudante | `09c-mural-visto-pelo-ajudante-nome-dia-mes-foto-desktop.png` | Para todos os usuários ativos: nome completo, dia/mês e imagem (Otávio com a foto); contas que nunca entraram (troca de senha pendente) também aparecem; ninguém escolhe participar ou não | idem, sessão de `ajudante` | **Demonstrado; decisão pendente** (P-08) |
| 10a | Cenário 10: antes da inativação | `10a-antes-da-inativacao-mural-com-foto-desktop.png` | Mural do `ajudante` com Otávio e a foto; servidor 200 (`image/jpeg`, 11 507 bytes, `max-age=600, private`); banco: `ativo = t`, foto com 11 507 bytes | Janela visível, 1440 × 900, banco efêmero | **Demonstrado; decisão pendente** (P-12) |
| 10b | Cenário 10: conta inativada | `10b-conta-inativada-ficha-sem-imagem-desktop.png` | A ficha da gestão não mostra a imagem; a confirmação fala de entrada, sessões, conta e histórico, **sem mencionar imagem nem mural** (observação, sem decisão); servidor responde 404 à foto **também para o Admin**; banco: `ativo = f`, foto **continua guardada** (11 507 bytes) | idem, sessão de Admin | **Demonstrado; decisão pendente** (P-12) |
| 10c | Cenário 10: mural depois da inativação | `10c-apos-inativacao-fora-do-mural-desktop.png` | Otávio **saiu do mural**; servidor 404 à foto; o cache deste navegador ainda entregou a cópia baixada antes (200, 11 507 bytes, pedido com `force-cache`) | idem, sessão de `ajudante` | **Demonstrado; decisão pendente** (P-12) |
| 10d | Cenário 10: depois da reativação | `10d-apos-reativacao-volta-com-a-mesma-foto-desktop.png` | Otávio volta ao mural **com a mesma foto e a mesma chave**; servidor 200; banco: `ativo = t`, os mesmos 11 507 bytes | idem | **Demonstrado; decisão pendente** (P-12) |

### Estrutura de rolagem (pausa da demonstração, 2026-12-04)

Capturas **da janela visível** (sem `fullPage`), Edge pelo Playwright MCP, formulário "Cadastrar usuário" vazio.
Causa, correção e verificações: `docs/design/02-DIRECAO-VISUAL.md`, seção 18. Revisão do assistente, **sem aprovação
humana**: o Fábio vai conferir o layout no navegador.

| # | Momento | Arquivo | O que mostra |
|---|---|---|---|
| R1 | Antes, início | `rolagem-01-antes-inicio-desktop.png` | 1440 × 900; barra de rolagem do documento começando ao lado do cabeçalho |
| R2 | Antes, rolado 500 px | `rolagem-02-antes-rolado-desktop.png` | Na janela real o cabeçalho ficava no topo (o "meio" da 01a era da captura) |
| R3 | Antes, foco | `rolagem-03-antes-foco-encoberto-desktop.png` | **Defeito:** Shift+Tab até "Data de nascimento" com a página no fim: campo e rótulo embaixo do cabeçalho |
| R4 | Depois, início | `rolagem-04-depois-inicio-desktop.png` | Barra de rolagem só ao lado do conteúdo, abaixo do cabeçalho |
| R5 | Depois, rolado 500 px | `rolagem-05-depois-rolado-desktop.png` | Só o conteúdo rolou; cabeçalho e menu lateral parados; documento em 0 |
| R6 | Depois, foco | `rolagem-06-depois-foco-visivel-desktop.png` | Mesmo Shift+Tab: "Data de nascimento" com o rótulo visível (rótulo a 460 px, abaixo do cabeçalho) |
| R7 | Depois, janela baixa | `rolagem-07-depois-janela-baixa-fim-desktop.png` | 1440 × 560 rolado até o fim: botão "Cadastrar usuário" inteiro, menu ancorado |
| R8 | Depois, celular | `rolagem-08-depois-inicio-celular-390.png` | 390 × 844, início |
| R9 | Depois, celular rolado | `rolagem-09-depois-rolado-celular-390.png` | Cabeçalho no topo, conteúdo rolado 600 px abaixo dele |
| R10 | Depois, texto a 200 % | `rolagem-10-depois-rolado-celular-320-texto-200.png` | 320 × 560, fonte do navegador em 32 px: cabeçalho no topo, conteúdo rolando abaixo (o nome do módulo com reticências é anterior) |

### Comunicados depois do login (pausa da demonstração, 2026-12-04)

Definição do Fábio: modal central com carrossel depois de cada login; **substitui** a janela de aniversário uma vez
por dia (M-11) e **inclui o Supervisor** na publicação de informativos. Banco preservado da demonstração (contêiner
`polyline-demo-banco`, V9 aplicada sobre os dados existentes), API real, Edge pelo Playwright MCP com janela visível.
Dados fictícios criados pelo Admin nesta etapa: Helena Duarte Campos, Carlos Eduardo Mendes e Juliana Prado Siqueira
(aniversário hoje, contas sem uso), Lúcia Ferraz Ramos (`lucia.ramos`, Operador, usada no login) e os informativos
"Parada programada da linha 2" e "Inventário de bobinas". Senhas aleatórias, só na memória do processo do navegador.
Pasta: `docs/imagens/mural/`. Revisão do assistente, **sem aprovação humana**.

| Arquivo | O que mostra | Método e medida |
|---|---|---|
| `comunicados-aniversario-desktop.png` | Login de `lucia.ramos` com senha temporária: nenhuma janela na troca de senha; depois da troca, a modal abre com o foco no título, slide "1 de 3" com os três aniversariantes | 1440 × 900, janela visível; modal 640 × 576, centrada |
| `comunicados-informativo-desktop.png` | Avanço automático para "2 de 3" (informativo); o foco continua no título | Intervalo inteiro medido depois de "Retomar": 5,47 s (5 s + espera do teste) |
| `comunicados-pausado-desktop.png` | "Pausar" clicado: "Retomar"; 6 s depois continua em "2 de 3" | 1440 × 900 |
| `comunicados-janela-baixa-desktop.png` | Janela baixa, depois de "Próximo comunicado" (pausa) | 1440 × 560; modal de 8 a 552 px, sem transbordar |
| `comunicados-celular-390.png` | Reaberta por "Ver comunicados" | 390 × 844; modal 374 px (8 px de cada lado), nada fora da tela |
| `comunicados-texto-ampliado-320.png` | Texto a 200 %: título inteiro, Fechar abaixo, Retomar e setas à vista; comunicado rola por dentro | 320 × 560, raiz a 200 %; modal 304 × 544, corpo com 245 px; sem rolagem lateral |
| `comunicados-texto-ampliado-320-informativo.png` | Mesmo, no slide do informativo | idem |

Verificado também no mesmo ambiente: Esc fecha e devolve o foco ao título "Mural"; atualizar a página e ir à Laminação
e voltar não reabrem a modal; com a modal fechada, o `<main>` volta a rolar (`overflow-y: auto`).

**Defeito achado e corrigido nesta verificação:** a 320 px com texto a 200 % a modal tinha só 250 px (o máximo padrão do
navegador para `<dialog>`, `100% − 6px − 2em`, encolhe com a fonte) e "Retomar" quebrava no meio. Correção em
`Comunicados.module.css`: `max-width` próprio e recuos com teto em px.

### Demonstração lenta dos comunicados (2026-12-04)

Pedida pelo Fábio depois da implementação. Login de `lucia.ramos` (Operador fictício) no ambiente da demonstração, senha
preenchida pela memória do navegador, sem exibição; capturas sempre depois do login. Edge visível pelo Playwright MCP.
Nenhum código alterado nem suíte executada nesta etapa. Pasta: `docs/imagens/aprovacao-assistida/`.

| # | Arquivo | Resultado observado |
|---|---|---|
| C01 | `C01-comunicados-abertos-apos-login-desktop.png` | 1440 × 900: modal aberta sozinha depois do login, 640 × 576 centrada, foco no título, "1 de 3" com os três aniversariantes (iniciais; contas sem imagem) |
| C02 | `C02-avanco-automatico-informativo-desktop.png` | Sem interação, "2 de 3" ("Parada programada da linha 2") cerca de 4,5 s depois de o teste perceber a modal (o temporizador começa um pouco antes); foco continuou no título |
| C03 | `C03-pausado-pelo-botao-desktop.png` | "Pausar" → "Retomar"; 8 s depois, ainda "2 de 3" |
| C04 | `C04-retomado-avancou-desktop.png` | "Retomar" e mouse fora: "3 de 3" ("Inventário de bobinas") em 5,47 s (5 s + espera do teste) |
| C05 | `C05-seta-proximo-volta-ao-primeiro-desktop.png` | "Próximo" no último: "1 de 3", sem fechar; pausado ("Retomar"); 6 s depois, ainda "1 de 3" |
| C06 | `C06-seta-anterior-desktop.png` | "Anterior" duas vezes: "3 de 3" e "2 de 3", pausado |
| C07 | `C07-fechada-foco-no-titulo-desktop.png` | "Fechar comunicados": modal e fundo somem; foco no título "Mural" |
| C08 | `C08-celular-390-antes-de-rolar.png` | 390 × 700, mural com 113 px além da tela (a 1440 × 900 e 1440 × 480 o mural cabia inteiro, sem rolagem a mostrar) |
| C09 | `C09-celular-390-conteudo-rolado-cabecalho-parado.png` | Roda do mouse: conteúdo rolado 113 px; documento em 0; cabeçalho no topo |
| C10 | `C10-reaberta-por-ver-comunicados-desktop.png` | "Ver comunicados": reaberta em "1 de 3", com avanço ligado e foco no título; deixada aberta para a avaliação |

**Decisão do Fábio (2026-12-04, explícita): aprovados como demonstrados** só estes cinco pontos:

| Ponto | Decisão |
|---|---|
| Posição e tamanho da modal | **Aprovado** |
| Apresentação de nomes, imagens e informativos | **Aprovado** |
| Avanço automático de 5 s | **Aprovado** |
| Controles de pausa, navegação e fechamento | **Aprovado** |
| Aniversários antes dos informativos | **Aprovado** (era Proposta em M-16) |

A aprovação **não** se estende a outras decisões: os detalhes de M-18 que não foram avaliados (foco, entrada suave, espera
de outra janela), o rótulo "Mural", o texto ampliado e as demais pendências continuam com o status que tinham.
Cenário 1 (valores coincidentes) continuava **Pendente** neste momento; foi **aprovado depois**, em 2026-12-04 (seção "Aprovação assistida", acima).

## Ajustes TJU4 a TJU7 e TJN1 (2026-12-05; revisão técnica do assistente, sem nova aprovação humana)

Implementação dos ajustes pedidos na aprovação assistida. **Nada aqui é aprovação do Fábio:** as capturas mostram o
resultado técnico. Ambiente de validação próprio (banco descartável `polyline-validacao-postgres` em 55472, API 8083,
interface 5176 pelo `vite preview` do build em modo de desenvolvimento, apoio de sessão 5198), separado do ambiente da
demonstração (55470/8081/5174/5199), que continua preservado. Contas fictícias: as de desenvolvimento e cinco
aniversariantes inventados (Helena, Carlos, Juliana, Marcos, Débora). A "foto" é um gradiente gerado por código. Data da
empresa: 05/12/2026. Edge pelo Playwright MCP, zoom de 100 %.

| # | Ajuste | Arquivo | Resultado observado | Limitações |
|---|---|---|---|---|
| A1 | TJN1: Mural no desktop | `mural/mural-desktop.png` | Link "Mural" destacado (`aria-current="page"`) antes dos módulos, dentro da `nav` "Navegação"; o logotipo continua levando a `/` | Mural pela sessão do apoio: a modal de comunicados não abre sozinha (só depois do login pelo formulário) |
| A2 | TJN1: cabeçalho a 1024 px | `navegacao/cabecalho-laminacao-1024.png` | Em `/laminacao`, Mural sem destaque e Laminação destacada; selo "Desenvolvimento" oculto entre 64 e 80 rem | Medido sem transbordo em 1440, 1366, 1290, 1282, 1280, 1100 e 1024 px, com o selo presente; folga mínima de 67 px entre navegação e conta, em 1282 px, para `supervisor` |
| A3 | TJN1: painel do celular | `menu-principal-mobile.png`, `laminacao-menu-aberto-mobile.png` | Diálogo "Navegação": Mural no nível principal, separado da seção "Módulos"; no segundo nível, só as funções da Laminação, com "Voltar aos módulos" | O Mural do painel fica no próprio diálogo, fora da `nav` "Módulos" |
| A4 | TJU6: escolha pendente | `mural/imagem-do-perfil-escolha-de-avatar-desktop.png` | Imagem padrão atual; "Rolos de laminação" marcado e o aviso "“Rolos de laminação” ainda não está em uso. Para aplicar, use “Usar este avatar”." | — |
| A5 | TJU6: em uso e pendente | `mural/imagem-do-perfil-em-uso-e-pendente-desktop.png` | Etiqueta "Em uso" no avatar aplicado; "Bobina" marcado como escolha pendente, com o aviso | — |
| A6 | TJU6: foto enviada | `mural/imagem-do-perfil-foto-enviada-desktop.png` | "Foto enviada por você."; nenhum rádio marcado e nenhum "Em uso" | — |
| A7 | TJU7: remoção | `mural/imagem-do-perfil-removida-desktop.png` | Confirmação; depois, "Imagem removida." com "Sua conta voltou à imagem padrão."; volta à inicial; nenhum rádio marcado | — |
| A8 | TJU5: recusa da própria conta | `usuarios-recusa-propria-conta-desktop.png` | Supervisor em `/administracao/usuarios/3`: 403 no registro de rede; aviso sem "Tentar de novo", com "Voltar à lista" | — |
| A9 | TJU4: dica do login | `usuarios-cadastro-desktop.png` | "Usado para entrar no sistema. Letras sem acento, números, ponto, sublinhado ou hífen. Por exemplo: maria.souza" (também a descrição acessível do campo) | Captura rolada até o grupo "Acesso" |

**Conferido sem captura nova:**
- **TJU5, conta fora da hierarquia:** Supervisor em `/administracao/usuarios/2` (gerente) recebeu 404. A tela mostrou "Usuário não encontrado entre as contas que você gerencia." e "Voltar à lista", sem "Tentar de novo".
- **TJU5, Operador:**
  - nas rotas `/administracao/usuarios` e `/administracao/informativos`, a guarda da rota mostra "Acesso negado" e "Voltar ao mural", sem pedido à API;
  - a API, consultada diretamente, respondeu 403 a `/api/usuarios` e a `/api/informativos`.
  - Observação anterior a esta entrega: o texto da guarda ("A administração de usuários é só para…") aparece também nos Informativos. Fica como observação; não foi alterado.
- **TJU5, falha recuperável:** "Tentar de novo" em 503 e em falha de rede foi verificado só pelos testes Vitest. Não foi provocada falha real do servidor no navegador.
- **Borda escura do cartão não selecionado:** é só **hover**.
  - Em repouso a borda é `#E6E6E2`; com o ponteiro, `#8A8A86` (`--cor-borda-campo`); volta ao repouso em 140 ms.
  - O foco pelo teclado é o contorno grafite de 1,6 px do próprio rádio.
  - Na demonstração, aplicar o avatar fez aparecer "Remover imagem", e o conteúdo desceu para baixo do ponteiro.
  - Não é defeito, e nada foi alterado.
- **Tablet, janela baixa e texto a 200 %, sem rolagem lateral do documento nem do painel, nos dois níveis do painel:**
  - 820 × 1180 e 1180 × 820;
  - 844 × 390 e 1440 × 500;
  - 320 e 390 px, com a fonte do navegador e com a fonte da raiz;
  - 1440 e 1024 px com a fonte do navegador a 32 px, que passam ao painel.
- ~~**Limitação, anterior a esta entrega:** com a fonte da raiz a 200 % numa janela de desktop (1440 px), o cabeçalho transborda 733 px.~~ **Corrigida em 2026-12-05** (seção "Cabeçalho de desktop com texto ampliado", abaixo).
  - As media queries seguem a fonte do navegador, então o layout continua o de desktop.
  - Simulando a ausência do Mural, ainda sobram 586 px: o Mural acrescenta 147 px.
  - Fora do alcance medido em 16.5 e 16.6 (320 e 390 px). Não corrigido.
- **Imagem do perfil a 320 px com texto a 200 %, pelos dois métodos:** sem rolagem lateral; a etiqueta "Em uso" e o aviso da escolha pendente ficam visíveis.
- **Rolagem a 1440 × 500:** só o `<main>` rola; o foco em "Enviar foto" fica abaixo do cabeçalho e dentro da janela.
- **Modal de comunicados (aberta por "Ver comunicados", em 1440 e 390 px):**
  - só uma janela fica aberta;
  - o cabeçalho e o Mural ficam cobertos e inertes;
  - o `<main>` deixa de rolar;
  - Esc fecha e devolve o foco a "Ver comunicados";
  - depois, o painel "Navegação" abre normalmente.
  - A abertura depois do login pelo formulário foi coberta pela suíte de navegador, não pelo MCP.

**Verificação automatizada desta entrega:**

| Verificação | Resultado |
|---|---|
| Backend | Não executado: o backend não mudou nesta entrega |
| `npm run typecheck`, `npm run lint`, `npm run build` | Sem erros |
| Vitest, em série (`--no-file-parallelism`) | 98 aprovados de 98 |
| Vitest, padrão paralelo (`npm test`) | **7 falhas por tempo (5 s)** em 98, nos arquivos de autenticação, navegação, informativos e usuários; ver abaixo |
| Navegador (suíte completa, ambiente isolado 55471/8082/5175) | 57 aprovados, 31 ignorados (todos por seleção de projeto), 0 falhas, sem novas tentativas |

**Falha intermitente conhecida, informada à parte:**
- No modo paralelo padrão, testes Vitest pesados passam do limite de 5 s.
- O mesmo acontece no código do commit `ee35143`, sem as mudanças locais: 4 falhas por tempo em 80, nos mesmos tipos de teste (login válido, entrada da Laminação, inativação e lista do Supervisor).
- Em série, todos passam.
- Não foi aumentado o limite nem acrescentada nova tentativa.
- A primeira execução da suíte de navegador rodou sem o selo "Desenvolvimento" (build do `vite preview` sem `NODE_ENV=development`). Corrigido o build, a suíte completa foi repetida com o selo: 57 aprovados, 31 ignorados, 0 falhas.

## Cabeçalho de desktop com texto ampliado (2026-12-05; revisão técnica do assistente, sem nova aprovação humana)

Corrige a limitação acima. Ambiente de validação próprio (55472/8083/5176/5198, build de desenvolvimento com o selo), separado do da demonstração, que continua preservado. As adaptações do selo e das reticências continuam como recomendações técnicas, sem aprovação humana.

| # | Situação | Arquivo | Resultado observado |
|---|---|---|---|
| H1 | Raiz a 200 %, 1440 × 900, Laminação → Perfis | `navegacao/cabecalho-desktop-texto-200-raiz.png` | "Abrir menu", marca, selo, "Laminação" e conta "supervisor" numa linha, sem rolagem lateral; o menu lateral continua, com 528 px |
| H2 | O mesmo, com o painel aberto | `navegacao/painel-desktop-texto-200-raiz.png` | Diálogo "Navegação" no nível da Laminação (Perfis destacado), com "Voltar aos módulos"; o nível principal tem Mural, Laminação e Administração; foco em "Fechar menu"; o `<main>` deixa de rolar |

**Medições sem captura:**
- **Larguras:** as listadas na seção 16.8 da direção visual, com texto normal, raiz a 112,5 % até 200 % e fonte do navegador a 32 px. Em todas: sem rolagem lateral, cabeçalho sem transbordo e só um entre barra e "Abrir menu" visível.
- **Volta ao texto normal com o painel aberto:** o painel fecha, a barra volta e o `<main>` volta a rolar.
- **Nome acessível da conta:** continua "Conta de supervisor".

**Verificação (saídas preservadas em `%TEMP%\polyline-validacao\saidas-cabecalho-200\`):**

| Verificação | Resultado |
|---|---|
| typecheck, lint e build | Sem erros |
| Vitest, execução padrão (paralela) | **7 falhas em 98**: 4 por tempo (5 s) e 3 por `findBy` que não achou o título a tempo, todas em telas que montam a aplicação inteira |
| Vitest, sequencial (`--no-file-parallelism`) | 98 aprovados de 98 |
| Vitest, execução padrão no commit `ee35143` | 4 falhas em 80; em duas execuções desse commit, 5 das 7 falhas atuais se repetiram |
| Navegador (suíte completa, ambiente isolado, sem novas tentativas) | 57 aprovados, 32 ignorados por seleção de projeto, **1 falha**: a falha intermitente já conhecida, ver abaixo. O teste novo do cabeçalho (desktop) passou |
| Backend | Não executado: não mudou |

**As 7 falhas da execução padrão:**
- **Reproduzidas no `ee35143`:**
  - login válido;
  - entrada da Laminação;
  - cadastro de informativo;
  - lista do Supervisor;
  - inativação.
- **Não reproduzidas nas duas execuções do `ee35143`:** "cadastro oferece só os perfis atribuíveis…" e "cadastro exige nome completo e nascimento…".
  - Esses testes não mudaram nesta entrega.
  - Executados sozinhos, sem carga, levam 2,3 s e 3,3 s (preenchem o formulário inteiro digitando).
  - Sob carga paralela passam de 5 s.
- Não foi aumentado o limite, acrescentada nova tentativa nem removido teste.

**Falha de navegador, informada à parte:**
- **Teste:** "sessão encerrada no servidor: ao sair, a interface avisa que a sessão expirou", no projeto celular.
- **Erro:** o clique em "Conta de…" esperou 30 s com "element was detached from the DOM".
- **Página no momento da falha:** "Entrar", segundo o `error-context.md`.
  - É o mecanismo já registrado em 18.5 da direção visual: a interface vai sozinha para "Entrar" logo depois de o teste apagar o cookie, antes do clique.
  - Nesse registro, a mesma falha apareceu em 2 de 8 execuções com o código do commit.
- **Relação com esta mudança:** não envolve o cabeçalho.
- Não foi repetido nem alterado; a causa continua sem investigação.

