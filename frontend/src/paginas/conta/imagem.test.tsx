import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { avatarPorId } from '../../componentes/avatares'
import { SUPERVISOR, criarBackendFalso, json } from '../../testes/backendFalso'
import { renderizar } from '../../testes/renderizar'

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
})

const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome })
const cabecalho = () => document.querySelector<HTMLElement>('[data-cabecalho]')!
const recusa = (status: number, campo: string, mensagem: string) =>
  json(status, { title: 'Dados inválidos', status, detail: 'x', erros: [{ campo, mensagem }] })
const arquivo = (nome: string, tipo: string, bytes = 10) => new File([new Uint8Array(bytes)], nome, { type: tipo })

describe('imagem do perfil', () => {
  it('abre pelo controle de conta e escolhe um avatar: PUT com CSRF, sessão e cabeçalho atualizados', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    backend.gravarCookieCsrf('token-7')
    backend.estado.csrf = 'token-7'
    backend.substituir('PUT /api/conta/imagem/avatar', (r) => json(200, { tipo: 'avatar', avatar: (r.corpo as { avatar: string }).avatar }))
    const { roteador } = renderizar('/')
    await titulo('Mural')
    const u = userEvent.setup()

    await u.click(screen.getByRole('button', { name: 'Conta de supervisor' }))
    await u.click(screen.getByRole('link', { name: 'Imagem do perfil' }))
    expect(await titulo('Imagem do perfil')).toHaveFocus()
    expect(roteador.state.location.pathname).toBe('/conta/imagem')
    expect(document.title).toBe('Imagem do perfil — Polyline')
    expect(screen.getByRole('button', { name: 'Conta de supervisor' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText(/não encerra suas sessões/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remover imagem' })).not.toBeInTheDocument() // já é a padrão

    const grupo = screen.getByRole('group', { name: 'Escolha um avatar' })
    expect(within(grupo).getAllByRole('radio')).toHaveLength(8)
    await u.click(screen.getByRole('button', { name: 'Usar este avatar' }))
    expect(await screen.findByText('Escolha um dos avatares.')).toBeInTheDocument()
    expect(backend.quantas('PUT /api/conta/imagem/avatar')).toBe(0)

    await u.click(within(grupo).getByRole('radio', { name: 'Bobina' }))
    await u.click(screen.getByRole('button', { name: 'Usar este avatar' }))

    expect(await screen.findByText('Avatar escolhido.')).toBeInTheDocument()
    expect(screen.getByText('A nova imagem já aparece no controle da conta e no mural.')).toBeInTheDocument()
    expect(within(grupo).getByRole('radio', { name: 'Bobina' })).toBeChecked()
    expect(within(grupo).getByRole('radio', { name: 'Bobina' })).toHaveAccessibleDescription('Em uso')
    const envio = backend.chamadas.find((c) => c.caminho === '/api/conta/imagem/avatar')!
    expect(envio.corpo).toEqual({ avatar: 'avatar-02' })
    expect(envio.cabecalhos.get('X-XSRF-TOKEN')).toBe('token-7')
    expect(cabecalho().querySelector('button img')).toHaveAttribute('src', avatarPorId('avatar-02')!.url)
    expect(screen.getByText('Avatar “Bobina”.')).toBeInTheDocument()
  }, 15_000) // navegação completa e oito opções no jsdom

  it('foto: confere tipo e tamanho antes de enviar; envia multipart; mostra o erro do servidor (400 e 413) no campo', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/conta/imagem')
    await titulo('Imagem do perfil')
    const u = userEvent.setup({ applyAccept: false })
    const campo = screen.getByLabelText('Foto (JPEG ou PNG)')
    const enviar = screen.getByRole('button', { name: 'Enviar foto' })

    await u.upload(campo, arquivo('notas.txt', 'text/plain'))
    await u.click(enviar)
    expect(screen.getByText('Escolha uma imagem em JPEG ou PNG.')).toBeInTheDocument()
    expect(campo).toHaveFocus()
    expect(campo).toHaveAccessibleDescription(/Escolha uma imagem em JPEG ou PNG\..*JPEG ou PNG, até 5 MB, de 128 a 8000 px por lado/)

    await u.upload(campo, arquivo('grande.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1))
    await u.click(enviar)
    expect(screen.getByText('O arquivo passa de 5 MB. Escolha uma imagem menor.')).toBeInTheDocument()
    expect(backend.quantas('POST /api/conta/imagem/foto')).toBe(0)

    backend.substituir('POST /api/conta/imagem/foto', () => recusa(400, 'arquivo', 'A imagem precisa ter pelo menos 128 px de cada lado.'))
    await u.upload(campo, arquivo('pequena.png', 'image/png'))
    await u.click(enviar)
    expect(await screen.findByText('A imagem precisa ter pelo menos 128 px de cada lado.')).toBeInTheDocument()
    const envio = backend.chamadas.find((c) => c.caminho === '/api/conta/imagem/foto')!
    expect(envio.corpo).toBeInstanceOf(FormData)
    expect((envio.corpo as FormData).get('arquivo')).toHaveProperty('name', 'pequena.png')
    expect(envio.cabecalhos.get('Content-Type')).toBeNull() // o navegador define o separador do multipart
    expect(envio.cabecalhos.get('X-XSRF-TOKEN')).toBeTruthy()

    backend.substituir('POST /api/conta/imagem/foto', () => recusa(413, 'arquivo', 'O arquivo passa de 5 MB.'))
    await u.click(enviar)
    expect(await screen.findByText('O arquivo passa de 5 MB.')).toBeInTheDocument()

    backend.substituir('POST /api/conta/imagem/foto', () => json(200, { tipo: 'foto', url: '/api/fotos/novo' }))
    await u.click(enviar)
    expect(await screen.findByText('Foto enviada.')).toBeInTheDocument()
    expect(screen.getByText('Foto enviada por você.')).toBeInTheDocument()
    expect(cabecalho().querySelector('button img')).toHaveAttribute('src', '/api/fotos/novo')
  }, 15_000) // vários envios no jsdom

  it('remover pede confirmação, avisa que a foto é apagada e volta à imagem padrão', async () => {
    const backend = criarBackendFalso({ sessao: { ...SUPERVISOR, imagem: { tipo: 'foto', url: '/api/fotos/atual' } } })
    backend.substituir('DELETE /api/conta/imagem', () => json(200, { tipo: 'padrao' }))
    renderizar('/conta/imagem')
    await titulo('Imagem do perfil')
    const u = userEvent.setup()

    await u.click(screen.getByRole('button', { name: 'Remover imagem' }))
    const confirmacao = screen.getByRole('dialog', { name: 'Remover a imagem do perfil?' })
    expect(confirmacao).toHaveTextContent('A foto enviada é apagada do sistema.')
    await u.click(within(confirmacao).getByRole('button', { name: 'Cancelar' }))
    expect(backend.quantas('DELETE /api/conta/imagem')).toBe(0)

    await u.click(screen.getByRole('button', { name: 'Remover imagem' }))
    await u.click(within(screen.getByRole('dialog', { name: 'Remover a imagem do perfil?' })).getByRole('button', { name: 'Remover imagem' }))

    expect(await screen.findByText('Imagem removida.')).toBeInTheDocument()
    // TJU7: a remoção diz para onde a conta voltou, sem o complemento de avatar e foto.
    expect(screen.getByText('Sua conta voltou à imagem padrão.')).toBeInTheDocument()
    expect(screen.queryByText('A nova imagem já aparece no controle da conta e no mural.')).not.toBeInTheDocument()
    expect(backend.quantas('DELETE /api/conta/imagem')).toBe(1)
    expect(screen.getByText('Imagem padrão: a inicial do seu nome de usuário.')).toBeInTheDocument()
    expect(cabecalho().querySelector('button img')).toBeNull()
    expect(screen.getByRole('button', { name: 'Conta de supervisor' })).toHaveTextContent('S')
  })

  it('avatar em uso × escolha pendente; depois da foto, nenhum avatar fica marcado nem "Em uso"', async () => {
    const backend = criarBackendFalso({ sessao: { ...SUPERVISOR, imagem: { tipo: 'avatar', avatar: 'avatar-02' } } })
    backend.substituir('POST /api/conta/imagem/foto', () => json(200, { tipo: 'foto', url: '/api/fotos/nova' }))
    renderizar('/conta/imagem')
    await titulo('Imagem do perfil')
    const u = userEvent.setup()
    const grupo = within(screen.getByRole('group', { name: 'Escolha um avatar' }))
    const radio = (nome: string) => grupo.getByRole('radio', { name: nome })
    const pendente = () => screen.getAllByRole('status').find((s) => s.textContent?.includes('ainda não está em uso'))

    // Ao abrir: o avatar em uso marcado e identificado em texto; nada pendente.
    expect(radio('Bobina')).toBeChecked()
    expect(radio('Bobina')).toHaveAccessibleDescription('Em uso')
    expect(pendente()).toBeUndefined()

    // Escolha ainda não aplicada: outra opção marcada, a em uso continua identificada e a pendência é dita.
    await u.click(radio('Forro em réguas'))
    expect(radio('Forro em réguas')).toBeChecked()
    expect(radio('Forro em réguas')).not.toHaveAccessibleDescription()
    expect(radio('Bobina')).not.toBeChecked()
    expect(radio('Bobina')).toHaveAccessibleDescription('Em uso')
    expect(pendente()).toHaveTextContent('“Forro em réguas” ainda não está em uso. Para aplicar, use “Usar este avatar”.')

    // Foto enviada: nenhum avatar marcado, nenhum "Em uso", nenhuma pendência.
    await u.upload(screen.getByLabelText('Foto (JPEG ou PNG)'), arquivo('rosto.png', 'image/png'))
    await u.click(screen.getByRole('button', { name: 'Enviar foto' }))
    expect(await screen.findByText('Foto enviada.')).toBeInTheDocument()
    expect(screen.getByText('A nova imagem já aparece no controle da conta e no mural.')).toBeInTheDocument()
    expect(grupo.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toEqual([])
    expect(screen.queryByText('Em uso')).not.toBeInTheDocument()
    expect(pendente()).toBeUndefined()
  })

  it('foto que não carrega cai para a imagem padrão; 503 explica que o servidor está ocupado', async () => {
    const backend = criarBackendFalso({ sessao: { ...SUPERVISOR, imagem: { tipo: 'foto', url: '/api/fotos/sumiu' } } })
    backend.substituir('PUT /api/conta/imagem/avatar', () => json(503, { title: 'Serviço indisponível', status: 503, detail: 'x' }))
    renderizar('/conta/imagem')
    await titulo('Imagem do perfil')

    const img = cabecalho().querySelector('button img')!
    fireEvent.error(img)
    expect(cabecalho().querySelector('button img')).toBeNull()
    expect(screen.getByRole('button', { name: 'Conta de supervisor' })).toHaveTextContent('S')

    const u = userEvent.setup()
    await u.click(screen.getByRole('radio', { name: 'Linha de cota' }))
    await u.click(screen.getByRole('button', { name: 'Usar este avatar' }))
    expect(await screen.findByText(/O servidor está ocupado processando outras imagens/)).toBeInTheDocument()
  })
})
