package polyline.plataforma.openapi;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * Descrição da API para a documentação interativa. A documentação só é publicada no perfil {@code dev}:
 * nos demais perfis o springdoc fica desligado (application.yaml) e a segurança não libera as rotas.
 */
@Configuration(proxyBeanMethods = false)
@Profile("dev")
class ConfiguracaoOpenApi {

	@Bean
	OpenAPI descricaoDaApi() {
		return new OpenAPI().info(new Info()
				.title("Sistema Polyline — API")
				.version("0.0.1 (fundação)")
				.description("Documentação interativa, disponível apenas no ambiente de desenvolvimento. "
						+ "Nesta versão há a verificação de saúde e a autenticação por sessão (ver o grupo Autenticação); "
						+ "os cadastros ainda não existem."));
	}
}
