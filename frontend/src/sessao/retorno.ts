/**
 * Endereço para onde voltar depois do login. Só caminhos internos da própria interface; qualquer outra coisa
 * (outro site, "//host", "/\host", esquema, caracteres de controle, a própria tela de entrada) volta ao início.
 */
export function caminhoDeRetornoSeguro(valor: string | null, origem: string = window.location.origin): string {
  if (!valor || !valor.startsWith('/') || valor.startsWith('//') || valor.includes('\\')) return '/'
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(valor)) return '/'
  try {
    const url = new URL(valor, origem)
    if (url.origin !== origem) return '/'
    if (url.pathname === '/entrar') return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}
