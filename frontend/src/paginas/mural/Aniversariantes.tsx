import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { CHAVE_ANIVERSARIANTES, aniversariantesDoMes } from '../../api/mural'
import { Retrato } from '../../componentes/Retrato'
import { Carregando } from '../usuarios/comum'
import { FalhaDaSecao } from './Estados'
import estilos from './Mural.module.css'

const MES = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
export const nomeDoMes = (mes: number) => MES.format(Date.UTC(2000, mes - 1, 1))
const dois = (n: number) => String(n).padStart(2, '0')

/**
 * Aniversariantes do mês (nome completo, imagem e dia/mês, na ordem do servidor), com destaque para os de hoje. Os de
 * hoje também aparecem juntos num slide da modal de comunicados (Comunicados.tsx).
 */
export function Aniversariantes() {
  const consulta = useQuery({ queryKey: CHAVE_ANIVERSARIANTES, queryFn: ({ signal }) => aniversariantesDoMes(signal) })
  const idTitulo = useId()

  const dados = consulta.data
  return (
    <aside className={estilos.aniversariantes} aria-labelledby={idTitulo}>
      <h2 id={idTitulo} className={estilos.subtitulo}>
        {dados ? `Aniversariantes de ${nomeDoMes(dados.mes)}` : 'Aniversariantes do mês'}
      </h2>
      {consulta.isPending && <Carregando texto="Carregando aniversariantes…" />}
      {consulta.isError && <FalhaDaSecao erro={consulta.error} tentando={consulta.isFetching} aoTentar={() => void consulta.refetch()} />}
      {dados?.aniversariantes.length === 0 && <p className={estilos.vazio}>Nenhum aniversariante neste mês.</p>}
      {dados && dados.aniversariantes.length > 0 && (
        <ul className={estilos.lista}>
          {dados.aniversariantes.map((a, i) => (
            <li key={`${i}-${a.nome}`} className={estilos.pessoa} data-hoje={a.hoje}>
              <Retrato imagem={a.imagem} nome={a.nome} tamanho={2.5} />
              <span className={estilos.nome}>{a.nome}</span>
              <span className={estilos.data}>
                <time dateTime={`--${dois(a.mes)}-${dois(a.dia)}`}>
                  {dois(a.dia)}/{dois(a.mes)}
                </time>
                {a.hoje && <span className={estilos.hoje}>Hoje</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
