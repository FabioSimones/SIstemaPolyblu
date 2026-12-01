# Galeria de telas

Capturas reais da interface no estado atual, sem montagens. Mostram só o que já existe: autenticação, área de
trabalho, navegação por módulos com as funções da Laminação ainda indisponíveis, e telas de erro. As capturas
documentam a aparência; não substituem os testes funcionais (`frontend/src/**/*.test.tsx` e `frontend/e2e/`).

**Condições da captura (2026-11-30; entrada, saída e erros sobre o commit `527d8d7`; área de trabalho e Laminação
sobre a navegação por módulos):**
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

## Área de trabalho

| Desktop | Celular |
|---|---|
| ![Área de trabalho com a barra de módulos no cabeçalho, o acesso à Laminação e o aviso dos módulos indisponíveis](../imagens/area-de-trabalho-desktop.png) | ![Área de trabalho no celular, com o botão de menu no cabeçalho](../imagens/area-de-trabalho-mobile.png) |
| Ponto de entrada depois do login. No cabeçalho, os módulos: Laminação disponível e os demais "Em breve", sem link. O cartão leva à Laminação. | No celular, o botão de menu fica à esquerda da marca, e o controle de conta mostra só a inicial. |
| ![Controle de conta aberto com usuário, função e botão Sair](../imagens/area-de-trabalho-menu-conta-desktop.png) | ![Controle de conta aberto no celular](../imagens/area-de-trabalho-menu-conta-mobile.png) |
| Controle de conta aberto: usuário conectado, função e saída. | O painel do controle de conta no celular. |

## Laminação

| Desktop | Celular |
|---|---|
| ![Laminação no desktop: módulo destacado no cabeçalho, menu lateral com Produção e Cadastros e a página Ordens de produção](../imagens/laminacao-desktop.png) | ![Laminação no celular: cabeçalho com o nome do módulo e a página Perfis](../imagens/laminacao-mobile.png) |
| Módulo ativo destacado no cabeçalho e menu lateral com as funções da Laminação. "Ordens de produção" é a entrada prioritária. As funções ainda não existem, e a página diz isso, sem dados. | No celular, o nome do módulo atual fica no cabeçalho, ao lado da marca. |
| ![Menu lateral recolhido a uma faixa de ícones, com a etiqueta "Perfis" ao lado do ícone em foco](../imagens/laminacao-menu-recolhido-desktop.png) | ![Painel do menu aberto no celular com a área de trabalho, os módulos e as funções da Laminação](../imagens/laminacao-menu-aberto-mobile.png) |
| Menu recolhido: faixa de ícones, e o conteúdo ocupa o espaço liberado. O nome aparece ao lado no hover e no foco do teclado (na captura, o foco está em "Perfis"). O recolher só existe com mouse ou trackpad; num tablet usado só com toque, o menu fica sempre expandido, como na captura acima. | O botão de menu abre um único painel com módulos e funções. O fundo fica bloqueado e escurecido; o painel fecha pelo botão, por Esc, pelo fundo e ao escolher uma página. |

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
