package polyline.saude;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import polyline.plataforma.seguranca.RegrasDeAcesso;

@Configuration(proxyBeanMethods = false)
class RegrasDeAcessoDaSaude {

	/** A verificação de saúde é pública (GET e HEAD, usado por monitores). */
	@Bean
	RegrasDeAcesso regrasDaSaude() {
		return regras -> regras.requestMatchers(HttpMethod.GET, "/api/saude").permitAll()
			.requestMatchers(HttpMethod.HEAD, "/api/saude").permitAll();
	}
}
