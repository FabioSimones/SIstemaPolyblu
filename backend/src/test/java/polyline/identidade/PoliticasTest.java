package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;

/**
 * Decisões das políticas confirmadas (RN-45, L-188 e), verificadas sem endpoint. A ligação às rotas de /api/perfis é
 * comprovada em {@code polyline.perfis.PerfisApiTest} (TJ07a).
 */
class PoliticasTest {

	private static boolean permite(AuthorizationManager<Object> politica, Authentication quem) {
		var resultado = politica.authorize(() -> quem, new Object());
		return resultado != null && resultado.isGranted();
	}

	private static Authentication com(Role role) {
		return new TestingAuthenticationToken("u", "x", role.autoridade());
	}

	@ParameterizedTest
	@EnumSource(Role.class)
	void gerenciar_perfis_admin_gerente_e_supervisor_sim_operador_nao(Role role) {
		boolean esperado = List.of(Role.ADMIN, Role.GERENTE, Role.SUPERVISOR).contains(role);
		assertThat(permite(Politicas.gerenciarPerfis(), com(role))).isEqualTo(esperado);
	}

	@ParameterizedTest
	@EnumSource(Role.class)
	void consultar_perfis_as_cinco_roles_inclusive_o_ajudante(Role role) {
		assertThat(permite(Politicas.consultarPerfis(), com(role))).isTrue();
	}

	@ParameterizedTest
	@EnumSource(Role.class)
	void gerenciar_usuarios_admin_gerente_e_supervisor_sim_operador_e_ajudante_nao(Role role) {
		boolean esperado = List.of(Role.ADMIN, Role.GERENTE, Role.SUPERVISOR).contains(role);
		assertThat(permite(Politicas.gerenciarUsuarios(), com(role))).isEqualTo(esperado);
	}

	@ParameterizedTest
	@EnumSource(Role.class)
	void gerenciar_informativos_admin_gerente_e_supervisor_sim_operador_e_ajudante_nao(Role role) {
		boolean esperado = List.of(Role.ADMIN, Role.GERENTE, Role.SUPERVISOR).contains(role);
		assertThat(permite(Politicas.gerenciarInformativos(), com(role))).isEqualTo(esperado);
	}

	@Test
	void ajudante_tem_exatamente_as_permissoes_do_operador_sem_heranca_das_demais() {
		for (AuthorizationManager<Object> politica : List.<AuthorizationManager<Object>>of(Politicas.gerenciarPerfis(),
				Politicas.consultarPerfis(), Politicas.gerenciarUsuarios(), Politicas.gerenciarInformativos())) {
			assertThat(permite(politica, com(Role.AJUDANTE))).isEqualTo(permite(politica, com(Role.OPERADOR)));
		}
	}

	@Test
	void anonimo_e_usuario_sem_role_nao_passam_em_nenhuma_politica() {
		Authentication anonimo = new AnonymousAuthenticationToken("chave", "anonimo", AuthorityUtils.createAuthorityList("ROLE_ANONYMOUS"));
		Authentication semRole = new TestingAuthenticationToken("u", "x");
		for (Authentication quem : Arrays.asList(anonimo, semRole)) {
			assertThat(permite(Politicas.gerenciarPerfis(), quem)).isFalse();
			assertThat(permite(Politicas.consultarPerfis(), quem)).isFalse();
			assertThat(permite(Politicas.gerenciarUsuarios(), quem)).isFalse();
		}
	}
}
