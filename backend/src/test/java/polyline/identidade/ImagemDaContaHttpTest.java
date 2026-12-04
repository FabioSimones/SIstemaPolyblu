package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;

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
import polyline.plataforma.imagens.ImagensDeTeste;

/**
 * Envio de foto por HTTP real (Tomcat), onde o limite do multipart existe de verdade: acima de 5 MB a resposta é 413
 * com o erro no campo, com ou sem token CSRF (sem token, o 403 do CSRF vem antes), e nunca conexão cortada.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "server.servlet.session.cookie.secure=false")
@Import(TestcontainersConfiguration.class)
@ActiveProfiles("teste")
class ImagemDaContaHttpTest {

	@LocalServerPort
	int porta;

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	private final HttpClient http = HttpClient.newHttpClient();

	record Sessao(String cookies, String token) {
	}

	private static String cookie(HttpResponse<?> r, String nome) {
		return r.headers().allValues("Set-Cookie").stream().filter(c -> c.startsWith(nome + "=")).reduce((a, b) -> b)
			.map(c -> c.substring(0, c.indexOf(';'))).orElseThrow();
	}

	private Sessao entrar() throws Exception {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR);
		HttpResponse<String> csrf = http.send(HttpRequest.newBuilder(uri("/api/auth/csrf")).build(), HttpResponse.BodyHandlers.ofString());
		String xsrf = cookie(csrf, "XSRF-TOKEN");
		HttpResponse<String> login = http.send(HttpRequest.newBuilder(uri("/api/auth/login")).header("Content-Type", "application/json")
			.header("Cookie", xsrf).header("X-XSRF-TOKEN", (String) JsonPath.read(csrf.body(), "$.token"))
			.POST(HttpRequest.BodyPublishers.ofString("{\"usuario\":\"" + nome + "\",\"senha\":\"" + UsuariosDeTeste.SENHA + "\"}")).build(),
				HttpResponse.BodyHandlers.ofString());
		assertThat(login.statusCode()).isEqualTo(200);
		String novoXsrf = cookie(login, "XSRF-TOKEN");
		return new Sessao(cookie(login, "POLYLINE_SESSAO") + "; " + novoXsrf, novoXsrf.substring(novoXsrf.indexOf('=') + 1));
	}

	private URI uri(String caminho) {
		return URI.create("http://127.0.0.1:" + porta + caminho);
	}

	private HttpResponse<String> enviar(Sessao s, byte[] arquivo, boolean comToken) throws Exception {
		String fronteira = "----polyline" + System.nanoTime();
		ByteArrayOutputStream corpo = new ByteArrayOutputStream();
		corpo.writeBytes(("--" + fronteira + "\r\nContent-Disposition: form-data; name=\"arquivo\"; filename=\"foto.png\"\r\n"
				+ "Content-Type: image/png\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
		corpo.writeBytes(arquivo);
		corpo.writeBytes(("\r\n--" + fronteira + "--\r\n").getBytes(StandardCharsets.US_ASCII));
		HttpRequest.Builder b = HttpRequest.newBuilder(uri("/api/conta/imagem/foto")).header("Cookie", s.cookies())
			.header("Content-Type", "multipart/form-data; boundary=" + fronteira).POST(HttpRequest.BodyPublishers.ofByteArray(corpo.toByteArray()));
		if (comToken) {
			b.header("X-XSRF-TOKEN", s.token());
		}
		return http.send(b.build(), HttpResponse.BodyHandlers.ofString());
	}

	@Test
	void foto_valida_e_aceita_por_http_real() throws Exception {
		HttpResponse<String> r = enviar(entrar(), ImagensDeTeste.png(400, 300), true);
		assertThat(r.statusCode()).isEqualTo(200);
		assertThat((String) JsonPath.read(r.body(), "$.tipo")).isEqualTo("foto");
	}

	@Test
	void acima_de_5_mb_responde_413_no_campo_arquivo() throws Exception {
		Sessao s = entrar();
		byte[] grande = new byte[6 * 1024 * 1024];
		grande[0] = (byte) 0x89; // parece PNG, mas o tamanho é recusado antes de qualquer leitura

		HttpResponse<String> comToken = enviar(s, grande, true);
		assertThat(comToken.statusCode()).isEqualTo(413);
		assertThat((List<String>) JsonPath.read(comToken.body(), "$.erros[*].campo")).containsExactly("arquivo");

		HttpResponse<String> semToken = enviar(s, grande, false);
		assertThat(semToken.statusCode()).isIn(403, 413);
		assertThat(semToken.body()).doesNotContain("Exception").doesNotContain("Maximum upload");
	}
}
