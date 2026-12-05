import { useId } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useSessao } from '../sessao/Sessao'
import { gruposVisiveis, modulosVisiveis, type Modulo } from './estrutura'
import estilos from './Listas.module.css'

/** Módulos que a sessão vê (Administração só para quem gerencia usuários). */
export function useModulosVisiveis() {
  return modulosVisiveis(useSessao().data?.roles ?? [])
}

/**
 * Módulo ativo pelo endereço (vale também para acesso direto, atualização e voltar/avançar), entre os que a sessão vê:
 * quem não gerencia usuários, em /administracao, fica sem módulo ativo (nem menu lateral) e vê só "Acesso negado".
 */
export function useModuloAtivo() {
  const { pathname } = useLocation()
  return useModulosVisiveis().find((m) => m.caminho && (pathname === m.caminho || pathname.startsWith(m.caminho + '/')))
}

/**
 * Mural, a página inicial: fica fora da lista de módulos, porque não é um módulo. No cabeçalho do computador vem antes
 * dos módulos, separado por um traço; no painel, no nível principal, acima do grupo "Módulos". O logotipo continua
 * levando ao mural.
 */
export function LinkDoMural({ variante }: { variante: 'barra' | 'painel' }) {
  return (
    <div className={`${estilos[variante]} ${estilos.inicio}`}>
      <NavLink to="/" end className={estilos.modulo ?? ''}>
        Mural
      </NavLink>
    </div>
  )
}

/**
 * Seleção de módulo: horizontal no cabeçalho do computador (links), vertical no painel do celular. No painel
 * (`aoEscolher`), os módulos com funções são botões que trocam o conteúdo do painel, sem navegar.
 * No cabeçalho, um único landmark "Navegação" reúne o Mural e a lista "Módulos" (o Mural não é um módulo, mas quem
 * navega por landmarks o encontra junto deles). No painel, o diálogo já se chama "Navegação": lá a nav é "Módulos".
 */
export function ListaDeModulos({ variante, aoEscolher }: { variante: 'barra' | 'painel'; aoEscolher?: (modulo: Modulo) => void }) {
  const ativo = useModuloAtivo()
  const modulos = useModulosVisiveis()
  const barra = variante === 'barra'
  return (
    <nav aria-label={barra ? 'Navegação' : 'Módulos'} className={estilos[variante]}>
      {barra && <LinkDoMural variante="barra" />}
      <ul className={estilos.modulos} aria-label={barra ? 'Módulos' : undefined}>
        {modulos.map((modulo) => (
          <li key={modulo.nome}>
            {aoEscolher && modulo.grupos ? (
              // Troca o nível do painel: sem aria-expanded (o conteúdo é substituído, não expandido).
              <button
                type="button"
                className={estilos.modulo}
                data-modulo={modulo.nome}
                aria-current={modulo === ativo ? 'true' : undefined}
                onClick={() => aoEscolher(modulo)}
              >
                <span>
                  {modulo.nome}
                  <span className="visualmente-oculto">, ver funções</span>
                </span>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                  <path d="M6 3.5 10.5 8 6 12.5" />
                </svg>
              </button>
            ) : modulo.caminho ? (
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
 * Funções de um módulo em grupos. Recolhido (menu lateral do computador): só os ícones; o nome continua sendo o nome
 * acessível do link e aparece ao lado no hover e no foco.
 */
export function ListaDeFuncoes({ modulo, recolhido = false }: { modulo: Modulo; recolhido?: boolean }) {
  const base = useId()
  const grupos = gruposVisiveis(modulo, useSessao().data?.roles ?? [])
  return (
    <nav aria-label={modulo.rotuloDasFuncoes} className={estilos.funcoes} data-recolhido={recolhido}>
      {grupos.map((grupo, i) => (
        <div key={grupo.rotulo} className={estilos.grupo}>
          <p id={`${base}-${i}`} className={estilos.rotuloGrupo}>
            {grupo.rotulo}
          </p>
          <ul aria-labelledby={`${base}-${i}`}>
            {grupo.funcoes.map((funcao) => (
              <li key={funcao.caminho}>
                <NavLink to={`${modulo.caminho}/${funcao.caminho}`} className={estilos.funcao ?? ''}>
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
