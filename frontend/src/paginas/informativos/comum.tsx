import type { SituacaoDoInformativo } from '../../api/informativos'
import { FalhaAoCarregar, type Saida } from '../usuarios/comum'
import estilos from './Informativos.module.css'

export const CHAVE_INFORMATIVOS = ['informativos'] as const

/** Situação com texto e forma (não só cor): vigente = círculo cheio; agendado = círculo vazado; rascunho = quadrado
 * tracejado; encerrado = quadrado cheio cinza. */
export function Situacao({ valor }: { valor: SituacaoDoInformativo }) {
  return (
    <span className={estilos.situacao} data-situacao={valor}>
      {valor}
    </span>
  )
}

const A_LISTA_DE_INFORMATIVOS: Saida = { para: '/administracao/informativos', texto: 'Voltar à lista' }

/** Falha ao carregar informativos: mesmas regras da de usuários ("Tentar de novo" só quando repetir pode resolver). */
export function FalhaNaLista({ saida = A_LISTA_DE_INFORMATIVOS, ...props }: { erro: unknown; aoTentar: () => void; tentando: boolean; saida?: Saida }) {
  return <FalhaAoCarregar saida={saida} {...props} />
}
