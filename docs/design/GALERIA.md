# Galeria de telas

Capturas reais da interface no estado atual, sem montagens. Mostram só o que já existe: autenticação, área de
trabalho mínima e telas de erro. As capturas documentam a aparência; não substituem os testes funcionais
(`frontend/src/**/*.test.tsx` e `frontend/e2e/`).

**Condições da captura (2026-11-30, sobre o commit `527d8d7`):**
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
| ![Área de trabalho com o título e o aviso de que cadastros e ordens de produção ainda não estão disponíveis](../imagens/area-de-trabalho-desktop.png) | ![Área de trabalho no celular](../imagens/area-de-trabalho-mobile.png) |
| Área autenticada mínima. Ainda não há módulos: cadastros e ordens de produção são planejados. | Mesma área no celular; o controle de conta fica no cabeçalho. |
| ![Controle de conta aberto com usuário, função e botão Sair](../imagens/area-de-trabalho-menu-conta-desktop.png) | ![Controle de conta aberto no celular](../imagens/area-de-trabalho-menu-conta-mobile.png) |
| Controle de conta aberto: usuário conectado, função e saída. | O painel do controle de conta no celular. |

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
