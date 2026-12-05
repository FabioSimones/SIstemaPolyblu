import { expect, type CDPSession, type Locator, type Page } from '@playwright/test'

// Texto ampliado a 200 % pelos dois métodos de 02-DIRECAO-VISUAL.md, 16.5: fonte padrão do navegador em 32 px
// (Configurações → Aparência → Tamanho da fonte; move também as media queries em rem) ou html { font-size: 200% }.
export const METODOS = ['navegador', 'raiz'] as const
export type Metodo = (typeof METODOS)[number]

/** Abre o caminho com o texto ampliado pelo método e espera `pronto` (o conteúdo carregado). */
export async function abrirComTextoAmpliado(pagina: Page, cdp: CDPSession, metodo: Metodo, caminho: string, pronto: (p: Page) => Locator) {
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: metodo === 'navegador' ? 32 : 16, fixed: 13 } })
  await pagina.goto(caminho)
  await expect(pronto(pagina)).toBeVisible()
  if (metodo === 'raiz') await pagina.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  expect(await pagina.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px')
}

/** Volta a fonte do navegador ao padrão (16 px). */
export const textoNormal = (cdp: CDPSession) => cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } })

/**
 * Elementos que passam da borda direita da tela (descritos por tag, classe e largura) e a rolagem lateral da página.
 * Lista vazia: nada sai da tela.
 */
export function foraDaTela(pagina: Page) {
  return pagina.evaluate(() => {
    const raiz = document.documentElement
    const visivel = raiz.clientWidth
    const fora = [...document.body.querySelectorAll('*')]
      .filter((e) => e.getBoundingClientRect().right > visivel + 1)
      .map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} (${Math.round(e.getBoundingClientRect().width)} px)`)
    if (raiz.scrollWidth > visivel) fora.unshift(`rolagem lateral: ${raiz.scrollWidth} > ${visivel}`)
    // Na área autenticada quem rola é o <main> (Moldura.module.css): o transbordamento lateral aparece nele.
    const conteudo = document.getElementById('conteudo')
    if (conteudo && conteudo.scrollWidth > conteudo.clientWidth) fora.unshift(`rolagem lateral no conteúdo: ${conteudo.scrollWidth} > ${conteudo.clientWidth}`)
    return fora
  })
}

/** Palavras cujo texto ocupa mais de uma linha (quebra dentro da palavra; a quebra no hífen de "Pós-venda" é legítima). */
export function palavrasPartidas(local: Locator) {
  return local.evaluate((el) => {
    const lista: string[] = []
    const textos = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = textos.nextNode() as Text | null; n; n = textos.nextNode() as Text | null) {
      for (const m of n.data.matchAll(/[^\s-]+/g)) {
        const r = document.createRange()
        r.setStart(n, m.index)
        r.setEnd(n, m.index + m[0].length)
        if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) lista.push(m[0])
      }
    }
    return lista
  })
}
