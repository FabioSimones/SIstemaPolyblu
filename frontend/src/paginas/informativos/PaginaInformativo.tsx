import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent, type TextareaHTMLAttributes } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ErroApi } from '../../api/cliente'
import {
  alterarInformativo,
  alterarPublicacao,
  criarInformativo,
  enviarImagemDoInformativo,
  obterInformativo,
  removerImagemDoInformativo,
  type CamposDoInformativo,
  type Informativo,
} from '../../api/informativos'
import { CHAVE_MURAL } from '../../api/mural'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import campo from '../../componentes/Campo.module.css'
import { Confirmacao } from '../../componentes/Confirmacao'
import { notificar } from '../../componentes/Notificacoes'
import { LIMITES_DE_IMAGEM, conferirArquivo, mensagemDoEnvio } from '../conta/imagens'
import formularios from '../Formularios.module.css'
import { Carregando, Titulo } from '../usuarios/comum'
import { formatarData } from '../usuarios/DadosPessoais'
import { CHAVE_INFORMATIVOS, FalhaNaLista, Situacao } from './comum'
import estilos from './Informativos.module.css'

type Valores = { titulo: string; texto: string; inicio: string; termino: string; ordem: string; descricaoDaImagem: string }
type NomeDoCampo = keyof Valores
type Erros = { [c in NomeDoCampo | 'arquivo']?: string | undefined }

/** Ids na ordem da tela: o foco vai ao primeiro campo com erro. */
const IDS: Record<NomeDoCampo, string> = {
  titulo: 'informativo-titulo',
  texto: 'informativo-texto',
  inicio: 'informativo-inicio',
  termino: 'informativo-termino',
  ordem: 'informativo-ordem',
  descricaoDaImagem: 'informativo-descricao-imagem',
}

const VAZIO: Valores = { titulo: '', texto: '', inicio: '', termino: '', ordem: '1', descricaoDaImagem: '' }

const valoresDe = (i: Informativo): Valores => ({
  titulo: i.titulo,
  texto: i.texto,
  inicio: i.inicio,
  termino: i.termino,
  ordem: String(i.ordem),
  descricaoDaImagem: i.descricaoDaImagem ?? '',
})

const paraEnvio = (v: Valores): CamposDoInformativo => ({
  titulo: v.titulo.trim(),
  texto: v.texto.trim(),
  inicio: v.inicio,
  termino: v.termino,
  ordem: Number(v.ordem),
  descricaoDaImagem: v.descricaoDaImagem.trim() || null,
})

/** Data digitada pela metade: o campo devolve vazio, e o que foi digitado se perderia sem aviso. */
const incompleta = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.validity.badInput === true

/** O que dá para conferir antes de enviar; os limites de tamanho ficam no maxLength e no servidor. Datas AAAA-MM-DD
 * comparadas como texto (sem passar por Date, que deslocaria o dia pelo fuso). */
function errosLocais(v: Valores): Erros {
  const e: Erros = {}
  if (v.titulo.trim() === '') e.titulo = 'Informe o título.'
  if (v.texto.trim() === '') e.texto = 'Informe o texto.'
  if (incompleta(IDS.inicio)) e.inicio = 'Data de início incompleta: informe dia, mês e ano.'
  else if (v.inicio === '') e.inicio = 'Informe a data de início.'
  if (incompleta(IDS.termino)) e.termino = 'Data de término incompleta: informe dia, mês e ano.'
  else if (v.termino === '') e.termino = 'Informe a data de término.'
  else if (v.inicio !== '' && v.termino < v.inicio) e.termino = 'O término não pode ser antes do início.'
  const ordem = Number(v.ordem)
  if (!/^\d+$/.test(v.ordem.trim()) || ordem < 1 || ordem > 999) e.ordem = 'Informe a ordem: um número inteiro de 1 a 999.'
  return e
}

/** Erros de campo vindos da API (textos fixos do servidor); vazio se a recusa não aponta campo do formulário. */
function errosDoServidor(erro: unknown): Erros {
  if (!(erro instanceof ErroApi)) return {}
  const e: Erros = {}
  for (const nome of Object.keys(IDS) as NomeDoCampo[]) e[nome] = erro.doCampo(nome)
  return Object.values(e).some(Boolean) ? e : {}
}

function focarPrimeiro(erros: Erros) {
  const primeiro = (Object.keys(IDS) as NomeDoCampo[]).find((c) => erros[c])
  if (primeiro) document.getElementById(IDS[primeiro])?.focus()
  return Boolean(primeiro)
}

/** Recusa que não é de campo: versão desatualizada (409) explicada; as demais, com a mensagem da API. */
function avisarFalha(titulo: string, erro: unknown) {
  const descricao =
    erro instanceof ErroApi && erro.tipo === 'conflito'
      ? 'Outra pessoa alterou este informativo enquanto você trabalhava. A tela mostra agora a versão atual: confira e faça a alteração de novo.'
      : mensagemDoEnvio(erro)
  notificar('informativos', { tipo: 'erro', titulo, descricao })
}

/** Texto longo com rótulo, erro e dica associados, com a aparência do Campo. */
function AreaDeTexto({ id, rotulo, erro, descritoPor, ...resto }: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  id: string
  rotulo: string
  erro?: string | undefined
  descritoPor?: string
}) {
  const descricao = [erro ? `${id}-erro` : null, descritoPor ?? null].filter(Boolean).join(' ') || undefined
  return (
    <div className={campo.campo}>
      <label htmlFor={id} className={campo.rotulo}>
        {rotulo}
      </label>
      {erro && (
        <p id={`${id}-erro`} className={campo.erro}>
          <span className="visualmente-oculto">Erro:</span> {erro}
        </p>
      )}
      <textarea {...resto} id={id} className={`${campo.entrada} ${estilos.areaDeTexto}`} aria-invalid={erro ? true : undefined} aria-describedby={descricao} />
    </div>
  )
}

/** Campos do informativo (cadastro e edição). Confere o que pode antes de enviar e mostra os erros junto aos campos. */
function FormularioDoInformativo({ inicial, rotuloSalvar, salvando, aoSalvar }: {
  inicial: Valores
  rotuloSalvar: string
  salvando: boolean
  aoSalvar: (campos: CamposDoInformativo, mostrarErros: (erros: Erros) => void) => void
}) {
  const [v, setV] = useState(inicial)
  const [erros, setErros] = useState<Erros>({})
  const mudar = (nome: NomeDoCampo) => (e: { target: { value: string } }) => setV((atual) => ({ ...atual, [nome]: e.target.value }))

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (salvando) return
    const novos = errosLocais(v)
    setErros(novos)
    if (focarPrimeiro(novos)) return
    aoSalvar(paraEnvio(v), (doServidor) => {
      setErros(doServidor)
      focarPrimeiro(doServidor)
    })
  }

  return (
    <form className={formularios.formulario} onSubmit={enviar} noValidate>
      <Campo id={IDS.titulo} name="titulo" rotulo="Título" value={v.titulo} onChange={mudar('titulo')} erro={erros.titulo} maxLength={120} autoComplete="off" required />
      <AreaDeTexto id={IDS.texto} name="texto" rotulo="Texto" value={v.texto} onChange={mudar('texto')} erro={erros.texto} maxLength={2000} rows={6}
        descritoPor={`${IDS.texto}-dica`} required />
      <p id={`${IDS.texto}-dica`} className={formularios.dica}>
        Texto simples, até 2000 caracteres. As quebras de linha aparecem no mural como foram digitadas.
      </p>
      <Campo id={IDS.inicio} name="inicio" type="date" rotulo="Início" value={v.inicio} onChange={mudar('inicio')} erro={erros.inicio} required
        descritoPor="informativo-periodo-dica" />
      <Campo id={IDS.termino} name="termino" type="date" rotulo="Término" value={v.termino} onChange={mudar('termino')} erro={erros.termino}
        min={v.inicio || undefined} required descritoPor="informativo-periodo-dica" />
      <p id="informativo-periodo-dica" className={formularios.dica}>
        Publicado, o informativo aparece no mural do primeiro ao último dia, inclusive.
      </p>
      <Campo id={IDS.ordem} name="ordem" type="number" inputMode="numeric" min={1} max={999} step={1} rotulo="Ordem" value={v.ordem}
        onChange={mudar('ordem')} erro={erros.ordem} descritoPor={`${IDS.ordem}-dica`} required />
      <p id={`${IDS.ordem}-dica`} className={formularios.dica}>
        De 1 a 999. No mural, o menor número aparece primeiro.
      </p>
      <Campo id={IDS.descricaoDaImagem} name="descricaoDaImagem" rotulo="Descrição da imagem (opcional)" value={v.descricaoDaImagem}
        onChange={mudar('descricaoDaImagem')} erro={erros.descricaoDaImagem} maxLength={250} autoComplete="off" descritoPor={`${IDS.descricaoDaImagem}-dica`} />
      <p id={`${IDS.descricaoDaImagem}-dica`} className={formularios.dica}>
        Lida por leitores de tela no lugar da imagem. Diga o que ela mostra; deixe em branco se a imagem for só decorativa.
      </p>
      <div className={formularios.acoes}>
        <Botao type="submit" carregando={salvando} textoCarregando="Salvando…">
          {rotuloSalvar}
        </Botao>
      </div>
    </form>
  )
}

/** Cadastro: nasce como rascunho; imagem e publicação ficam na página do informativo, depois de salvo. */
export function PaginaNovoInformativo() {
  const navegar = useNavigate()
  const consultas = useQueryClient()
  const criar = useMutation({ mutationFn: criarInformativo, gcTime: 0 })

  return (
    <div className={formularios.area}>
      <Link to="/administracao/informativos" className={formularios.voltar}>
        ← Informativos
      </Link>
      <Titulo janela="Novo informativo">Novo informativo</Titulo>
      <p className={formularios.texto}>
        O informativo é salvo como rascunho e não aparece no mural. Depois de salvar, você pode adicionar uma imagem e
        publicar.
      </p>
      <FormularioDoInformativo
        inicial={VAZIO}
        rotuloSalvar="Salvar rascunho"
        salvando={criar.isPending}
        aoSalvar={(campos, mostrarErros) =>
          criar.mutate(campos, {
            onSuccess: (novo) => {
              void consultas.invalidateQueries({ queryKey: CHAVE_INFORMATIVOS })
              notificar('informativos', { tipo: 'sucesso', titulo: 'Informativo salvo como rascunho.', descricao: 'Adicione uma imagem, se quiser, e publique quando estiver pronto.' })
              navegar(`/administracao/informativos/${novo.id}`)
            },
            onError: (erro) => {
              const doCampo = errosDoServidor(erro)
              if (Object.keys(doCampo).length > 0) mostrarErros(doCampo)
              else avisarFalha('Não foi possível salvar', erro)
            },
          })
        }
      />
    </div>
  )
}

export function PaginaInformativo() {
  const { id = '' } = useParams()
  const chave = [...CHAVE_INFORMATIVOS, id]
  const consulta = useQuery({ queryKey: chave, queryFn: ({ signal }) => obterInformativo(id, signal) })
  // Recarga depois de conflito: o formulário recomeça com a versão do servidor (gravações próprias não o reiniciam).
  const [recargas, setRecargas] = useState(0)

  if (consulta.isPending) return <Carregando texto="Carregando informativo…" />
  if (consulta.isError) {
    return (
      <div className={formularios.area}>
        <Titulo janela="Informativo">Informativo</Titulo>
        <FalhaNaLista erro={consulta.error} tentando={consulta.isFetching} aoTentar={() => void consulta.refetch()} />
      </div>
    )
  }
  return (
    <DetalheDoInformativo
      key={`${consulta.data.id}-${recargas}`}
      dados={consulta.data}
      chave={chave}
      recarregar={() => void consulta.refetch().then(() => setRecargas((n) => n + 1))}
    />
  )
}

type Acao = 'publicar' | 'retirar' | 'remover-imagem'

function DetalheDoInformativo({ dados, chave, recarregar }: { dados: Informativo; chave: string[]; recarregar: () => void }) {
  const consultas = useQueryClient()
  const refArquivo = useRef<HTMLInputElement>(null)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [erroDoArquivo, setErroDoArquivo] = useState<string>()
  const [confirmar, setConfirmar] = useState<Acao | null>(null)

  /** Operação sobre o informativo: grava a resposta (nova versão), atualiza a lista e o mural e avisa o resultado. */
  function useOperacao<V>(fn: (v: V) => Promise<Informativo>, sucesso: string, aoFalhar?: (erro: unknown, v: V) => boolean) {
    return useMutation({
      gcTime: 0,
      mutationFn: fn,
      onSuccess: (atualizado) => {
        consultas.setQueryData(chave, atualizado)
        void consultas.invalidateQueries({ queryKey: CHAVE_INFORMATIVOS, exact: true })
        void consultas.invalidateQueries({ queryKey: CHAVE_MURAL })
        notificar('informativos', { tipo: 'sucesso', titulo: sucesso })
      },
      onError: (erro, v) => {
        if (aoFalhar?.(erro, v)) return
        avisarFalha('Não foi possível salvar', erro)
        if (erro instanceof ErroApi && (erro.tipo === 'conflito' || erro.tipo === 'nao-encontrado')) recarregar()
      },
      onSettled: () => setConfirmar(null),
    })
  }

  const salvar = useOperacao(
    (v: { campos: CamposDoInformativo; mostrarErros: (e: Erros) => void }) => alterarInformativo(dados.id, v.campos, dados.versao),
    'Alterações salvas.',
    (erro, v) => {
      const doCampo = errosDoServidor(erro)
      if (Object.keys(doCampo).length > 0) v.mostrarErros(doCampo)
      return Object.keys(doCampo).length > 0
    },
  )
  const publicacao = useOperacao((publicado: boolean) => alterarPublicacao(dados.id, publicado, dados.versao),
    dados.publicado ? 'Informativo retirado do mural.' : 'Informativo publicado.')
  const enviarImagem = useOperacao((f: File) => enviarImagemDoInformativo(dados.id, f, dados.versao), 'Imagem enviada.', (erro) => {
    const doCampo = erro instanceof ErroApi ? erro.doCampo('arquivo') : undefined
    if (doCampo) {
      setErroDoArquivo(doCampo)
      document.getElementById('informativo-imagem')?.focus() // por id: a regra de refs não aceita o ref passado ao hook
    }
    return Boolean(doCampo)
  })
  const removerImagem = useOperacao(() => removerImagemDoInformativo(dados.id, dados.versao), 'Imagem removida.')

  function enviarArquivo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviarImagem.isPending) return
    const problema = conferirArquivo(arquivo)
    setErroDoArquivo(problema)
    if (problema || !arquivo) return refArquivo.current?.focus()
    enviarImagem.mutate(arquivo, {
      onSuccess: () => {
        setArquivo(null)
        if (refArquivo.current) refArquivo.current.value = ''
      },
    })
  }

  const periodo = `${formatarData(dados.inicio)} a ${formatarData(dados.termino)}`
  const explicacao: Record<Informativo['situacao'], string> = {
    Rascunho: 'Rascunho: não aparece no mural. Publique para que apareça no período definido.',
    Agendado: `Publicado: aparece no mural a partir de ${formatarData(dados.inicio)}.`,
    Vigente: `Publicado: aparece no mural até ${formatarData(dados.termino)}.`,
    Encerrado: 'O período terminou: o informativo não aparece mais no mural.',
  }

  return (
    <div className={formularios.area}>
      <Link to="/administracao/informativos" className={formularios.voltar}>
        ← Informativos
      </Link>
      <Titulo janela="Editar informativo">{dados.titulo}</Titulo>
      <dl className={formularios.dados}>
        <dt>Situação</dt>
        <dd>
          <Situacao valor={dados.situacao} />
        </dd>
        <dt>Período</dt>
        <dd>{periodo}</dd>
      </dl>

      <section className={formularios.secao} aria-labelledby="titulo-conteudo">
        <h2 id="titulo-conteudo" className={formularios.subtitulo}>
          Conteúdo
        </h2>
        <FormularioDoInformativo
          inicial={valoresDe(dados)}
          rotuloSalvar="Salvar alterações"
          salvando={salvar.isPending}
          aoSalvar={(campos, mostrarErros) => salvar.mutate({ campos, mostrarErros })}
        />
      </section>

      <section className={formularios.secao} aria-labelledby="titulo-imagem">
        <h2 id="titulo-imagem" className={formularios.subtitulo}>
          Imagem
        </h2>
        {dados.imagem ? (
          <figure className={formularios.grupo}>
            <img className={estilos.previa} src={dados.imagem} alt={dados.descricaoDaImagem ?? ''} />
            <figcaption className={formularios.dica}>Prévia da imagem atual, como aparece no mural.</figcaption>
          </figure>
        ) : (
          <p className={formularios.dica}>Sem imagem. A imagem é opcional.</p>
        )}
        <form className={formularios.formulario} onSubmit={enviarArquivo} noValidate>
          <Campo ref={refArquivo} id="informativo-imagem" name="arquivo" type="file" accept="image/jpeg,image/png"
            rotulo={dados.imagem ? 'Nova imagem (JPEG ou PNG)' : 'Imagem (JPEG ou PNG)'} erro={erroDoArquivo} descritoPor="informativo-imagem-dica"
            onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          <p id="informativo-imagem-dica" className={formularios.dica}>
            {LIMITES_DE_IMAGEM} Imagens grandes são reduzidas para caber em 1600 × 1600 px, sem recorte.
          </p>
          <div className={formularios.acoes}>
            <Botao type="submit" variante="secundario" carregando={enviarImagem.isPending} textoCarregando="Enviando…">
              {dados.imagem ? 'Trocar imagem' : 'Enviar imagem'}
            </Botao>
            {dados.imagem && (
              <Botao type="button" variante="secundario" onClick={() => setConfirmar('remover-imagem')}>
                Remover imagem
              </Botao>
            )}
          </div>
        </form>
      </section>

      <section className={formularios.secao} aria-labelledby="titulo-publicacao">
        <h2 id="titulo-publicacao" className={formularios.subtitulo}>
          Publicação
        </h2>
        <p className={formularios.dica}>{explicacao[dados.situacao]}</p>
        <div className={formularios.acoes}>
          <Botao type="button" variante="secundario" onClick={() => setConfirmar(dados.publicado ? 'retirar' : 'publicar')}>
            {dados.publicado ? 'Retirar do mural' : 'Publicar'}
          </Botao>
        </div>
      </section>

      <Confirmacao
        aberta={confirmar !== null}
        titulo={confirmar === 'publicar' ? 'Publicar este informativo?' : confirmar === 'retirar' ? 'Retirar este informativo do mural?' : 'Remover a imagem deste informativo?'}
        rotuloConfirmar={confirmar === 'publicar' ? 'Publicar' : confirmar === 'retirar' ? 'Retirar do mural' : 'Remover imagem'}
        textoConfirmando={confirmar === 'publicar' ? 'Publicando…' : confirmar === 'retirar' ? 'Retirando…' : 'Removendo…'}
        confirmando={publicacao.isPending || removerImagem.isPending}
        aoCancelar={() => setConfirmar(null)}
        aoConfirmar={() => (confirmar === 'remover-imagem' ? removerImagem.mutate(undefined) : publicacao.mutate(confirmar === 'publicar'))}
      >
        {confirmar === 'publicar' && (
          <>
            <p>O informativo aparece no mural para todos os usuários de {periodo}.</p>
            <p>É publicada a versão salva: salve antes as alterações que ainda estão no formulário.</p>
          </>
        )}
        {confirmar === 'retirar' && <p>O informativo deixa de aparecer no mural. Ele continua guardado aqui e pode ser publicado de novo.</p>}
        {confirmar === 'remover-imagem' && <p>A imagem é apagada. O informativo continua, sem imagem.</p>}
      </Confirmacao>
    </div>
  )
}
