import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { listarInformativos } from '../../api/informativos'
import estilos from '../Formularios.module.css'
import { AO_MURAL, Carregando, Titulo } from '../usuarios/comum'
import { formatarData } from '../usuarios/DadosPessoais'
import { CHAVE_INFORMATIVOS, FalhaNaLista, Situacao } from './comum'

/** Lista dos informativos (Admin, Gerente e Supervisor): título, período, ordem e situação. */
export function PaginaInformativos() {
  const informativos = useQuery({ queryKey: CHAVE_INFORMATIVOS, queryFn: ({ signal }) => listarInformativos(signal) })

  return (
    <div className={estilos.area}>
      <div className={estilos.cabecalho}>
        <Titulo janela="Informativos">Informativos</Titulo>
        <Link to="novo" className={estilos.link}>
          Novo informativo
        </Link>
      </div>
      <p className={estilos.texto}>
        Avisos que aparecem no mural para todos os usuários. Só os publicados aparecem, e só dentro do período definido.
      </p>

      {informativos.isPending && <Carregando texto="Carregando informativos…" />}
      {informativos.isError && <FalhaNaLista saida={AO_MURAL} erro={informativos.error} tentando={informativos.isFetching} aoTentar={() => void informativos.refetch()} />}
      {informativos.data?.length === 0 && <p className={estilos.vazio}>Nenhum informativo cadastrado ainda.</p>}
      {informativos.data && informativos.data.length > 0 && (
        <table className={estilos.tabela}>
          <caption className="visualmente-oculto">Informativos cadastrados</caption>
          <thead>
            <tr>
              <th scope="col">Título</th>
              <th scope="col">Período</th>
              <th scope="col">Ordem</th>
              <th scope="col">Situação</th>
            </tr>
          </thead>
          <tbody>
            {informativos.data.map((i) => (
              <tr key={i.id}>
                <td>
                  <Link to={String(i.id)}>{i.titulo}</Link>
                </td>
                <td>
                  <span className={estilos.soNoCelular}>Período: </span>
                  {formatarData(i.inicio)} a {formatarData(i.termino)}
                </td>
                <td>
                  <span className={estilos.soNoCelular}>Ordem: </span>
                  {i.ordem}
                </td>
                <td>
                  <Situacao valor={i.situacao} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
