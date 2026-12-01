import { useId } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { GRUPOS_LAMINACAO, MODULOS } from './estrutura'
import estilos from './Listas.module.css'

/** Módulo ativo pelo endereço (vale também para acesso direto, atualização e voltar/avançar). */
export function useModuloAtivo() {
  const { pathname } = useLocation()
  return MODULOS.find((m) => m.caminho && (pathname === m.caminho || pathname.startsWith(m.caminho + '/')))
}

/** Seleção de módulo: horizontal no cabeçalho do computador, vertical no painel do celular. */
export function ListaDeModulos({ variante }: { variante: 'barra' | 'painel' }) {
  const ativo = useModuloAtivo()
  return (
    <nav aria-label="Módulos" className={estilos[variante]}>
      <ul className={estilos.modulos}>
        {MODULOS.map((modulo) => (
          <li key={modulo.nome}>
            {modulo.caminho ? (
              // aria-current="true": o módulo contém a página atual, mas não é ela.
              <Link to={modulo.caminho} className={estilos.modulo} aria-current={modulo === ativo ? 'true' : undefined}>
                {modulo.nome}
              </Link>
            ) : (
              <span className={`${estilos.modulo} ${estilos.emBreve}`}>
                {modulo.nome} <span className={estilos.etiqueta}>Em breve</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  )
}

/**
 * Funções da Laminação em grupos. Recolhido (menu lateral do computador): só os ícones; o nome continua sendo o nome
 * acessível do link e aparece ao lado no hover e no foco.
 */
export function ListaDeFuncoes({ recolhido = false }: { recolhido?: boolean }) {
  const base = useId()
  return (
    <nav aria-label="Funções da Laminação" className={estilos.funcoes} data-recolhido={recolhido}>
      {GRUPOS_LAMINACAO.map((grupo, i) => (
        <div key={grupo.rotulo} className={estilos.grupo}>
          <p id={`${base}-${i}`} className={estilos.rotuloGrupo}>
            {grupo.rotulo}
          </p>
          <ul aria-labelledby={`${base}-${i}`}>
            {grupo.funcoes.map((funcao) => (
              <li key={funcao.caminho}>
                <NavLink to={`/laminacao/${funcao.caminho}`} className={estilos.funcao ?? ''}>
                  {funcao.icone}
                  <span className={estilos.rotulo}>{funcao.rotulo}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
