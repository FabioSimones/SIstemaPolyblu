package polyline.plataforma.seguranca;

import java.io.IOException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Sessão cuja conta foi inativada ou alterada depois do login deixa de valer já na requisição seguinte: a sessão é
 * invalidada e a requisição segue como anônima (rota protegida responde 401). Requisição sem sessão passa direto, sem
 * criar sessão. Se não for possível conferir (banco fora do ar), responde 503 sem deixar a requisição passar.
 *
 * <p>Não é um bean (o Spring Boot o registraria também fora da cadeia de segurança): é criado pela configuração.
 */
final class FiltroDaSituacaoDaSessao extends OncePerRequestFilter {

	private static final Logger log = LoggerFactory.getLogger(FiltroDaSituacaoDaSessao.class);

	private final VerificacaoDaSessao verificacao;
	private final String corpoIndisponivel;
	private final SecurityContextHolderStrategy contextos = SecurityContextHolder.getContextHolderStrategy();

	FiltroDaSituacaoDaSessao(VerificacaoDaSessao verificacao, String corpoIndisponivel) {
		this.verificacao = verificacao;
		this.corpoIndisponivel = corpoIndisponivel;
	}

	@Override
	protected void doFilterInternal(HttpServletRequest requisicao, HttpServletResponse resposta, FilterChain cadeia)
			throws ServletException, IOException {
		Authentication autenticacao = contextos.getContext().getAuthentication();
		if (autenticacao != null && autenticacao.isAuthenticated() && !(autenticacao instanceof AnonymousAuthenticationToken)) {
			boolean valida;
			try {
				valida = verificacao.valida(autenticacao);
			}
			catch (DataAccessException e) {
				log.error("Falha ao conferir a situação da sessão", e);
				ConfiguracaoSeguranca.escrever(resposta, 503, corpoIndisponivel);
				return;
			}
			if (!valida) {
				contextos.clearContext();
				HttpSession sessao = requisicao.getSession(false);
				if (sessao != null) {
					sessao.invalidate();
				}
			}
		}
		cadeia.doFilter(requisicao, resposta);
	}
}
