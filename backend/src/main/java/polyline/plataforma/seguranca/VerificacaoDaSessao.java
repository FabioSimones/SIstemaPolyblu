package polyline.plataforma.seguranca;

import org.springframework.security.core.Authentication;

/**
 * Confere, a cada requisição, se a autenticação guardada na sessão continua valendo (por exemplo, a conta não foi
 * inativada nem alterada depois do login). Implementada pelo módulo de identidade; obrigatória: sem ela a aplicação não
 * sobe.
 */
@FunctionalInterface
public interface VerificacaoDaSessao {

	boolean valida(Authentication autenticacao);
}
