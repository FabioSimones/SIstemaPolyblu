package polyline.plataforma.seguranca;

import org.springframework.security.authentication.AccountExpiredException;
import org.springframework.security.authentication.CredentialsExpiredException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsChecker;

/**
 * Situação da conta (inativa, expirada) verificada só DEPOIS da comparação da senha. Se fosse antes (padrão do
 * Spring), a recusa sairia mais rápida que a de uma senha errada e revelaria, pelo tempo de resposta, que a conta
 * existe. O bloqueio temporário por tentativas é tratado antes, no serviço de autenticação.
 */
final class VerificacaoDaSituacaoDaConta implements UserDetailsChecker {

	@Override
	public void check(UserDetails usuario) {
		if (!usuario.isAccountNonLocked()) {
			throw new LockedException("Conta bloqueada");
		}
		if (!usuario.isEnabled()) {
			throw new DisabledException("Conta inativa");
		}
		if (!usuario.isAccountNonExpired()) {
			throw new AccountExpiredException("Conta expirada");
		}
		if (!usuario.isCredentialsNonExpired()) {
			throw new CredentialsExpiredException("Senha expirada");
		}
	}
}
