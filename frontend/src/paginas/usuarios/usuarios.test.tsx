import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { UsuarioAutenticado } from '../../api/autenticacao'
import type { DadosPessoais, UsuarioDetalhe } from '../../api/usuarios'
import { PADRAO, SUPERVISOR, criarBackendFalso, json, problema } from '../../testes/backendFalso'
import { renderizar } from '../../testes/renderizar'

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
})

const OPERADOR: UsuarioAutenticado = { usuario: 'operador', roles: ['Operador'], trocaDeSenhaObrigatoria: false, imagem: PADRAO }
const AJUDANTE: UsuarioAutenticado = { usuario: 'ajudante', roles: ['Ajudante de operador'], trocaDeSenhaObrigatoria: false, imagem: PADRAO }
/** Conta anterior aos dados pessoais: nada informado, versão 0. */
const SEM_DADOS: DadosPessoais = { nomeCompleto: null, apelido: null, dataNascimento: null, email: null, telefone: null, versao: 0 }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome })
const foraDoPainel = (lista: HTMLElement[]) => lista.find((el) => !el.closest('dialog'))!
const barraDeModulos = () => within(foraDoPainel(screen.getAllByRole('list', { name: 'Módulos', hidden: true })))

const conta = (dados: Partial<UsuarioDetalhe> = {}): UsuarioDetalhe => ({
  id: 7,
  usuario: 'maria.souza',
  nomeCompleto: null,
  dadosPessoais: SEM_DADOS,
  perfis: ['Operador'],
  situacao: 'Ativo',
  trocaDeSenhaPendente: false,
  versao: 3,
  criadoEm: '2026-12-01T10:00:00Z',
  ...dados,
})

/** Backend falso com a administração de usuários de um Supervisor. */
function backendDoSupervisor() {
  const backend = criarBackendFalso({ sessao: SUPERVISOR })
  let atual = conta()
  backend.substituir('GET /api/usuarios', () => json(200, [atual]))
  backend.substituir('GET /api/usuarios/perfis-atribuiveis', () => json(200, ['Operador']))
  backend.substituir('GET /api/usuarios/7', () => json(200, atual))
  backend.substituir('GET /api/usuarios/7/eventos', () =>
    json(200, [{ id: 1, ocorridoEm: '2026-12-01T10:00:00Z', autor: 'supervisor', acao: 'CADASTRO', de: null, para: 'Operador' }]),
  )
  backend.substituir('PUT /api/usuarios/7/situacao', (r) => {
    const { situacao, versao } = r.corpo as { situacao: 'Ativo' | 'Inativo'; versao: number }
    if (r.cabecalhos.get('X-XSRF-TOKEN') !== backend.estado.csrf) return problema(403, 'Token CSRF ausente ou inválido')
    if (versao !== atual.versao) return json(409, { title: 'Conflito', status: 409, detail: 'x', erros: [{ campo: null, mensagem: 'Outra pessoa alterou este usuário.' }] })
    atual = conta({ situacao, versao: atual.versao + 1 })
    return json(200, atual)
  })
  return backend
}

describe('Administração → Usuários', () => {
  it('Operador não vê Administração e, no acesso direto, recebe "Acesso negado" sem chamar a API', async () => {
    const backend = criarBackendFalso({ sessao: OPERADOR })
    renderizar('/administracao/usuarios')
    expect(await titulo('Acesso negado')).toHaveFocus()
    expect(barraDeModulos().queryByRole('link', { name: 'Administração' })).not.toBeInTheDocument()
    expect(backend.rotas().filter((r) => r.includes('/api/usuarios'))).toEqual([])
  })

  it('Supervisor vê Administração no cabeçalho e a lista das contas que gerencia', async () => {
    backendDoSupervisor()
    renderizar('/administracao')
    expect(await titulo('Usuários')).toHaveFocus()
    expect(barraDeModulos().getByRole('link', { name: 'Administração' })).toHaveAttribute('aria-current', 'true')
    expect(within(screen.getByRole('complementary')).getByRole('link', { name: 'Usuários' })).toHaveAttribute('aria-current', 'page')
    const linha = (await screen.findByRole('link', { name: 'maria.souza' })).closest('tr')!
    expect(within(linha).getByText('Operador')).toBeInTheDocument()
    expect(within(linha).getByText('Ativo')).toBeInTheDocument()
  })

  it('o título recebe o foco na mesma atualização em que aparece, sem intervalo sem foco', async () => {
    // Regressão do teste intermitente acima: com o foco num efeito passivo, o título existia por um instante sem foco,
    // e a conferência logo depois de encontrá-lo dependia da carga da máquina.
    backendDoSupervisor()
    const focadoAoAparecer = new Promise<boolean>((resolver) => {
      const observador = new MutationObserver(() => {
        const h1 = document.querySelector('#conteudo h1')
        if (h1?.textContent !== 'Usuários') return
        observador.disconnect()
        resolver(document.activeElement === h1)
      })
      observador.observe(document.body, { childList: true, subtree: true })
    })
    renderizar('/administracao')
    // Premissa: o título surge depois das respostas assíncronas, fora do act (dentro dele, os efeitos passivos rodariam
    // antes do observador e o teste não pegaria a regressão).
    expect(document.querySelector('#conteudo h1')).toBeNull()
    expect(await focadoAoAparecer).toBe(true)
  })

  it('Inativar pede confirmação; cancelar não grava; confirmar envia a versão e avisa o resultado', async () => {
    const backend = backendDoSupervisor()
    renderizar('/administracao/usuarios/7')
    await titulo('maria.souza')
    const u = userEvent.setup()

    await u.click(screen.getByRole('button', { name: 'Inativar' }))
    const dialogo = screen.getByRole('dialog', { name: 'Inativar maria.souza?' })
    expect(within(dialogo).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await u.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(backend.quantas('PUT /api/usuarios/7/situacao')).toBe(0)

    await u.click(screen.getByRole('button', { name: 'Inativar' }))
    await u.click(within(screen.getByRole('dialog', { name: 'Inativar maria.souza?' })).getByRole('button', { name: 'Inativar' }))

    expect(await screen.findByText('Usuário maria.souza inativado.')).toBeInTheDocument()
    expect(backend.chamadas.find((c) => c.caminho === '/api/usuarios/7/situacao')?.corpo).toEqual({ situacao: 'Inativo', versao: 3 })
    expect(await screen.findByRole('button', { name: 'Reativar' })).toBeInTheDocument()
  })

  it('versão desatualizada: mostra a mensagem do servidor e recarrega a conta', async () => {
    const backend = backendDoSupervisor()
    renderizar('/administracao/usuarios/7')
    await titulo('maria.souza')
    backend.substituir('PUT /api/usuarios/7/situacao', () =>
      json(409, { title: 'Conflito', status: 409, detail: 'x', erros: [{ campo: null, mensagem: 'Outra pessoa alterou este usuário.' }] }),
    )
    const u = userEvent.setup()
    await u.click(screen.getByRole('button', { name: 'Inativar' }))
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Inativar' }))
    expect(await screen.findByText('Outra pessoa alterou este usuário.')).toBeInTheDocument()
    expect(backend.quantas('GET /api/usuarios/7')).toBe(2)
  })

  it('cadastro oferece só os perfis atribuíveis e mostra o erro do servidor junto ao campo', async () => {
    const backend = backendDoSupervisor()
    backend.substituir('POST /api/usuarios', () =>
      json(409, { title: 'Conflito', status: 409, detail: 'x', erros: [{ campo: 'usuario', mensagem: 'Este nome de usuário já está em uso. Escolha outro.' }] }),
    )
    renderizar('/administracao/usuarios/novo')
    await titulo('Cadastrar usuário')
    const u = userEvent.setup()
    const perfil = await screen.findByLabelText('Perfil')
    expect(within(perfil).getAllByRole('option').map((o) => o.textContent)).toEqual(['Escolha o perfil', 'Operador'])

    await u.type(screen.getByLabelText('Nome completo'), 'Maria Fictícia de Souza')
    await u.type(screen.getByLabelText('Data de nascimento'), '1990-05-03')
    // TJU4: sem "diferente do nome completo"; ficam o uso, os caracteres aceitos e o exemplo.
    expect(screen.getByLabelText('Nome de usuário')).toHaveAccessibleDescription(
      'Usado para entrar no sistema. Letras sem acento, números, ponto, sublinhado ou hífen. Por exemplo: maria.souza',
    )
    await u.type(screen.getByLabelText('Nome de usuário'), 'maria.souza')
    await u.selectOptions(perfil, 'Operador')
    await u.type(screen.getByLabelText('Senha temporária'), 'Temporaria-123')
    await u.click(screen.getByRole('button', { name: 'Cadastrar usuário' }))

    expect(await screen.findByText('Este nome de usuário já está em uso. Escolha outro.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome de usuário')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Senha temporária')).toHaveValue('')
  })
})

// TJU5: "Tentar de novo" só quando repetir pode resolver. Saída: nas listas, "Voltar ao mural"; no detalhe e no
// cadastro, "Voltar à lista".
describe('falha ao carregar', () => {
  const recusaDaApi = (status: number, mensagem: string) => json(status, { title: 'Recusa', status, detail: 'x', erros: [{ campo: null, mensagem }] })
  const alerta = () => within(screen.getByRole('alert'))

  it('403 da própria conta: mensagem do servidor, sem "Tentar de novo", com "Voltar à lista"', async () => {
    const backend = backendDoSupervisor()
    backend.substituir('GET /api/usuarios/3', () => recusaDaApi(403, 'Sua própria conta não é alterada por esta tela. Peça a outro gestor.'))
    renderizar('/administracao/usuarios/3')
    await titulo('Usuário')

    expect(await screen.findByText('Sua própria conta não é alterada por esta tela. Peça a outro gestor.')).toBeInTheDocument()
    expect(alerta().queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    expect(alerta().getByRole('link', { name: 'Voltar à lista' })).toHaveAttribute('href', '/administracao/usuarios')
  })

  it('404 de conta fora das que a pessoa gerencia: sem "Tentar de novo"', async () => {
    const backend = backendDoSupervisor()
    const mensagem = 'Usuário não encontrado entre as contas que você gerencia. Volte à lista e abra de novo.'
    backend.substituir('GET /api/usuarios/9', () => recusaDaApi(404, mensagem))
    renderizar('/administracao/usuarios/9')

    expect(await screen.findByText(mensagem)).toBeInTheDocument()
    expect(alerta().queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    expect(alerta().getByRole('link', { name: 'Voltar à lista' })).toBeInTheDocument()
  })

  it('403 na própria lista: sem "Tentar de novo" e com saída para o mural, não para a lista recusada', async () => {
    const backend = backendDoSupervisor()
    backend.substituir('GET /api/usuarios', () => problema(403, 'Proibido'))
    renderizar('/administracao/usuarios')

    expect(await screen.findByText('Seu usuário não tem permissão para esta ação.')).toBeInTheDocument()
    expect(alerta().queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    expect(alerta().queryByRole('link', { name: 'Voltar à lista' })).not.toBeInTheDocument()
    expect(alerta().getByRole('link', { name: 'Voltar ao mural' })).toHaveAttribute('href', '/')
  })

  it('falha de rede no detalhe: "Tentar de novo" carrega a conta quando a conexão volta', async () => {
    const backend = backendDoSupervisor()
    backend.substituir('GET /api/usuarios/7', () => Promise.reject(new TypeError('Failed to fetch')))
    renderizar('/administracao/usuarios/7')

    expect(await screen.findByText('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.')).toBeInTheDocument()
    expect(alerta().getByRole('link', { name: 'Voltar à lista' })).toBeInTheDocument()
    backend.substituir('GET /api/usuarios/7', () => json(200, conta()))
    await userEvent.setup().click(alerta().getByRole('button', { name: 'Tentar de novo' }))
    expect(await titulo('maria.souza')).toBeInTheDocument()
  })

  it('erro do servidor na lista: "Tentar de novo" continua, com saída para o mural', async () => {
    const backend = backendDoSupervisor()
    backend.substituir('GET /api/usuarios', () => problema(500, 'Erro interno'))
    renderizar('/administracao/usuarios')

    expect(await screen.findByText('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.')).toBeInTheDocument()
    expect(alerta().getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(alerta().getByRole('link', { name: 'Voltar ao mural' })).toHaveAttribute('href', '/')
  })
})

describe('dados pessoais e Ajudante de operador', () => {
  it('cadastro exige nome completo e nascimento antes de chamar a API e envia os dados aparados', async () => {
    const backend = backendDoSupervisor()
    backend.substituir('POST /api/usuarios', (r) => json(201, conta({ ...(r.corpo as object), id: 8, usuario: 'joana.exemplo' })))
    backend.substituir('GET /api/usuarios/8', () => json(200, conta({ id: 8, usuario: 'joana.exemplo' })))
    backend.substituir('GET /api/usuarios/8/eventos', () => json(200, []))
    renderizar('/administracao/usuarios/novo')
    await titulo('Cadastrar usuário')
    await screen.findByLabelText('Perfil') // o formulário abre depois dos perfis atribuíveis
    const u = userEvent.setup()
    // Grupos com legenda; campos de outra pessoa sem autopreenchimento; opcionais marcados no rótulo.
    expect(screen.getByRole('group', { name: 'Dados pessoais' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Acesso' })).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail (opcional)')).toHaveAttribute('autocomplete', 'off')
    expect(screen.getByLabelText('Telefone (opcional)')).toHaveAttribute('type', 'tel')
    expect(screen.getByLabelText('Telefone (opcional)')).toHaveAccessibleDescription(/Com DDD/)
    expect(screen.getByLabelText('Data de nascimento')).toHaveAttribute('type', 'date')

    await u.type(await screen.findByLabelText('Nome de usuário'), 'joana.exemplo')
    await u.selectOptions(screen.getByLabelText('Perfil'), 'Operador')
    await u.type(screen.getByLabelText('Senha temporária'), 'Temporaria-123')
    await u.click(screen.getByRole('button', { name: 'Cadastrar usuário' }))
    expect(screen.getByLabelText('Nome completo')).toHaveFocus()
    expect(screen.getByLabelText('Nome completo')).toHaveAccessibleDescription(/Informe o nome completo/)
    expect(screen.getByText('Informe a data de nascimento.')).toBeInTheDocument()
    expect(backend.quantas('POST /api/usuarios')).toBe(0)

    await u.type(screen.getByLabelText('Nome completo'), '  Joana Exemplo ')
    await u.type(screen.getByLabelText('Data de nascimento'), '1992-11-07')
    await u.type(screen.getByLabelText('Apelido (opcional)'), '   ')
    await u.type(screen.getByLabelText('Telefone (opcional)'), '(11) 91234-5678')
    await u.click(screen.getByRole('button', { name: 'Cadastrar usuário' }))
    await titulo('joana.exemplo')
    expect(backend.chamadas.find((c) => c.metodo === 'POST' && c.caminho === '/api/usuarios')?.corpo).toEqual({
      nomeCompleto: 'Joana Exemplo',
      apelido: '',
      dataNascimento: '1992-11-07',
      email: '',
      telefone: '(11) 91234-5678',
      usuario: 'joana.exemplo',
      perfil: 'Operador',
      senhaTemporaria: 'Temporaria-123',
    })
  })

  it('erro de formato vindo da API aparece no campo e leva o foco a ele', async () => {
    const backend = backendDoSupervisor()
    backend.substituir('POST /api/usuarios', () =>
      json(400, { title: 'Dados inválidos', status: 400, detail: 'x', erros: [{ campo: 'email', mensagem: 'Informe um e-mail válido, como nome@empresa.com.br.' }] }),
    )
    renderizar('/administracao/usuarios/novo')
    await titulo('Cadastrar usuário')
    await screen.findByLabelText('Perfil')
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Nome completo'), 'Joana Exemplo')
    await u.type(screen.getByLabelText('Data de nascimento'), '1992-11-07')
    await u.type(screen.getByLabelText('E-mail (opcional)'), 'joana@exemplo')
    await u.type(await screen.findByLabelText('Nome de usuário'), 'joana.exemplo')
    await u.selectOptions(screen.getByLabelText('Perfil'), 'Operador')
    await u.type(screen.getByLabelText('Senha temporária'), 'Temporaria-123')
    await u.click(screen.getByRole('button', { name: 'Cadastrar usuário' }))
    expect(await screen.findByText('Informe um e-mail válido, como nome@empresa.com.br.')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail (opcional)')).toHaveFocus()
    expect(screen.getByLabelText('E-mail (opcional)')).toHaveAttribute('aria-invalid', 'true')
  })

  it('lista mostra o nome completo ou "Não informado", sem nascimento nem contatos', async () => {
    const backend = backendDoSupervisor()
    backend.substituir('GET /api/usuarios', () =>
      json(200, [
        { ...conta(), dadosPessoais: undefined },
        { ...conta({ id: 9, usuario: 'joana.exemplo', nomeCompleto: 'Joana Exemplo' }), dadosPessoais: undefined },
      ]),
    )
    renderizar('/administracao/usuarios')
    const antiga = (await screen.findByRole('link', { name: 'maria.souza' })).closest('tr')!
    expect(within(antiga).getByText('Não informado')).toBeInTheDocument()
    const nova = screen.getByRole('link', { name: 'joana.exemplo' }).closest('tr')!
    expect(within(nova).getByText('Joana Exemplo')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Nome completo' })).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: /Nascimento|E-mail|Telefone/ })).not.toBeInTheDocument()
  })

  it('conta anterior: "Não informado" no detalhe; salvar só o telefone envia a versão dos dados e não exige nome', async () => {
    const backend = backendDoSupervisor()
    backend.substituir('PUT /api/usuarios/7/dados-pessoais', (r) => {
      const corpo = r.corpo as { telefone: string; versao: number }
      return json(200, conta({ dadosPessoais: { ...SEM_DADOS, telefone: corpo.telefone.replace(/\D/g, ''), versao: 1 } }))
    })
    renderizar('/administracao/usuarios/7')
    await titulo('maria.souza')
    const ficha = screen.getByText('Nome completo', { selector: 'dt' }).closest('dl')!
    expect(within(ficha).getAllByText('Não informado')).toHaveLength(5)
    const secao = screen.getByRole('region', { name: 'Dados pessoais' })
    expect(within(secao).getByLabelText('Nome completo (opcional)')).toBeInTheDocument()
    const u = userEvent.setup()
    await u.type(within(secao).getByLabelText('Telefone (opcional)'), '11 3456-7890')
    await u.click(within(secao).getByRole('button', { name: 'Salvar dados pessoais' }))

    expect(await screen.findByText('Dados pessoais de maria.souza salvos.')).toBeInTheDocument()
    expect(backend.chamadas.find((c) => c.caminho === '/api/usuarios/7/dados-pessoais')?.corpo).toEqual({
      nomeCompleto: '', apelido: '', dataNascimento: '', email: '', telefone: '11 3456-7890', versao: 0,
    })
    expect(await within(screen.getByText('Telefone', { selector: 'dt' }).closest('dl')!).findByText('(11) 3456-7890')).toBeInTheDocument()
    // Nenhuma outra alteração da conta (perfil, situação) foi necessária ou bloqueada.
    expect(screen.getByRole('button', { name: 'Inativar' })).toBeEnabled()
  })

  it('dados informados: a data aparece sem deslocar o dia, e nome e nascimento não podem ser apagados', async () => {
    const backend = backendDoSupervisor()
    const comDados = conta({
      nomeCompleto: 'Maria Fictícia',
      dadosPessoais: { nomeCompleto: 'Maria Fictícia', apelido: 'Mari', dataNascimento: '1990-05-03', email: 'maria@exemplo.com.br', telefone: '11912345678', versao: 2 },
    })
    backend.substituir('GET /api/usuarios/7', () => json(200, comDados))
    backend.substituir('GET /api/usuarios/7/eventos', () =>
      json(200, [{ id: 2, ocorridoEm: '2026-12-02T10:00:00Z', autor: 'supervisor', acao: 'ALTERACAO_DOS_DADOS_PESSOAIS', de: null, para: 'apelido,telefone' }]),
    )
    renderizar('/administracao/usuarios/7')
    await titulo('maria.souza')
    expect(screen.getByText('03/05/1990')).toBeInTheDocument()
    expect(screen.getByText('(11) 91234-5678')).toBeInTheDocument()
    expect(await screen.findByText(/Dados pessoais alterados: apelido, telefone/)).toBeInTheDocument()

    const secao = screen.getByRole('region', { name: 'Dados pessoais' })
    const u = userEvent.setup()
    await u.clear(within(secao).getByLabelText('Nome completo'))
    await u.click(within(secao).getByRole('button', { name: 'Salvar dados pessoais' }))
    expect(within(secao).getByText('Informe o nome completo.')).toBeInTheDocument()
    expect(within(secao).getByLabelText('Nome completo')).toHaveFocus()
    expect(backend.quantas('PUT /api/usuarios/7/dados-pessoais')).toBe(0)
  })

  it('Ajudante vê a Laminação como o Operador, mas não a Administração', async () => {
    const backend = criarBackendFalso({ sessao: AJUDANTE })
    renderizar('/administracao/usuarios')
    expect(await titulo('Acesso negado')).toBeInTheDocument()
    expect(barraDeModulos().getByRole('link', { name: 'Laminação' })).toBeInTheDocument()
    expect(barraDeModulos().queryByRole('link', { name: 'Administração' })).not.toBeInTheDocument()
    expect(backend.rotas().filter((r) => r.includes('/api/usuarios'))).toEqual([])
  })
})

describe('primeiro acesso', () => {
  it('com senha temporária, só a troca de senha aparece; depois da troca, o mural abre com o título em foco', async () => {
    const backend = criarBackendFalso({ sessao: { usuario: 'novo', roles: [], trocaDeSenhaObrigatoria: true, imagem: PADRAO } })
    backend.substituir('POST /api/auth/senha', (r) => {
      const { senhaAtual } = r.corpo as { senhaAtual: string }
      if (senhaAtual !== 'Temporaria-123') {
        return json(400, { title: 'Dados inválidos', status: 400, detail: 'x', erros: [{ campo: 'senhaAtual', mensagem: 'A senha atual não confere. Confira e tente de novo.' }] })
      }
      backend.estado.sessao = { usuario: 'novo', roles: ['Operador'], trocaDeSenhaObrigatoria: false, imagem: PADRAO }
      return json(200, backend.estado.sessao)
    })
    const { roteador } = renderizar('/laminacao/perfis')
    expect(await titulo('Troque sua senha')).toHaveFocus()
    // O mural não aparece (nem é consultado) durante a troca obrigatória.
    expect(backend.rotas().filter((r) => r.includes('/api/mural'))).toEqual([])
    expect(screen.queryByRole('navigation', { name: 'Navegação' })).not.toBeInTheDocument()
    const u = userEvent.setup()

    await u.type(screen.getByLabelText('Senha temporária'), 'errada')
    await u.type(screen.getByLabelText('Nova senha'), 'Nova-senha-123')
    await u.type(screen.getByLabelText('Confirme a nova senha'), 'Nova-senha-124')
    await u.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(screen.getByText(/A confirmação não é igual/)).toBeInTheDocument()
    expect(backend.quantas('POST /api/auth/senha')).toBe(0)

    await u.clear(screen.getByLabelText('Confirme a nova senha'))
    await u.type(screen.getByLabelText('Confirme a nova senha'), 'Nova-senha-123')
    await u.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(await screen.findByText('A senha atual não confere. Confira e tente de novo.')).toBeInTheDocument()
    expect(screen.getByLabelText('Senha temporária')).toHaveFocus()

    await u.type(screen.getByLabelText('Senha temporária'), 'Temporaria-123')
    await u.type(screen.getByLabelText('Nova senha'), 'Nova-senha-123')
    await u.type(screen.getByLabelText('Confirme a nova senha'), 'Nova-senha-123')
    await u.click(screen.getByRole('button', { name: 'Trocar senha' }))

    expect(await titulo('Mural')).toHaveFocus()
    expect(roteador.state.location.pathname).toBe('/')
    expect(screen.getByText('Senha trocada.')).toBeInTheDocument()
  })
})
