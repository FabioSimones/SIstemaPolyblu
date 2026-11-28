import { useEffect, useRef } from 'react'
import { ErroApi, MENSAGENS } from '../api/cliente'
import type { UsuarioAutenticado } from '../api/autenticacao'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { Moldura } from '../componentes/Moldura'
import { useSair } from '../sessao/Sessao'
import estilos from './PaginaInicio.module.css'

/** Área autenticada mínima: identifica o usuário e suas funções. Sem módulos, menus ou números fictícios. */
export function PaginaInicio({ usuario }: { usuario: UsuarioAutenticado }) {
  const sair = useSair()
  const refAviso = useRef<HTMLDivElement>(null)
  const refTitulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = 'Início — Polyline'
    refTitulo.current?.focus() // anuncia a troca de tela depois do login
  }, [])

  useEffect(() => {
    if (sair.isError) refAviso.current?.focus()
  }, [sair.isError])

  const erroAoSair = sair.error instanceof ErroApi && sair.error.tipo !== 'nao-autenticado' ? sair.error : sair.error ? new ErroApi('inesperado', null, MENSAGENS.inesperado) : null

  return (
    <Moldura
      direita={
        <>
          <span className={estilos.quem}>
            <span className="visualmente-oculto">Usuário conectado: </span>
            {usuario.usuario}
          </span>
          <Botao variante="secundario" carregando={sair.isPending} textoCarregando="Saindo…" onClick={() => sair.mutate()}>
            Sair
          </Botao>
        </>
      }
    >
      <div className={estilos.area}>
        {erroAoSair && (
          <Aviso ref={refAviso} tipo="erro" titulo="Não foi possível sair">
            {erroAoSair.message} Sua sessão continua aberta.
          </Aviso>
        )}
        <h1 ref={refTitulo} tabIndex={-1} className={estilos.titulo}>
          Sessão iniciada
        </h1>
        <dl className={estilos.dados}>
          <div>
            <dt>Usuário</dt>
            <dd>{usuario.usuario}</dd>
          </div>
          <div>
            <dt>{usuario.roles.length === 1 ? 'Função' : 'Funções'}</dt>
            <dd>
              <ul className={estilos.funcoes}>
                {usuario.roles.map((role) => (
                  <li key={role} className={estilos.funcao}>
                    {role}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
        <p className={estilos.nota}>Os cadastros e as ordens de produção ainda não estão disponíveis nesta versão do sistema.</p>
      </div>
    </Moldura>
  )
}
