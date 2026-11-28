import { describe, expect, it } from 'vitest'
import { caminhoDeRetornoSeguro } from './retorno'

const ORIGEM = 'http://localhost:5173'

describe('caminho de retorno depois do login', () => {
  it.each([
    ['//exemplo.com/perfis'], // B12
    ['/\\exemplo.com'], // B13
    ['https://exemplo.com'], // B14
    ['javascript:alert(1)'],
    ['/entrar'],
    ['/caminho\u0000com-controle'],
    [''],
  ])('recusa %j e volta ao início', (valor) => {
    expect(caminhoDeRetornoSeguro(valor, ORIGEM)).toBe('/')
  })

  it('aceita caminhos internos, com consulta', () => {
    expect(caminhoDeRetornoSeguro('/perfis?pagina=2', ORIGEM)).toBe('/perfis?pagina=2')
    expect(caminhoDeRetornoSeguro(null, ORIGEM)).toBe('/')
  })
})
