package polyline;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;

import javax.sql.DataSource;

import io.swagger.v3.oas.models.OpenAPI;
import org.junit.jupiter.api.Test;
import org.springdoc.webmvc.api.OpenApiWebMvcResource;
import org.springframework.context.ApplicationContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import polyline.identidade.infra.UsuariosJdbc;

@TesteDeIntegracao
class InicializacaoTest {

	@Autowired
	DataSource dataSource;

	@Autowired
	UserDetailsService usuarios;

	@Test
	void aplicacao_inicia_contra_o_banco_descartavel_e_nunca_contra_os_bancos_locais() throws Exception {
		try (Connection conexao = dataSource.getConnection()) {
			// A conexão tem de ser a do container do Testcontainers (nunca o banco de dev nem o da T01).
			String esperado = "jdbc:postgresql://" + TestcontainersConfiguration.POSTGRES.getHost() + ":"
					+ TestcontainersConfiguration.POSTGRES.getFirstMappedPort() + "/";
			assertThat(conexao.getMetaData().getURL()).startsWith(esperado);
			assertThat(conexao.getMetaData().getDatabaseProductVersion()).startsWith("18.7");
		}
	}

	@Test
	void documentacao_interativa_nem_existe_fora_do_perfil_dev(@Autowired ApplicationContext contexto) {
		// Além de a segurança negar as rotas, o springdoc fica desligado (application.yaml).
		assertThat(contexto.getBeanNamesForType(OpenApiWebMvcResource.class)).isEmpty();
		assertThat(contexto.getBeanNamesForType(OpenAPI.class)).isEmpty();
	}

	@Test
	void usuarios_vem_do_banco_e_nao_existe_usuario_padrao_com_senha_gerada() {
		// Com o UserDetailsService próprio, o Spring Boot não cria o usuário "user" com senha no log.
		assertThat(usuarios).isInstanceOf(UsuariosJdbc.class);
		assertThatThrownBy(() -> usuarios.loadUserByUsername("user")).isInstanceOf(UsernameNotFoundException.class);
	}
}
