package polyline.identidade;

import org.springframework.security.authorization.AuthorityAuthorizationManager;
import org.springframework.security.authorization.AuthorizationManager;

/**
 * Políticas de permissão confirmadas (RN-45, L-188 e), ligadas às rotas de /api/perfis pelo módulo de perfis
 * (TJ07a) e às de /api/usuarios pela identidade.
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

	/**
	 * Consultar perfis de PVC: Admin, Gerente, Supervisor, Operador e Ajudante de operador (o Ajudante tem as mesmas
	 * consultas da Laminação que o Operador; decisão de 2026-12-02).
	 */
	public static <T> AuthorizationManager<T> consultarPerfis() {
		return AuthorityAuthorizationManager.hasAnyRole(Role.ADMIN.name(), Role.GERENTE.name(), Role.SUPERVISOR.name(),
				Role.OPERADOR.name(), Role.AJUDANTE.name());
	}

	/**
	 * Entrar na administração de usuários: Admin, Gerente e Supervisor. Quais contas e perfis cada um gerencia é a
	 * hierarquia do serviço de usuários; ela não muda as permissões dos módulos.
	 */
	public static <T> AuthorizationManager<T> gerenciarUsuarios() {
		return AuthorityAuthorizationManager.hasAnyRole(Role.ADMIN.name(), Role.GERENTE.name(), Role.SUPERVISOR.name());
	}
}
