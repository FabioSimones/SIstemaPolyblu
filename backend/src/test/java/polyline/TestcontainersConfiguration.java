package polyline;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/** PostgreSQL descartável, na mesma versão do banco de desenvolvimento, compartilhado por todos os contextos de teste. */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

	static final String IMAGEM = "postgres:18.7";

	static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer(DockerImageName.parse(IMAGEM));

	@Bean
	@ServiceConnection
	PostgreSQLContainer postgres() {
		return POSTGRES;
	}
}
