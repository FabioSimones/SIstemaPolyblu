package polyline.identidade.infra;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import polyline.plataforma.seguranca.VerificacaoDaSessao;

/** Sessão válida: aberta por login desta versão (ContaDaSessao), com a conta ativa e sem alteração desde então. */
@Component
class VerificacaoDaSessaoNoBanco implements VerificacaoDaSessao {

	private final UsuariosJdbc usuarios;

	VerificacaoDaSessaoNoBanco(UsuariosJdbc usuarios) {
		this.usuarios = usuarios;
	}

	@Override
	public boolean valida(Authentication autenticacao) {
		return autenticacao.getPrincipal() instanceof ContaDaSessao conta && usuarios.sessaoValida(conta.id(), conta.versao());
	}
}
