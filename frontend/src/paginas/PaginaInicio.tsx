import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import estilos from './PaginaInicio.module.css'

/**
 * Área de trabalho: ponto de entrada depois do login, com o acesso à Laminação. Sem números fictícios. Usuário e
 * funções ficam só no controle de conta.
 */
export function PaginaInicio() {
  const refTitulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = 'Área de trabalho — Polyline'
    refTitulo.current?.focus() // anuncia a troca de tela depois do login
  }, [])

  return (
    <div className={estilos.area}>
      <h1 id="titulo-inicio" ref={refTitulo} tabIndex={-1} className={estilos.titulo}>
        Área de trabalho
      </h1>
      <section className={estilos.modulo} aria-labelledby="titulo-laminacao">
        <h2 id="titulo-laminacao" className={estilos.nomeModulo}>
          Laminação
        </h2>
        <p className={estilos.texto}>Ordens de produção, conferência e cadastros de perfis, cores da base e lâminas. As funções ainda estão em desenvolvimento.</p>
        <Link to="/laminacao" className={estilos.abrir}>
          Abrir Laminação
        </Link>
      </section>
      <p className={estilos.vazio}>Extrusão, Refilação, Estoque e Manutenção ainda não estão disponíveis nesta versão do sistema.</p>
    </div>
  )
}
