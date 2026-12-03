package polyline.identidade.aplicacao;

import java.util.EnumSet;
import java.util.Set;

import polyline.identidade.Role;

/**
 * Hierarquia da administração de usuários (decisões do Fábio, 2026-12-01 e 2026-12-02). Vale para cadastro, edição, troca de perfil,
 * inativação, reativação e senha temporária. Não muda as permissões dos módulos (Gerente continua com as mesmas
 * permissões de Supervisor nas funções da Laminação).
 *
 * <ul>
 *   <li>Admin: todos os perfis.</li>
 *   <li>Gerente: Supervisor, Operador e Ajudante de operador.</li>
 *   <li>Supervisor: Operador e Ajudante de operador (inclusive promover Ajudante a Operador).</li>
 *   <li>Operador e Ajudante de operador: nenhum.</li>
 * </ul>
 * Com várias roles, o gestor soma o que cada uma permite, e a conta-alvo só é gerenciável se TODAS as roles dela
 * estiverem nesse conjunto (uma role extra não permite contornar a hierarquia).
 */
public final class Hierarquia {

	private Hierarquia() {
	}

	/** Perfis que o gestor pode atribuir e cujas contas pode gerenciar. */
	public static Set<Role> atribuiveis(Set<Role> gestor) {
		Set<Role> perfis = EnumSet.noneOf(Role.class);
		if (gestor.contains(Role.ADMIN)) {
			perfis.addAll(EnumSet.allOf(Role.class));
		}
		if (gestor.contains(Role.GERENTE)) {
			perfis.addAll(EnumSet.of(Role.SUPERVISOR, Role.OPERADOR, Role.AJUDANTE));
		}
		if (gestor.contains(Role.SUPERVISOR)) {
			perfis.addAll(EnumSet.of(Role.OPERADOR, Role.AJUDANTE));
		}
		return perfis;
	}

	/** O gestor gerencia a conta com estas roles. Conta sem role nenhuma: só o Admin. */
	public static boolean gerencia(Set<Role> gestor, Set<Role> alvo) {
		if (gestor.contains(Role.ADMIN)) {
			return true;
		}
		return !alvo.isEmpty() && atribuiveis(gestor).containsAll(alvo);
	}
}
