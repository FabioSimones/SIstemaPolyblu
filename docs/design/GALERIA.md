# Galeria de telas

Capturas reais da interface no estado atual, sem montagens. Mostram só o que já existe: autenticação, área de
trabalho, navegação por módulos com as funções da Laminação ainda indisponíveis, e telas de erro. As capturas
documentam a aparência; não substituem os testes funcionais (`frontend/src/**/*.test.tsx` e `frontend/e2e/`).

**Condições da captura (2026-11-30; entrada, saída e erros sobre o commit `527d8d7`. Área de trabalho e Laminação no
desktop refeitos em 2026-12-01, com a Administração; painel do celular refeito em 2026-12-01, em dois níveis; Administração → Usuários em
2026-12-01):**
- Edge do sistema pelo Playwright MCP, zoom de 100%;
- desktop em 1440 × 900 e celular em 390 × 844 (só o tamanho da janela, sem emulação de toque);
- backend real num ambiente efêmero (banco descartável, contas fictícias e senha aleatória da execução);
- conta fictícia `supervisor` e um usuário inexistente, `usuario.demo`, para o erro de entrada;
- a imagem da tela de entrada é ilustrativa, gerada por IA (`frontend/src/assets/fotos/ORIGEM.md`).

## Entrada

| Desktop | Celular |
|---|---|
| ![Tela de entrada no desktop: imagem de forro de PVC à esquerda e formulário com usuário, senha e botão Entrar à direita](../imagens/login-desktop.png) | ![Tela de entrada no celular: faixa com a marca no topo e formulário em largura total](../imagens/login-mobile.png) |
| Tela de entrada. O botão principal é a pílula grafite com o detalhe laranja. | No celular, a imagem vira uma faixa estreita no topo e o formulário ocupa a largura toda. |

## Erro de entrada

| Desktop | Celular |
|---|---|
| ![Notificação "Não foi possível entrar" no canto superior direito, sem cobrir o formulário](../imagens/login-erro-desktop.png) | ![Notificação de erro no topo da tela do celular, acima dos campos](../imagens/login-erro-mobile.png) |
| Credenciais recusadas: a notificação aparece no canto superior direito com a mensagem genérica e o aviso de bloqueio, e o foco volta para a senha. | No celular, a notificação ocupa a largura no topo. Esta mensagem longa cobre a faixa da marca e o começo do título, mas não os campos (limitação conhecida). |

## Mural, aniversariantes e imagem do perfil (2026-12-03)

Contas e dados fictícios no ambiente efêmero: nomes completos inventados ("Helena Duarte Campos", "Carlos Eduardo
Mendes", "Juliana Prado Siqueira", "Rafael Antunes Moreira", "Marcos Vinícius Teles", "Débora Antunes Ribeiro"). A foto de
perfil é uma paisagem abstrata e a ilustração do informativo são réguas estilizadas, ambas desenhadas por código para
estas capturas (sem pessoa, marca ou material de terceiros). Os avatares são os do projeto
(`frontend/src/assets/avatares/ORIGEM.md`). Evidências completas: `docs/imagens/INDICE-DE-EVIDENCIAS.md`.

| Desktop | Celular |
|---|---|
| ![Mural no desktop: carrossel de informativos à esquerda com "Parada programada da linha 2" e, à direita, os aniversariantes de dezembro, três destacados como Hoje](../imagens/mural/mural-desktop.png) | ![Mural no celular: carrossel de informativos acima e aniversariantes abaixo](../imagens/mural/mural-celular-pagina-inteira.png) |
| Página inicial de todos os perfis. Informativos vigentes em carrossel (botões anterior/próximo e contador, sem avanço automático) e aniversariantes do mês em ordem de dia e nome, com "Hoje" em destaque; só dia e mês. | No celular, os informativos vêm primeiro e os aniversariantes abaixo, sem rolagem lateral. |
| ![Janela Aniversariantes de hoje com uma pessoa, Rafael Antunes Moreira, com foto](../imagens/mural/modal-aniversario-uma-pessoa-desktop.png) | ![Janela Aniversariantes de hoje no celular com três pessoas](../imagens/mural/modal-aniversario-varias-pessoas-celular.png) |
| Janela de hoje com uma pessoa. Abre uma vez por dia para cada usuário (**proposta**, não aprovada), com o foco no título e a lista no topo; Tab leva a "Fechar"; Esc fecha. | Com várias pessoas, reaberta pelo botão "Ver aniversariantes de hoje"; ao fechar, o foco volta ao botão. |
| ![Página Imagem do perfil com a grade de oito avatares e Forro em réguas escolhido](../imagens/mural/imagem-do-perfil-escolha-de-avatar-desktop.png) | ![Imagem do perfil no celular com o avatar Rolos de laminação e a grade em duas colunas](../imagens/mural/imagem-do-perfil-celular.png) |
| Imagem do perfil, pelo menu da conta: avatar (rádios em grade) ou foto. Mudar a imagem não altera perfil nem dados e não encerra sessões. | No celular, a grade fica em duas colunas, sem rolagem lateral. |
| ![Imagem do perfil com a foto enviada e o botão Remover imagem](../imagens/mural/imagem-do-perfil-foto-enviada-desktop.png) | ![Mural a 320 px com o texto a 200 %](../imagens/mural/mural-texto-ampliado-320.png) |
| Foto enviada: recortada ao centro e mostrada no controle de conta e no mural. | Texto a 200 % em 320 px: sem rolagem lateral e com "programada" inteira no título do informativo (recuos com teto em px). |

## Texto ampliado a 200 % em 320 px (revisão do assistente, 2026-12-03)

Edge a 320 px com a fonte do navegador em 32 px, página inteira (as mais altas foram cortadas em 4000 px). Dados
fictícios. Revisão do assistente, sem aprovação humana; medidas e limitações em `02-DIRECAO-VISUAL.md`, 17.4.

| Usuários | Informativos | Modal |
|---|---|---|
| ![Cadastro de usuário a 320 px com texto a 200 %: campos na largura, data inteira e o botão Cadastrar usuário em duas linhas sem partir palavra](../imagens/texto-ampliado/usuarios-cadastro-320-texto-200.png) | ![Cadastro de informativo a 320 px com texto a 200 %: datas inteiras e o botão Salvar rascunho](../imagens/texto-ampliado/informativos-cadastro-320-texto-200.png) | ![Modal Aniversariantes de hoje a 320 px com texto a 200 %, aberta no topo com o título e a primeira pessoa](../imagens/mural/modal-aniversario-texto-ampliado-320.png) |
| Cadastro: nada passa da tela; o `select` fechado recorta "Escolha o perfil" (controle nativo). Lista e detalhe: `usuarios-lista-320-texto-200.png`, `usuarios-detalhe-320-texto-200.png`. | Cadastro; o detalhe está em `informativos-detalhe-320-texto-200.png`. | Abre no topo, com o foco no título; "Aniversariantes" ainda quebra no meio (palavra mais larga que a modal). Depois do Tab: `modal-aniversario-texto-ampliado-320-fechar.png`. |

## Administração → Informativos (2026-12-03)

| Lista | Detalhe publicado |
|---|---|
| ![Lista de informativos com título, período, ordem e situação: Agendado, Rascunho e Vigente](../imagens/mural/informativos-lista-desktop.png) | ![Detalhe do informativo Parada programada da linha 2: conteúdo, imagem e publicação](../imagens/mural/informativos-detalhe-publicado-desktop.png) |
| Só Admin e Gerente. A situação vem do período e da publicação: Rascunho, Agendado, Vigente ou Encerrado. | Conteúdo, imagem (com prévia) e publicação, cada um com sua ação. Retirar do mural não apaga o informativo. |

## Área de trabalho (substituída pelo mural em 2026-12-03; capturas mantidas como histórico)

| Desktop | Celular |
|---|---|
| ![Área de trabalho com a barra de módulos no cabeçalho, o acesso à Laminação e o aviso dos módulos indisponíveis](../imagens/area-de-trabalho-desktop.png) | ![Área de trabalho no celular, com o botão de menu no cabeçalho](../imagens/area-de-trabalho-mobile.png) |
| Ponto de entrada depois do login. No cabeçalho, os módulos: Laminação e, para quem gerencia usuários, Administração; os demais "Em breve", sem link. O cartão leva à Laminação. | No celular, o botão de menu fica à esquerda da marca, e o controle de conta mostra só a inicial. |
| ![Controle de conta aberto com usuário, função e botão Sair](../imagens/area-de-trabalho-menu-conta-desktop.png) | ![Controle de conta aberto no celular](../imagens/area-de-trabalho-menu-conta-mobile.png) |
| Controle de conta aberto: usuário conectado, função e saída. | O painel do controle de conta no celular. |

## Laminação

| Desktop | Celular |
|---|---|
| ![Laminação no desktop: módulo destacado no cabeçalho, menu lateral com Produção e Cadastros e a página Ordens de produção](../imagens/laminacao-desktop.png) | ![Laminação no celular: cabeçalho com o nome do módulo e a página Perfis](../imagens/laminacao-mobile.png) |
| Módulo ativo destacado no cabeçalho e menu lateral com as funções da Laminação. "Ordens de produção" é a entrada prioritária. As funções ainda não existem, e a página diz isso, sem dados. | No celular, o nome do módulo atual fica no cabeçalho, ao lado da marca. |
| ![Menu lateral recolhido a uma faixa de ícones, com a etiqueta "Perfis" ao lado do ícone em foco](../imagens/laminacao-menu-recolhido-desktop.png) | ![Painel do menu no nível da Laminação: Voltar aos módulos, título Laminação e as funções de Produção e Cadastros](../imagens/laminacao-menu-aberto-mobile.png) |
| Menu recolhido: faixa de ícones, e o conteúdo ocupa o espaço liberado. O nome aparece ao lado no hover e no foco do teclado (na captura, o foco está em "Perfis"). O recolher só existe com mouse ou trackpad; num tablet usado só com toque, o menu fica sempre expandido, como na captura acima. | Painel no nível da Laminação: "Voltar aos módulos", o título do módulo e as funções. Aberto numa página da Laminação, o painel já começa aqui. O fundo fica bloqueado e escurecido; o painel fecha pelo botão, por Esc, pelo fundo e ao escolher uma página. |

## Administração → Usuários (2026-12-01; dados pessoais e Ajudante em 2026-12-02)

Contas e dados fictícios, criados no ambiente efêmero: `maria.souza` (Operador, "Maria Fictícia de Souza"),
`joao.lima` (Supervisor, "João Fictício Lima"), `joana.exemplo` e as contas de desenvolvimento (`ajudante`, `gerente`,
`operador`, `supervisor`), que não têm dados pessoais e aparecem como "Não informado". Telefones e e-mails são de
exemplo. As senhas temporárias foram geradas no processo do Playwright e não aparecem nas capturas.

| Desktop | Celular |
|---|---|
| ![Lista de usuários com usuário, nome completo, perfil e situação; contas sem dados pessoais com "Não informado"](../imagens/usuarios-lista-desktop.png) | ![Lista de usuários no celular, uma conta por bloco, com "Nome completo: Não informado" nas contas sem dados](../imagens/usuarios-lista-mobile.png) |
| Lista das contas que o perfil do gestor gerencia, inclusive as inativas; a própria conta não aparece. Só o nome completo dos dados pessoais: nascimento e contatos ficam no detalhe. Na captura, o Admin vê todas as outras, inclusive o Ajudante de operador. | No celular, cada linha vira um bloco, sem rolagem lateral; o "Não informado" diz o que falta. |
| ![Cadastro com os grupos Dados pessoais e Acesso, preenchido com dados fictícios](../imagens/usuarios-cadastro-desktop.png) | ![Seção Dados pessoais no detalhe, no celular, com o botão Salvar dados pessoais](../imagens/usuarios-dados-pessoais-mobile.png) |
| Cadastro: "Dados pessoais" (nome completo e data de nascimento obrigatórios; apelido, e-mail e telefone opcionais) e, abaixo, "Acesso" (nome de usuário, perfil e senha temporária). | No detalhe, os dados pessoais têm formulário próprio. Salvar não encerra as sessões abertas da conta. |
| ![Detalhe de maria.souza logo depois do cadastro, com os dados pessoais na ficha e a notificação "Usuário maria.souza cadastrado."](../imagens/usuarios-cadastrado-desktop.png) | ![Painel do menu no celular no nível da Administração, com a função Usuários](../imagens/usuarios-menu-aberto-mobile.png) |
| Detalhe logo depois do cadastro: dados pessoais (o que falta aparece como "Não informado"), perfil, situação e senha temporária com troca pendente. | No celular, a Administração fica no painel do menu, no nível do próprio módulo. |
| ![Diálogo "Inativar joao.lima?" com Cancelar e Inativar](../imagens/usuarios-inativar-confirmacao-desktop.png) | ![Diálogo de inativação no celular](../imagens/usuarios-inativar-confirmacao-mobile.png) |
| Inativar pede confirmação, com o foco inicial em "Cancelar" e o fundo bloqueado. | A mesma confirmação no celular. |
| ![Seção Situação de joao.lima inativado, com o botão Reativar e a notificação de sucesso](../imagens/usuarios-inativado-desktop.png) | ![Tela "Troque sua senha"](../imagens/primeiro-acesso-troca-de-senha-desktop.png) |
| Depois da inativação, a ação vira "Reativar". | Primeiro acesso com senha temporária (desktop): só a troca de senha, sem módulos. A pessoa escolhe a própria senha, que ninguém consegue consultar. |
| ![Histórico de joao.lima: cadastro, troca da própria senha, inativação e reativação, com autor e data](../imagens/usuarios-historico-desktop.png) | |
| Histórico da conta, do mais recente ao mais antigo, com autor e data. Senhas e valores dos dados pessoais nunca aparecem: a alteração aparece como "Dados pessoais alterados: e-mail". | |

## Painel do celular em dois níveis (2026-12-01)

| Nível principal | Nível da Administração |
|---|---|
| ![Painel no nível principal: Área de trabalho destacada, Laminação e Administração com seta, módulos "Em breve"](../imagens/menu-principal-mobile.png) | ![Painel no nível da Administração: Voltar aos módulos, título Administração e a função Usuários](../imagens/usuarios-menu-aberto-mobile.png) |
| Aberto na Área de trabalho: só os módulos, sem funções. Laminação e Administração (para quem gerencia usuários) levam ao nível das funções; os demais seguem "Em breve". | Ao escolher Administração: só Usuários. "Voltar aos módulos" volta ao nível principal sem mudar a página aberta. Substitui o painel que misturava módulos e funções. |

## Saída e telas de erro (desktop)

| | |
|---|---|
| ![Tela de entrada com a notificação "Você saiu do Polyline."](../imagens/saida-desktop.png) | Depois de sair, a entrada mostra a notificação de sucesso "Você saiu do Polyline.". |
| ![Tela "Servidor indisponível" com o botão Tentar de novo](../imagens/servidor-indisponivel-desktop.png) | Com a API fora do ar, a área protegida informa a indisponibilidade e oferece nova tentativa, sem encerrar a sessão. |
| ![Tela "Página não encontrada" com link para voltar ao início](../imagens/pagina-nao-encontrada-desktop.png) | Endereço inexistente. |

## Como atualizar

Mudança visível numa tela capturada atualiza as capturas e legendas desta galeria e do README; tela nova entra aqui.
Para refazer as capturas:
- usar o backend real com contas fictícias, nunca credenciais reais nem `infra/.env`; o ambiente efêmero
  (`frontend/e2e/integracao-efemera.ps1`) é o modelo, mas desmonta tudo ao final, e por isso nesta rodada foi usada
  uma cópia temporária, não versionada, que deixava o Vite aberto;
- mesmas janelas e zoom das condições acima, com fontes e imagens já carregadas e o mouse fora de imagens (o Edge
  mostra um botão de pesquisa visual sobre elas);
- notificações somem em 5 s: enviar e capturar na mesma chamada, sem passar o mouse sobre elas (o que as pausaria e
  mudaria a aparência);
- manter os nomes dos arquivos em `docs/imagens/` e conferir cada imagem e legenda contra o comportamento atual.
