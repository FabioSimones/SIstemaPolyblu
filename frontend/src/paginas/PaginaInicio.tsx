import { useEffect, useRef } from 'react'
import { ErroApi, MENSAGENS } from '../api/cliente'
import type { UsuarioAutenticado } from '../api/autenticacao'
import { Aviso } from '../componentes/Aviso'
import { MenuDaConta } from '../componentes/MenuDaConta'
import { Moldura } from '../componentes/Moldura'
import { useSair } from '../sessao/Sessao'
import estilos from './PaginaInicio.module.css'

/**
 * Área autenticada mínima: título da área de trabalho e o estado atual (sem módulos). Usuário e funções ficam só no
 * controle de conta. Sem menus de módulos nem números fictícios.
 */
export function PaginaInicio({ usuario }: { usuario: UsuarioAutenticado }) {
  const sair = useSair()
  const refAviso = useRef<HTMLDivElement>(null)
  const refTitulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = 'Área de trabalho — Polyline'
    refTitulo.current?.focus() // anuncia a troca de tela depois do login
  }, [])

  useEffect(() => {
    if (sair.isError) refAviso.current?.focus()
  }, [sair.isError])

  const erroAoSair = sair.error instanceof ErroApi && sair.error.tipo !== 'nao-autenticado' ? sair.error : sair.error ? new ErroApi('inesperado', null, MENSAGENS.inesperado) : null

  return (
    <Moldura direita={<MenuDaConta usuario={usuario.usuario} roles={usuario.roles} saindo={sair.isPending} aoSair={() => sair.mutate()} />}>
      <div className={estilos.area}>
        {erroAoSair && (
          <Aviso ref={refAviso} tipo="erro" titulo="Não foi possível sair">
            {erroAoSair.message} Sua sessão continua aberta.
          </Aviso>
        )}

        <h1 id="titulo-inicio" ref={refTitulo} tabIndex={-1} className={estilos.titulo}>
          Área de trabalho
        </h1>
        <p className={estilos.vazio}>Os cadastros e as ordens de produção ainda não estão disponíveis nesta versão do sistema.</p>
      </div>
    </Moldura>
  )
}
