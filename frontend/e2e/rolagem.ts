import { expect, type Page } from '@playwright/test'

// Na área autenticada quem rola é o <main id="conteudo"> (Moldura.module.css), não o documento: uma medida só pelo
// documentElement não veria um transbordamento lateral dentro do conteúdo.

/** Nem o documento nem o conteúdo rolam de lado. */
export async function semRolagemLateral(pagina: Page) {
  const medidas = await pagina.evaluate(() =>
    [document.documentElement, document.getElementById('conteudo')]
      .filter((e): e is HTMLElement => e !== null)
      .map((e) => ({ elemento: e.id || e.tagName.toLowerCase(), largura: e.scrollWidth, visivel: e.clientWidth })),
  )
  for (const { elemento, largura, visivel } of medidas) expect(largura, `rolagem lateral em ${elemento}`).toBeLessThanOrEqual(visivel)
}

/** Cabeçalho no topo, documento parado e, se houver, menu lateral logo abaixo do cabeçalho até o fim da janela. */
export async function cabecalhoEMenuFixos(pagina: Page) {
  const r = await pagina.evaluate(() => {
    const cabecalho = document.querySelector('header[data-cabecalho]')!.getBoundingClientRect()
    const menu = document.querySelector('aside[data-recolhido]')?.getBoundingClientRect()
    return { cabecalho, menu: menu?.width ? menu : null, rolagemDoDocumento: window.scrollY, alturaDaJanela: window.innerHeight }
  })
  expect(r.rolagemDoDocumento, 'o documento não rola; só o conteúdo').toBe(0)
  expect(r.cabecalho.top).toBe(0)
  if (r.menu) {
    expect(Math.abs(r.menu.top - r.cabecalho.bottom), 'menu logo abaixo do cabeçalho').toBeLessThanOrEqual(1)
    expect(Math.abs(r.menu.bottom - r.alturaDaJanela), 'menu até o fim da janela').toBeLessThanOrEqual(1)
  }
  return r.cabecalho.bottom
}

/**
 * Percorre de trás para a frente, com Shift+Tab, os campos do formulário do conteúdo a partir do último controle, com
 * o conteúdo rolado até o fim: cada campo focado e o rótulo dele ficam abaixo do cabeçalho e dentro da janela.
 */
export async function camposFocadosVisiveis(pagina: Page, ultimo: string, primeiroCampo: string) {
  const conteudo = pagina.locator('#conteudo')
  await conteudo.evaluate((m) => (m.scrollTop = m.scrollHeight))
  await pagina.getByRole('button', { name: ultimo }).focus()
  const limite = await cabecalhoEMenuFixos(pagina)
  let alcancou = false
  for (let i = 0; i < 40 && !alcancou; i++) {
    await pagina.keyboard.press('Shift+Tab')
    const foco = await pagina.evaluate(() => {
      const a = document.activeElement as HTMLInputElement
      const rotulo = a.labels?.[0]
      return { nome: rotulo?.textContent ?? a.textContent ?? '', topo: (rotulo ?? a).getBoundingClientRect().top, base: a.getBoundingClientRect().top + 24, janela: innerHeight, noConteudo: !!a.closest('#conteudo') }
    })
    if (!foco.noConteudo) throw new Error(`O foco saiu do conteúdo antes de "${primeiroCampo}".`)
    expect(foco.topo, `"${foco.nome}" encoberto pelo cabeçalho`).toBeGreaterThanOrEqual(limite)
    expect(foco.base, `"${foco.nome}" abaixo da janela`).toBeLessThanOrEqual(foco.janela)
    alcancou = foco.nome.trim().startsWith(primeiroCampo)
  }
  expect(alcancou, `o Shift+Tab não chegou a "${primeiroCampo}"`).toBe(true)
  await cabecalhoEMenuFixos(pagina)
}
