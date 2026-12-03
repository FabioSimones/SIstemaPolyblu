package polyline.perfis.api;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import polyline.identidade.Politicas;
import polyline.plataforma.seguranca.RegrasDeAcesso;

@Configuration(proxyBeanMethods = false)
class RegrasDeAcessoDosPerfis {

	/** Consulta: as cinco roles, inclusive o Ajudante de operador. Cadastro e alteração (dados, status, lados e larguras): Admin, Gerente e Supervisor. */
	@Bean
	RegrasDeAcesso regrasDosPerfis() {
		return regras -> regras.requestMatchers(HttpMethod.GET, "/api/perfis", "/api/perfis/*").access(Politicas.consultarPerfis())
			.requestMatchers(HttpMethod.POST, "/api/perfis", "/api/perfis/*/lados").access(Politicas.gerenciarPerfis())
			.requestMatchers(HttpMethod.PUT, "/api/perfis/*", "/api/perfis/*/status", "/api/perfis/*/lados/*")
			.access(Politicas.gerenciarPerfis());
	}
}
