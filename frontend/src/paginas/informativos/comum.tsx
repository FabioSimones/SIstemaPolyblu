import { Link } from 'react-router'
import type { SituacaoDoInformativo } from '../../api/informativos'
import { Botao } from '../../componentes/Botao'
import formularios from '../Formularios.module.css'
import { mensagemDe } from '../usuarios/comum'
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

export function FalhaNaLista({ erro, aoTentar, tentando }: { erro: unknown; aoTentar: () => void; tentando: boolean }) {
  return (
    <div className={formularios.secao} role="alert">
      <p className={formularios.texto}>{mensagemDe(erro)}</p>
      <div className={formularios.acoes}>
        <Botao type="button" variante="secundario" carregando={tentando} textoCarregando="Tentando…" onClick={aoTentar}>
          Tentar de novo
        </Botao>
        <Link to="/administracao/informativos" className={formularios.voltar}>
          Voltar à lista
        </Link>
      </div>
    </div>
  )
}
