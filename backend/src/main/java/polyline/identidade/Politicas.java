package polyline.identidade;

import org.springframework.security.authorization.AuthorityAuthorizationManager;
import org.springframework.security.authorization.AuthorizationManager;

/**
 * Políticas de permissão confirmadas (RN-45, L-188 e). Ainda não estão ligadas a rotas: o recurso de perfis
 * (/api/perfis) só existirá na TJ07a, que fará essa ligação. Até lá, a rota continua negada por padrão.
 *
 * <p>Políticas confirmadas que dependem de recursos inexistentes (OP, conferência, conclusão, anulação) não são
 * declaradas aqui; estão registradas no plano de transição.
 */
public final class Politicas {

	private Politicas() {
	}

	/** Cadastrar e alterar perfis de PVC: Admin, Gerente e Supervisor. */
	public static <T> AuthorizationManager<T> gerenciarPerfis() {
		return AuthorityAuthorizationManager.hasAnyRole(Role.ADMIN.name(), Role.GERENTE.name(), Role.SUPERVISOR.name());
	}

	/** Consultar perfis de PVC: as quatro roles. */
	public static <T> AuthorizationManager<T> consultarPerfis() {
		return AuthorityAuthorizationManager.hasAnyRole(Role.ADMIN.name(), Role.GERENTE.name(), Role.SUPERVISOR.name(),
				Role.OPERADOR.name());
	}
}
