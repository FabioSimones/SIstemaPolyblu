package polyline.plataforma.seguranca;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.savedrequest.NullRequestCache;

/**
 * Postura de segurança da fundação: ainda não há autenticação (TJ06), então tudo é negado por padrão.
 *
 * <ul>
 *   <li>Liberado: {@code GET} e {@code HEAD /api/saude}; no perfil {@code dev}, também a documentação OpenAPI/Swagger UI.</li>
 *   <li>Qualquer outra rota, inclusive as que forem criadas depois, responde 401 até ser liberada aqui de forma explícita.</li>
 *   <li>CSRF continua ligado (padrão): requisições que alteram dados sem token respondem 403.</li>
 * </ul>
 */
@Configuration(proxyBeanMethods = false)
class ConfiguracaoSeguranca {

	static final String[] DOCUMENTACAO = { "/v3/api-docs", "/v3/api-docs/**", "/swagger-ui.html", "/swagger-ui/**" };

	// Textos fixos: nada da requisição é ecoado na resposta.
	private static final String NAO_AUTENTICADO = """
			{"type":"about:blank","title":"Não autenticado","status":401,"detail":"Este recurso exige autenticação, que ainda não está disponível nesta versão da API."}""";
	private static final String ACESSO_NEGADO = """
			{"type":"about:blank","title":"Acesso negado","status":403,"detail":"A requisição foi recusada. Alterações exigem autenticação e o token de proteção (CSRF)."}""";

	@Bean
	SecurityFilterChain filtroDeSeguranca(HttpSecurity http, Environment ambiente) throws Exception {
		boolean documentacaoLiberada = ambiente.matchesProfiles("dev");
		http
			.authorizeHttpRequests(regras -> {
				regras.requestMatchers(HttpMethod.GET, "/api/saude").permitAll();
				regras.requestMatchers(HttpMethod.HEAD, "/api/saude").permitAll(); // monitores costumam usar HEAD
				if (documentacaoLiberada) {
					regras.requestMatchers(HttpMethod.GET, DOCUMENTACAO).permitAll();
				}
				regras.anyRequest().denyAll();
			})
			.httpBasic(AbstractHttpConfigurer::disable)
			.formLogin(AbstractHttpConfigurer::disable)
			.logout(AbstractHttpConfigurer::disable)
			// Sem isso, cada 401 anônimo guardaria a requisição e criaria uma sessão (JSESSIONID).
			.requestCache(cache -> cache.requestCache(new NullRequestCache()))
			.exceptionHandling(excecoes -> excecoes
				.authenticationEntryPoint((requisicao, resposta, e) -> escrever(resposta, 401, NAO_AUTENTICADO))
				.accessDeniedHandler((requisicao, resposta, e) -> escrever(resposta, 403, ACESSO_NEGADO)));
		return http.build();
	}

	/**
	 * Nenhum usuário até a TJ06. Este bean também impede o Spring Boot de criar o usuário padrão
	 * com senha gerada e escrita no log.
	 */
	@Bean
	UserDetailsService semUsuarios() {
		return new InMemoryUserDetailsManager();
	}

	private static void escrever(HttpServletResponse resposta, int status, String corpo) throws IOException {
		resposta.setStatus(status);
		resposta.setCharacterEncoding(StandardCharsets.UTF_8.name());
		resposta.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
		resposta.getWriter().write(corpo);
	}
}
