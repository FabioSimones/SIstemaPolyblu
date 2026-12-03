import { useEffect, useRef, type ReactNode } from 'react'
import { Link, Outlet } from 'react-router'
import { ErroApi, MENSAGENS } from '../../api/cliente'
import { podeGerenciarUsuarios } from '../../api/usuarios'
import { Botao } from '../../componentes/Botao'
import { useSessao } from '../../sessao/Sessao'
import estilos from '../Formularios.module.css'

export const CHAVE_USUARIOS = ['usuarios'] as const

export const mensagemDe = (erro: unknown) => (erro instanceof ErroApi ? erro.message : MENSAGENS.inesperado)

/** Título da página: recebe o foco ao abrir (anúncio da troca de tela) e define o título da janela. */
export function Titulo({ children, janela }: { children: ReactNode; janela: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    document.title = `${janela} — Administração — Polyline`
    ref.current?.focus()
  }, [janela])
  return (
    <h1 ref={ref} tabIndex={-1} className={estilos.titulo}>
      {children}
    </h1>
  )
}

export function Carregando({ texto }: { texto: string }) {
  return (
    <p role="status" className={estilos.dica}>
      {texto}
    </p>
  )
}

export function FalhaAoCarregar({ erro, aoTentar, tentando }: { erro: unknown; aoTentar: () => void; tentando: boolean }) {
  return (
    <div className={estilos.secao} role="alert">
      <p className={estilos.texto}>{mensagemDe(erro)}</p>
      <div className={estilos.acoes}>
        <Botao type="button" variante="secundario" carregando={tentando} textoCarregando="Tentando…" onClick={aoTentar}>
          Tentar de novo
        </Botao>
        <Link to="/administracao/usuarios" className={estilos.voltar}>
          Voltar à lista
        </Link>
      </div>
    </div>
  )
}

/**
 * Administração na interface: só para Admin, Gerente e Supervisor (a API decide de fato). Para os demais, explica
 * que não há acesso em vez de mostrar uma tela vazia.
 */
export function SoParaGestores() {
  const roles = useSessao().data?.roles ?? []
  if (podeGerenciarUsuarios(roles)) return <Outlet />
  return (
    <div className={estilos.area}>
      <Titulo janela="Acesso negado">Acesso negado</Titulo>
      <p className={estilos.texto}>A administração de usuários é só para Admin, Gerente e Supervisor.</p>
      <Link to="/" className={estilos.voltar}>
        Voltar à área de trabalho
      </Link>
    </div>
  )
}

export function Situacao({ valor }: { valor: 'Ativo' | 'Inativo' }) {
  return (
    <span className={estilos.situacao} data-situacao={valor}>
      {valor}
    </span>
  )
}
