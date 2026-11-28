package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Optional;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import polyline.TestcontainersConfiguration;
import polyline.identidade.infra.UsuariosJdbc;

/**
 * Fluxo completo por HTTP real (Tomcat), onde cookies, atributos de cookie e troca do identificador de sessão
 * existem de verdade (o MockMvc não os reproduz). O cookie de sessão fica sem "Secure" aqui só porque o teste usa
 * http; o padrão (Secure) é verificado no teste de configuração.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = "server.servlet.session.cookie.secure=false")
@Import(TestcontainersConfiguration.class)
@ActiveProfiles("teste")
class AutenticacaoHttpTest {

	@LocalServerPort
	int porta;

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	private final HttpClient http = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER).build();

	private HttpResponse<String> enviar(String metodo, String caminho, String corpo, String... cabecalhos) throws Exception {
		HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + porta + caminho))
			.method(metodo, corpo == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(corpo));
		if (corpo != null) {
			b.header("Content-Type", "application/json");
		}
		if (cabecalhos.length > 0) {
			b.headers(cabecalhos);
		}
		return http.send(b.build(), HttpResponse.BodyHandlers.ofString());
	}

	private static Optional<String> setCookie(HttpResponse<?> r, String nome) {
		return r.headers().allValues("Set-Cookie").stream().filter(c -> c.startsWith(nome + "=")).reduce((a, b) -> b);
	}

	/** Cookie apagado: valor vazio e expiração imediata (Max-Age=0 ou data no passado, conforme o servidor). */
	private static void apagado(String setCookie) {
		assertThat(valor(setCookie)).isEmpty();
		assertThat(setCookie.contains("Max-Age=0") || setCookie.contains("Expires=Thu, 01 Jan 1970")).as(setCookie).isTrue();
	}

	private static String valor(String setCookie) {
		return setCookie.substring(setCookie.indexOf('=') + 1, setCookie.indexOf(';'));
	}

	@Test
	void fluxo_csrf_login_eu_logout_com_cookies_reais() throws Exception {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, Role.SUPERVISOR);

		// 1. Token CSRF: cookie legível pelo cliente, SameSite=Strict, sem sessão.
		HttpResponse<String> csrf = enviar("GET", "/api/auth/csrf", null);
		assertThat(csrf.statusCode()).isEqualTo(200);
		String cookieCsrf = setCookie(csrf, "XSRF-TOKEN").orElseThrow();
		assertThat(cookieCsrf).contains("SameSite=Strict").doesNotContain("HttpOnly");
		assertThat(setCookie(csrf, "POLYLINE_SESSAO")).isEmpty();
		String token = valor(cookieCsrf);
		assertThat(token).isEqualTo(JsonPath.read(csrf.body(), "$.token"));

		// 2. Login: sessão em cookie HttpOnly e SameSite=Strict; novo token CSRF emitido.
		HttpResponse<String> login = enviar("POST", "/api/auth/login",
				"{\"usuario\":\"" + nome + "\",\"senha\":\"" + UsuariosDeTeste.SENHA + "\"}",
				"Cookie", "XSRF-TOKEN=" + token, "X-XSRF-TOKEN", token);
		assertThat(login.statusCode()).isEqualTo(200);
		String cookieSessao = setCookie(login, "POLYLINE_SESSAO").orElseThrow();
		assertThat(cookieSessao).contains("HttpOnly").contains("SameSite=Strict");
		String sessao1 = valor(cookieSessao);
		String token2 = valor(setCookie(login, "XSRF-TOKEN").orElseThrow());
		assertThat(token2).isNotEqualTo(token);
		String cookies = "POLYLINE_SESSAO=" + sessao1 + "; XSRF-TOKEN=" + token2;

		// 3. Usuário da sessão.
		HttpResponse<String> eu = enviar("GET", "/api/auth/eu", null, "Cookie", cookies);
		assertThat(eu.statusCode()).isEqualTo(200);
		assertThat((List<String>) JsonPath.read(eu.body(), "$.roles")).containsExactly("Supervisor");

		// 4. Novo login na mesma sessão: o identificador muda (proteção contra fixação) e o antigo deixa de valer.
		HttpResponse<String> relogin = enviar("POST", "/api/auth/login",
				"{\"usuario\":\"" + nome + "\",\"senha\":\"" + UsuariosDeTeste.SENHA + "\"}",
				"Cookie", cookies, "X-XSRF-TOKEN", token2);
		assertThat(relogin.statusCode()).isEqualTo(200);
		String sessao2 = valor(setCookie(relogin, "POLYLINE_SESSAO").orElseThrow());
		String token3 = valor(setCookie(relogin, "XSRF-TOKEN").orElseThrow());
		assertThat(sessao2).isNotEqualTo(sessao1);
		assertThat(enviar("GET", "/api/auth/eu", null, "Cookie", "POLYLINE_SESSAO=" + sessao1).statusCode()).isEqualTo(401);

		// 5. Logout sem cabeçalho CSRF: recusado, sessão continua.
		String cookies2 = "POLYLINE_SESSAO=" + sessao2 + "; XSRF-TOKEN=" + token3;
		assertThat(enviar("POST", "/api/auth/logout", null, "Cookie", cookies2).statusCode()).isEqualTo(403);
		assertThat(enviar("GET", "/api/auth/eu", null, "Cookie", cookies2).statusCode()).isEqualTo(200);

		// 6. Logout com o token: 204, cookies apagados e sessão antiga recusada.
		HttpResponse<String> logout = enviar("POST", "/api/auth/logout", null, "Cookie", cookies2, "X-XSRF-TOKEN", token3);
		assertThat(logout.statusCode()).isEqualTo(204);
		assertThat(setCookie(logout, "POLYLINE_SESSAO").orElseThrow()).satisfies(AutenticacaoHttpTest::apagado);
		assertThat(setCookie(logout, "XSRF-TOKEN").orElseThrow()).satisfies(AutenticacaoHttpTest::apagado);
		assertThat(enviar("GET", "/api/auth/eu", null, "Cookie", "POLYLINE_SESSAO=" + sessao2).statusCode()).isEqualTo(401);
	}
}
