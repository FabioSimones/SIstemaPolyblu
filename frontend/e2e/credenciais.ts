/**
 * Senha das contas fictícias usadas nos testes de integração. Vem só da variável POLYLINE_E2E_SENHA, definida pelo
 * ambiente efêmero (e2e/integracao-efemera.ps1), que cria as contas com uma senha aleatória a cada execução.
 * Nenhum arquivo de credenciais é lido.
 */
export function senhaDasContasDeTeste(): string | null {
  return process.env.POLYLINE_E2E_SENHA || null
}
