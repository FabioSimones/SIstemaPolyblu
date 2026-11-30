import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DURACAO_NOTIFICACAO, Notificacoes, notificar } from './Notificacoes'

// A biblioteca agenda inclusões num setTimeout(0) e remove o item 200 ms depois de fechá-lo (o fechamento manual
// ainda espera um quadro de animação).
const SAIDA = 250

beforeEach(() => {
  // O fechamento por programa passa por requestAnimationFrame, que o Vitest não simula por padrão.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame'] })
  render(
    <>
      <button type="button">Fora</button>
      <Notificacoes />
    </>,
  )
})

afterEach(() => {
  vi.useRealTimers()
})

const itens = () => within(screen.getByRole('region', { name: 'Notificações (Alt+T)' })).queryAllByRole('listitem')
// Em passos curtos: parte do fechamento só é agendada depois de uma renderização (efeito da biblioteca).
function avancar(ms: number) {
  for (let passo = 0; passo <= ms; passo += 50) act(() => vi.advanceTimersByTime(Math.min(50, ms - passo)))
}
function mostrar(chave: string, titulo: string) {
  act(() => notificar(chave, { tipo: 'sucesso', titulo }))
  avancar(0)
}

describe('notificações', () => {
  it('somem sozinhas depois de 5000 ms', () => {
    expect(DURACAO_NOTIFICACAO).toBe(5000)
    mostrar('teste', 'Alterações salvas.')
    expect(itens()).toHaveLength(1)

    avancar(DURACAO_NOTIFICACAO - 100)
    expect(itens()).toHaveLength(1)
    avancar(100 + SAIDA)
    expect(itens()).toHaveLength(0)
  })

  it('fecham pelo botão com nome acessível', () => {
    mostrar('teste', 'Alterações salvas.')
    fireEvent.click(screen.getByRole('button', { name: 'Fechar notificação' }))
    avancar(SAIDA)
    expect(itens()).toHaveLength(0)
  })

  it('pausam a contagem com o mouse sobre elas e retomam ao sair', () => {
    mostrar('teste', 'Alterações salvas.')
    const lista = itens()[0]!.closest('ol')!

    fireEvent.mouseEnter(lista)
    avancar(DURACAO_NOTIFICACAO * 3)
    expect(itens()).toHaveLength(1)

    fireEvent.mouseLeave(lista)
    avancar(DURACAO_NOTIFICACAO + SAIDA)
    expect(itens()).toHaveLength(0)
  })

  it('pausam a contagem com o foco do teclado na região e retomam quando ele sai', () => {
    mostrar('teste', 'Alterações salvas.')
    act(() => screen.getByRole('button', { name: 'Fechar notificação' }).focus())
    avancar(DURACAO_NOTIFICACAO * 3)
    expect(itens()).toHaveLength(1)

    act(() => screen.getByRole('button', { name: 'Fora' }).focus())
    avancar(DURACAO_NOTIFICACAO - 100)
    expect(itens()).toHaveLength(1)
    avancar(100 + SAIDA)
    expect(itens()).toHaveLength(0)
  })

  it('fechada pelo botão com o foco nela, a próxima volta a ter prazo de 5000 ms', () => {
    mostrar('teste', 'Primeira.')
    const fechar = screen.getByRole('button', { name: 'Fechar notificação' })
    act(() => fechar.focus())
    fireEvent.click(fechar)
    avancar(SAIDA)
    expect(itens()).toHaveLength(0)

    mostrar('teste', 'Segunda.')
    avancar(DURACAO_NOTIFICACAO + SAIDA)
    expect(itens()).toHaveLength(0)
  })

  it('fechada uma delas com o foco nela, as que restam voltam a ter prazo', () => {
    mostrar('a', 'Primeira.')
    mostrar('b', 'Segunda.')
    const [fecharPrimeira] = screen.getAllByRole('button', { name: 'Fechar notificação' })
    act(() => fecharPrimeira!.focus())
    fireEvent.click(fecharPrimeira!)
    avancar(SAIDA + 250)
    expect(itens()).toHaveLength(1)

    avancar(DURACAO_NOTIFICACAO + SAIDA)
    expect(itens()).toHaveLength(0)
  })

  it('não tomam o foco ao aparecer', () => {
    const fora = screen.getByRole('button', { name: 'Fora' })
    act(() => fora.focus())
    mostrar('teste', 'Alterações salvas.')
    expect(fora).toHaveFocus()
  })

  it('não duplicam: a mesma chave substitui a anterior; chaves diferentes convivem', () => {
    mostrar('sessao', 'Primeira tentativa.')
    mostrar('sessao', 'Segunda tentativa.')
    avancar(SAIDA)
    expect(itens()).toHaveLength(1)
    expect(itens()[0]).toHaveTextContent('Segunda tentativa.')

    mostrar('outro', 'Outro assunto.')
    expect(itens()).toHaveLength(2)
  })
})
