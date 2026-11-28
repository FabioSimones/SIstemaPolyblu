package polyline.identidade.api;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import polyline.plataforma.seguranca.RegrasDeAcesso;

@Configuration(proxyBeanMethods = false)
class RegrasDeAcessoDaIdentidade {

	/**
	 * Token CSRF e login não exigem sessão (o login exige o token CSRF, verificado antes pelo filtro).
	 * Consulta do usuário e logout exigem sessão. Nenhuma rota de negócio é liberada aqui.
	 */
	@Bean
	RegrasDeAcesso regrasDaIdentidade() {
		return regras -> regras.requestMatchers(HttpMethod.GET, "/api/auth/csrf").permitAll()
			.requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
			.requestMatchers(HttpMethod.GET, "/api/auth/eu").authenticated()
			.requestMatchers(HttpMethod.POST, "/api/auth/logout").authenticated();
	}
}
