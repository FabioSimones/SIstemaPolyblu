import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { listarUsuarios } from '../../api/usuarios'
import estilos from '../Formularios.module.css'
import { AO_MURAL, CHAVE_USUARIOS, Carregando, FalhaAoCarregar, Situacao, Titulo } from './comum'
import { NAO_INFORMADO } from './DadosPessoais'

/**
 * Lista das contas que o gestor gerencia (a própria conta e as de perfil acima não aparecem). Só o nome completo dos
 * dados pessoais: nascimento e contatos ficam no detalhe.
 */
export function PaginaUsuarios() {
  const usuarios = useQuery({ queryKey: CHAVE_USUARIOS, queryFn: ({ signal }) => listarUsuarios(signal) })

  return (
    <div className={estilos.area}>
      <div className={estilos.cabecalho}>
        <Titulo janela="Usuários">Usuários</Titulo>
        <Link to="novo" className={estilos.link}>
          Cadastrar usuário
        </Link>
      </div>
      <p className={estilos.texto}>Contas que o seu perfil gerencia. Contas inativas continuam na lista, com o histórico preservado.</p>

      {usuarios.isPending && <Carregando texto="Carregando usuários…" />}
      {usuarios.isError && <FalhaAoCarregar saida={AO_MURAL} erro={usuarios.error} tentando={usuarios.isFetching} aoTentar={() => void usuarios.refetch()} />}
      {usuarios.data?.length === 0 && <p className={estilos.vazio}>Nenhuma conta para você gerenciar ainda.</p>}
      {usuarios.data && usuarios.data.length > 0 && (
        <table className={estilos.tabela}>
          <caption className="visualmente-oculto">Contas que você gerencia</caption>
          <thead>
            <tr>
              <th scope="col">Usuário</th>
              <th scope="col">Nome completo</th>
              <th scope="col">Perfil</th>
              <th scope="col">Situação</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.data.map((u) => (
              <tr key={u.id}>
                <td>
                  <Link to={String(u.id)}>{u.usuario}</Link>
                  {u.trocaDeSenhaPendente && <span className={estilos.etiqueta}>Troca de senha pendente</span>}
                </td>
                <td className={u.nomeCompleto ? undefined : estilos.naoInformado}>
                  {u.nomeCompleto ?? (
                    <>
                      {/* No celular o cabeçalho some: diz o que falta. */}
                      <span className={estilos.soNoCelular}>Nome completo: </span>
                      {NAO_INFORMADO}
                    </>
                  )}
                </td>
                <td>{u.perfis.join(', ') || 'Sem perfil'}</td>
                <td>
                  <Situacao valor={u.situacao} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
