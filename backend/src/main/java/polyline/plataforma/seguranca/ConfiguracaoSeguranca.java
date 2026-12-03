package polyline.plataforma.seguranca;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.DelegatingPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.savedrequest.NullRequestCache;

/**
 * Cadeia de segurança da API.
 *
 * <ul>
 *   <li>Autenticação por sessão (cookie HttpOnly) e proteção CSRF no padrão de SPA: token no cookie
 *       {@code XSRF-TOKEN} (legível pelo cliente), devolvido no cabeçalho {@code X-XSRF-TOKEN}.</li>
 *   <li>Cada módulo publica suas {@link RegrasDeAcesso}; no perfil {@code dev}, a documentação OpenAPI/Swagger UI
 *       também é liberada. Todo o resto é negado ({@code denyAll}), inclusive rotas criadas depois.</li>
 *   <li>401 = sem sessão válida; 403 = sessão sem permissão ou token CSRF ausente/inválido (títulos distintos).</li>
 * </ul>
 */
@Configuration(proxyBeanMethods = false)
class ConfiguracaoSeguranca {

	static final String[] DOCUMENTACAO = { "/v3/api-docs", "/v3/api-docs/**", "/swagger-ui.html", "/swagger-ui/**" };

	// Textos fixos: nada da requisição é ecoado na resposta.
	private static final String NAO_AUTENTICADO = """
			{"type":"about:blank","title":"Não autenticado","status":401,"detail":"Este recurso exige uma sessão válida. Entre pelo POST /api/auth/login."}""";
	private static final String ACESSO_NEGADO = """
			{"type":"about:blank","title":"Acesso negado","status":403,"detail":"Seu usuário não tem permissão para este recurso."}""";
	private static final String CSRF_INVALIDO = """
			{"type":"about:blank","title":"Token CSRF ausente ou inválido","status":403,"detail":"Obtenha o token em GET /api/auth/csrf e envie-o no cabeçalho X-XSRF-TOKEN."}""";
	private static final String INDISPONIVEL = """
			{"type":"about:blank","title":"Serviço indisponível","status":503,"detail":"Não foi possível conferir sua sessão agora. Tente de novo em instantes."}""";

	@Bean
	SecurityFilterChain filtroDeSeguranca(HttpSecurity http, Environment ambiente, ObjectProvider<RegrasDeAcesso> regrasDosModulos,
			SecurityContextRepository repositorioDeContexto, CsrfTokenRepository repositorioCsrf, VerificacaoDaSessao verificacaoDaSessao)
			throws Exception {
		boolean documentacaoLiberada = ambiente.matchesProfiles("dev");
		http
			.securityContext(contexto -> contexto.securityContextRepository(repositorioDeContexto))
			// Conta inativada ou alterada depois do login: a sessão deixa de valer já na requisição seguinte.
			.addFilterAfter(new FiltroDaSituacaoDaSessao(verificacaoDaSessao, INDISPONIVEL), SecurityContextHolderFilter.class)
			// spa(): tratamento do token para SPA; o repositório é trocado pelo nosso (cookie SameSite=Strict).
			.csrf(csrf -> csrf.spa().csrfTokenRepository(repositorioCsrf))
			.authorizeHttpRequests(regras -> {
				regrasDosModulos.orderedStream().forEach(r -> r.aplicar(regras));
				if (documentacaoLiberada) {
					regras.requestMatchers(HttpMethod.GET, DOCUMENTACAO).permitAll();
				}
				regras.anyRequest().denyAll();
			})
			.httpBasic(AbstractHttpConfigurer::disable)
			.formLogin(AbstractHttpConfigurer::disable)
			// O logout é feito pelo endpoint POST /api/auth/logout (documentado no OpenAPI).
			.logout(AbstractHttpConfigurer::disable)
			// Sem isso, cada 401 anônimo guardaria a requisição e criaria uma sessão.
			.requestCache(cache -> cache.requestCache(new NullRequestCache()))
			.exceptionHandling(excecoes -> excecoes
				.authenticationEntryPoint((requisicao, resposta, e) -> escrever(resposta, 401, NAO_AUTENTICADO))
				.accessDeniedHandler((requisicao, resposta, e) ->
						escrever(resposta, 403, e instanceof CsrfException ? CSRF_INVALIDO : ACESSO_NEGADO)));
		return http.build();
	}

	/** O mesmo repositório é usado pelo filtro e pelo login (POST /api/auth/login). */
	@Bean
	SecurityContextRepository repositorioDeContexto() {
		return new HttpSessionSecurityContextRepository();
	}

	/** Cookie do token CSRF: SameSite=Strict e Secure como o cookie de sessão (fora do dev, sempre Secure). */
	@Bean
	CsrfTokenRepository repositorioCsrf(@Value("${server.servlet.session.cookie.secure:true}") boolean seguro) {
		CookieCsrfTokenRepository repositorio = CookieCsrfTokenRepository.withHttpOnlyFalse();
		repositorio.setCookieCustomizer(cookie -> cookie.sameSite("Strict").path("/").secure(seguro));
		return repositorio;
	}

	/**
	 * Só BCrypt, guardado com o prefixo {bcrypt} (o mesmo formato do padrão do Spring, permitindo migrar de
	 * algoritmo no futuro). Hashes de algoritmos fracos ({noop}, {MD5}...) não são aceitos.
	 */
	@Bean
	PasswordEncoder codificadorDeSenhas() {
		return new DelegatingPasswordEncoder("bcrypt", Map.of("bcrypt", new BCryptPasswordEncoder()));
	}

	@Bean
	AuthenticationManager autenticador(UserDetailsService usuarios, PasswordEncoder codificador) {
		DaoAuthenticationProvider provedor = new DaoAuthenticationProvider(usuarios);
		provedor.setPasswordEncoder(codificador);
		provedor.setPreAuthenticationChecks(usuario -> { });
		provedor.setPostAuthenticationChecks(new VerificacaoDaSituacaoDaConta());
		return new ProviderManager(provedor);
	}

	static void escrever(HttpServletResponse resposta, int status, String corpo) throws IOException {
		resposta.setStatus(status);
		resposta.setCharacterEncoding(StandardCharsets.UTF_8.name());
		resposta.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
		resposta.getWriter().write(corpo);
	}
}
