import type { ReactNode } from 'react'
import { PERFIS_DOS_INFORMATIVOS } from '../api/informativos'

/**
 * Módulos do topo e suas funções. Laminação e Administração têm rotas; os demais aparecem como "Em breve", sem link.
 * Administração (gestão de usuários e informativos) só aparece para Admin, Gerente e Supervisor (Supervisor nos
 * informativos desde 2026-12-04); quem decide o acesso é a API.
 * Funções derivadas dos requisitos confirmados da laminação (docs/funcional/01-LAMINACAO.md): OP (L-175 a L-177),
 * conferência (L-157 a L-159), perfis (L-183 a L-194), cores da base e lâminas/acabamentos (L-195). Apontamentos,
 * setup e observações ficam dentro da OP (L-130, L-137), por isso não são entradas do menu.
 */
export type Funcao = {
  caminho: string
  rotulo: string
  descricao: string
  icone: ReactNode
  /** Roles que veem a função; sem a lista, todas as que veem o módulo. */
  roles?: string[]
}

function Icone({ children }: { children: ReactNode }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}

export const GRUPOS_LAMINACAO: { rotulo: string; funcoes: Funcao[] }[] = [
  {
    rotulo: 'Produção',
    funcoes: [
      {
        caminho: 'ordens-de-producao',
        rotulo: 'Ordens de produção',
        descricao: 'Criação e consulta das ordens de produção da laminação.',
        icone: <Icone><path d="M5.5 2.75h6l3.5 3.5v11h-9.5z M11.5 2.75v3.5H15 M8 10.25h4.5 M8 13.25h4.5" /></Icone>,
      },
      {
        caminho: 'conferencia',
        rotulo: 'Conferência',
        descricao: 'Conferência dos apontamentos e conclusão das ordens de produção.',
        icone: <Icone><rect x="3.5" y="3.5" width="13" height="13" rx="2.5" /><path d="M7 10.25l2.25 2.25L13.25 8" /></Icone>,
      },
    ],
  },
  {
    rotulo: 'Cadastros',
    funcoes: [
      {
        caminho: 'perfis',
        rotulo: 'Perfis',
        descricao: 'Cadastro e consulta dos perfis de PVC, com os lados e as larguras de corte.',
        // Corte de um perfil alveolar: o desenho do produto da fábrica.
        icone: <Icone><rect x="2.75" y="6" width="14.5" height="8" rx="1" /><path d="M6.5 6v8 M10 6v8 M13.5 6v8" /></Icone>,
      },
      {
        caminho: 'cores-da-base',
        rotulo: 'Cores da base',
        descricao: 'Cadastro simples das cores da base usadas nas ordens de produção.',
        icone: <Icone><path d="M10 3c3.1 3.7 4.75 6.3 4.75 8.4a4.75 4.75 0 0 1-9.5 0C5.25 9.3 6.9 6.7 10 3z" /></Icone>,
      },
      {
        caminho: 'laminas-e-acabamentos',
        rotulo: 'Lâminas e acabamentos',
        descricao: 'Cadastro simples das lâminas e dos acabamentos usados nas ordens de produção.',
        icone: <Icone><path d="M2.75 7.25 10 3.75l7.25 3.5L10 10.75z M2.75 10.5 10 14l7.25-3.5 M2.75 13.75 10 17.25l7.25-3.5" /></Icone>,
      },
    ],
  },
]

export const FUNCOES_LAMINACAO = GRUPOS_LAMINACAO.flatMap((grupo) => grupo.funcoes)

export const GRUPOS_ADMINISTRACAO: { rotulo: string; funcoes: Funcao[] }[] = [
  {
    rotulo: 'Acesso',
    funcoes: [
      {
        caminho: 'usuarios',
        rotulo: 'Usuários',
        descricao: 'Cadastro, perfil, situação e senha temporária das contas de acesso.',
        icone: <Icone><circle cx="10" cy="7" r="3.25" /><path d="M3.75 16.75c.6-3.1 3.1-5 6.25-5s5.65 1.9 6.25 5" /></Icone>,
      },
    ],
  },
  {
    rotulo: 'Comunicação',
    funcoes: [
      {
        caminho: 'informativos',
        rotulo: 'Informativos',
        descricao: 'Avisos do mural: cadastro, período, imagem e publicação.',
        // Quadro de avisos no suporte.
        icone: <Icone><rect x="3.25" y="3.5" width="13.5" height="10" rx="1.5" /><path d="M6.5 7h7 M6.5 10h4.5 M10 13.5v3.25 M7.5 16.75h5" /></Icone>,
        roles: PERFIS_DOS_INFORMATIVOS,
      },
    ],
  },
]

export type Modulo = {
  nome: string
  caminho?: string
  /** Nome acessível da lista de funções do módulo. */
  rotuloDasFuncoes?: string
  grupos?: { rotulo: string; funcoes: Funcao[] }[]
  /** Roles que veem o módulo; sem a lista, todas. */
  roles?: string[]
}

export const MODULOS: Modulo[] = [
  { nome: 'Laminação', caminho: '/laminacao', rotuloDasFuncoes: 'Funções da Laminação', grupos: GRUPOS_LAMINACAO },
  { nome: 'Extrusão' },
  { nome: 'Refilação' },
  { nome: 'Estoque' },
  { nome: 'Manutenção' },
  {
    nome: 'Administração',
    caminho: '/administracao',
    rotuloDasFuncoes: 'Funções da Administração',
    grupos: GRUPOS_ADMINISTRACAO,
    roles: ['Admin', 'Gerente', 'Supervisor'],
  },
]

const ve = (permitidas: string[] | undefined, roles: string[]) => !permitidas || permitidas.some((r) => roles.includes(r))

export const modulosVisiveis = (roles: string[]) => MODULOS.filter((m) => ve(m.roles, roles))

/** Grupos do módulo só com as funções que a sessão vê (grupo sem nenhuma some). */
export const gruposVisiveis = (modulo: Modulo, roles: string[]) =>
  (modulo.grupos ?? []).map((g) => ({ ...g, funcoes: g.funcoes.filter((f) => ve(f.roles, roles)) })).filter((g) => g.funcoes.length > 0)
