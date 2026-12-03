import type { ChangeEvent } from 'react'
import type { CamposPessoais, DadosPessoais } from '../../api/usuarios'
import { Campo } from '../../componentes/Campo'
import estilos from '../Formularios.module.css'

export const NAO_INFORMADO = 'Não informado'

export type ErrosPessoais = { [campo in keyof CamposPessoais]?: string | undefined }

export const CAMPOS_VAZIOS: CamposPessoais = { nomeCompleto: '', apelido: '', dataNascimento: '', email: '', telefone: '' }

/** Ids dos campos, na ordem da tela (o foco vai ao primeiro com erro). Sem "email"/"tel" puros: o navegador não deve
 * preencher com os dados de quem está cadastrando. */
const IDS: Record<keyof CamposPessoais, string> = {
  nomeCompleto: 'pessoa-nome-completo',
  apelido: 'pessoa-apelido',
  dataNascimento: 'pessoa-nascimento',
  email: 'pessoa-email',
  telefone: 'pessoa-telefone',
}

/** Nomes dos campos como o histórico os registra (sem os valores). */
const NOMES_NO_HISTORICO: Record<string, string> = {
  nome_completo: 'nome completo',
  apelido: 'apelido',
  data_nascimento: 'data de nascimento',
  email: 'e-mail',
  telefone: 'telefone',
}

export const camposDoHistorico = (para: string | null) =>
  (para ?? '').split(',').filter(Boolean).map((c) => NOMES_NO_HISTORICO[c] ?? c).join(', ')

export const camposDe = (dados: DadosPessoais): CamposPessoais => ({
  nomeCompleto: dados.nomeCompleto ?? '',
  apelido: dados.apelido ?? '',
  dataNascimento: dados.dataNascimento ?? '',
  email: dados.email ?? '',
  telefone: dados.telefone ? formatarTelefone(dados.telefone) : '',
})

/** AAAA-MM-DD → DD/MM/AAAA, sem passar por Date (que deslocaria o dia pelo fuso). */
export const formatarData = (data: string | null) => {
  const partes = data?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : NAO_INFORMADO
}

/** Só dígitos → (11) 91234-5678 ou (11) 3456-7890; outros tamanhos (com o 55) ficam como estão. */
export function formatarTelefone(digitos: string) {
  const partes = digitos.match(/^(\d{2})(\d{4,5})(\d{4})$/)
  return partes ? `(${partes[1]}) ${partes[2]}-${partes[3]}` : digitos
}

/** Hoje no fuso da fábrica, no formato do campo de data (para o máximo do nascimento). */
export const hojeNaFabrica = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

/** Valores enviados à API: sem espaços nas pontas (vazio = não informado). */
export const aparados = (c: CamposPessoais): CamposPessoais => ({
  nomeCompleto: c.nomeCompleto.trim(),
  apelido: c.apelido.trim(),
  dataNascimento: c.dataNascimento.trim(),
  email: c.email.trim(),
  telefone: c.telefone.trim(),
})

/** Erros que dá para conferir antes de enviar; os de formato vêm da API, com o mesmo texto. */
export function errosLocais(c: CamposPessoais, obrigatorios: { nomeCompleto: boolean; dataNascimento: boolean }): ErrosPessoais {
  const erros: ErrosPessoais = {}
  if (obrigatorios.nomeCompleto && c.nomeCompleto.trim() === '') erros.nomeCompleto = 'Informe o nome completo.'
  if (obrigatorios.dataNascimento && c.dataNascimento.trim() === '') erros.dataNascimento = 'Informe a data de nascimento.'
  // Data digitada pela metade: o campo devolve vazio, e o que foi digitado se perderia sem aviso.
  const nascimento = document.getElementById(IDS.dataNascimento) as HTMLInputElement | null
  if (nascimento?.validity.badInput) erros.dataNascimento = 'Data de nascimento incompleta: informe dia, mês e ano.'
  return erros
}

/** Leva o foco ao primeiro campo pessoal com erro; devolve se encontrou algum. */
export function focarPrimeiroErro(erros: ErrosPessoais) {
  const primeiro = (Object.keys(IDS) as (keyof CamposPessoais)[]).find((campo) => erros[campo])
  if (!primeiro) return false
  document.getElementById(IDS[primeiro])?.focus()
  return true
}

/**
 * Grupo "Dados pessoais" do cadastro e do detalhe. Os campos são de outra pessoa: autocompletar desligado.
 * `obrigatorios`: nome completo e nascimento sem "(opcional)" (no cadastro novo, ou quando já foram informados).
 * `rotuladoPor`: id de um título que já nomeia o grupo (no detalhe); sem ele, o grupo tem a legenda "Dados pessoais".
 */
export function CamposDadosPessoais({ valores, aoMudar, erros, obrigatorios, rotuladoPor }: {
  valores: CamposPessoais
  aoMudar: (valores: CamposPessoais) => void
  erros: ErrosPessoais
  obrigatorios: { nomeCompleto: boolean; dataNascimento: boolean }
  rotuladoPor?: string
}) {
  const mudar = (campo: keyof CamposPessoais) => (e: ChangeEvent<HTMLInputElement>) => aoMudar({ ...valores, [campo]: e.target.value })
  const rotulo = (texto: string, obrigatorio: boolean) => (obrigatorio ? texto : `${texto} (opcional)`)
  return (
    <fieldset className={estilos.grupo} aria-labelledby={rotuladoPor}>
      {!rotuladoPor && <legend className={estilos.legenda}>Dados pessoais</legend>}
      <Campo id={IDS.nomeCompleto} rotulo={rotulo('Nome completo', obrigatorios.nomeCompleto)} value={valores.nomeCompleto} onChange={mudar('nomeCompleto')}
        erro={erros.nomeCompleto} autoComplete="off" autoCapitalize="words" spellCheck={false} maxLength={150} required={obrigatorios.nomeCompleto} />
      <Campo id={IDS.apelido} rotulo="Apelido (opcional)" value={valores.apelido} onChange={mudar('apelido')} erro={erros.apelido}
        autoComplete="off" spellCheck={false} maxLength={50} descritoPor="pessoa-apelido-dica" />
      <p id="pessoa-apelido-dica" className={estilos.dica}>Como a pessoa prefere ser chamada.</p>
      <Campo id={IDS.dataNascimento} type="date" rotulo={rotulo('Data de nascimento', obrigatorios.dataNascimento)} value={valores.dataNascimento}
        onChange={mudar('dataNascimento')} erro={erros.dataNascimento} autoComplete="off" min="1900-01-01" max={hojeNaFabrica()}
        required={obrigatorios.dataNascimento} />
      <Campo id={IDS.email} type="email" rotulo="E-mail (opcional)" value={valores.email} onChange={mudar('email')} erro={erros.email}
        autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="email" maxLength={254} />
      <Campo id={IDS.telefone} type="tel" rotulo="Telefone (opcional)" value={valores.telefone} onChange={mudar('telefone')}
        erro={erros.telefone} autoComplete="off" inputMode="tel" maxLength={25} descritoPor="pessoa-telefone-dica" />
      <p id="pessoa-telefone-dica" className={estilos.dica}>Com DDD. Por exemplo: (11) 91234-5678</p>
    </fieldset>
  )
}
