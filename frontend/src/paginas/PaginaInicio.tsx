import { useEffect, useRef } from 'react'
import { ErroApi, MENSAGENS } from '../api/cliente'
import type { UsuarioAutenticado } from '../api/autenticacao'
import { MenuDaConta } from '../componentes/MenuDaConta'
import { Moldura } from '../componentes/Moldura'
import { notificar } from '../componentes/Notificacoes'
import { useSair } from '../sessao/Sessao'
import estilos from './PaginaInicio.module.css'

/**
 * Área autenticada mínima: título da área de trabalho e o estado atual (sem módulos). Usuário e funções ficam só no
 * controle de conta. Sem menus de módulos nem números fictícios.
 */
export function PaginaInicio({ usuario }: { usuario: UsuarioAutenticado }) {
  const sair = useSair()
  const refTitulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = 'Área de trabalho — Polyline'
    refTitulo.current?.focus() // anuncia a troca de tela depois do login
  }, [])

  // Falha ao sair (a sessão já expirada é tratada pela tela de entrada): notificação e foco no título, o que fecha o
  // controle de conta, cujo painel aberto cobriria a notificação. Cada falha é um erro novo e é anunciada uma vez.
  useEffect(() => {
    const erro = sair.error
    if (!erro || (erro instanceof ErroApi && erro.tipo === 'nao-autenticado')) return
    const mensagem = erro instanceof ErroApi ? erro.message : MENSAGENS.inesperado
    refTitulo.current?.focus()
    notificar('sessao', { tipo: 'erro', titulo: 'Não foi possível sair', descricao: `${mensagem} Sua sessão continua aberta.` })
  }, [sair.error])

  return (
    <Moldura direita={<MenuDaConta usuario={usuario.usuario} roles={usuario.roles} saindo={sair.isPending} aoSair={() => sair.mutate()} />}>
      <div className={estilos.area}>
        <h1 id="titulo-inicio" ref={refTitulo} tabIndex={-1} className={estilos.titulo}>
          Área de trabalho
        </h1>
        <p className={estilos.vazio}>Os cadastros e as ordens de produção ainda não estão disponíveis nesta versão do sistema.</p>
      </div>
    </Moldura>
  )
}
