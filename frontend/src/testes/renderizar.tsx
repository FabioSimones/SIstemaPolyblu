import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { Aplicacao } from '../Aplicacao'
import { rotas } from '../rotas'
import { criarClienteDeConsultas } from '../sessao/consultas'

/** Monta a aplicação real (rotas, sessão e cliente de consultas) num roteador em memória. */
export function renderizar(caminho: string) {
  const consultas = criarClienteDeConsultas()
  const roteador = createMemoryRouter(rotas, { initialEntries: [caminho] })
  const resultado = render(<Aplicacao consultas={consultas} roteador={roteador} />)
  return { ...resultado, consultas, roteador }
}
