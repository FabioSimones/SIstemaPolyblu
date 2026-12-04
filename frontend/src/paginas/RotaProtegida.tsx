import { useLayoutEffect, useRef } from 'react'
import { Navigate, useLocation } from 'react-router'
import { ErroApi, MENSAGENS } from '../api/cliente'
import { Botao } from '../componentes/Botao'
import { Moldura } from '../componentes/Moldura'
import { useSessao } from '../sessao/Sessao'
import { AreaAutenticada } from './AreaAutenticada'
import { PaginaTrocaDeSenha } from './PaginaTrocaDeSenha'
import estilos from './RotaProtegida.module.css'

/**
 * Protege a área autenticada na interface (quem barra de fato é a API). Sem sessão, vai para a tela de entrada com o
 * caminho de retorno. Se a API estiver indisponível, informa e oferece nova tentativa, sem encerrar a sessão.
 */
export function RotaProtegida() {
  const sessao = useSessao()
  const local = useLocation()
  const refTitulo = useRef<HTMLHeadingElement>(null)

  // Indisponível só quando não há usuário conhecido: uma falha passageira ao revalidar (ex.: ao voltar à janela)
  // não derruba a área autenticada.
  const indisponivel = sessao.isError && !sessao.data

  useLayoutEffect(() => {
    if (indisponivel) refTitulo.current?.focus()
  }, [indisponivel])

  if (sessao.isPending) {
    return (
      <Moldura>
        <p role="status" className={estilos.verificando}>
          Verificando sua sessão…
        </p>
      </Moldura>
    )
  }

  if (indisponivel) {
    const mensagem = sessao.error instanceof ErroApi ? sessao.error.message : MENSAGENS.inesperado
    return (
      <Moldura>
        <section className={estilos.indisponivel} aria-labelledby="titulo-indisponivel">
          <h1 id="titulo-indisponivel" ref={refTitulo} tabIndex={-1} className={estilos.titulo}>
            Servidor indisponível
          </h1>
          <p>{mensagem}</p>
          <Botao carregando={sessao.isFetching} textoCarregando="Tentando…" onClick={() => void sessao.refetch()}>
            Tentar de novo
          </Botao>
        </section>
      </Moldura>
    )
  }

  if (!sessao.data) {
    const destino = local.pathname + local.search
    const para = destino === '/' ? '/entrar' : `/entrar?retorno=${encodeURIComponent(destino)}`
    return <Navigate to={para} replace />
  }

  // Senha temporária: só a troca de senha, sem módulos (a API também recusa os módulos até a troca).
  if (sessao.data.trocaDeSenhaObrigatoria) return <PaginaTrocaDeSenha usuario={sessao.data} />

  return <AreaAutenticada usuario={sessao.data} />
}
