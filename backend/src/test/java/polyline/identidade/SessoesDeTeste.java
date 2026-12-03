package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import polyline.identidade.infra.UsuariosJdbc;

/**
 * Sessão e token CSRF obtidos pelo fluxo verdadeiro (GET /api/auth/csrf e POST /api/auth/login), para os testes de
 * API dos módulos. Nada de csrf() nem @WithMockUser, que contornariam a segurança testada.
 */
public final class SessoesDeTeste {

	private SessoesDeTeste() {
	}

	public record Csrf(Cookie cookie, String token) {
		public MockHttpServletRequestBuilder em(MockHttpServletRequestBuilder requisicao) {
			return requisicao.cookie(cookie).header("X-XSRF-TOKEN", token);
		}
	}

	public record Sessao(String usuario, MockHttpSession sessao, Csrf csrf) {
		/** Requisição com a sessão e o token CSRF atual. */
		public MockHttpServletRequestBuilder em(MockHttpServletRequestBuilder requisicao) {
			return csrf.em(requisicao.session(sessao));
		}

		/** Requisição com a sessão, mas sem o token CSRF. */
		public MockHttpServletRequestBuilder semCsrf(MockHttpServletRequestBuilder requisicao) {
			return requisicao.session(sessao);
		}
	}

	public static Csrf csrf(MockMvc mvc) throws Exception {
		MvcResult r = mvc.perform(get("/api/auth/csrf")).andReturn();
		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		return new Csrf(r.getResponse().getCookie("XSRF-TOKEN"), JsonPath.read(r.getResponse().getContentAsString(), "$.token"));
	}

	/** Cria um usuário novo com a role e entra com ele. */
	public static Sessao entrar(MockMvc mvc, UsuariosJdbc usuarios, PasswordEncoder codificador, Role role) throws Exception {
		return entrarComo(mvc, UsuariosDeTeste.criar(usuarios, codificador, role), UsuariosDeTeste.SENHA);
	}

	/** Entra com uma conta existente; o login precisa ser aceito. */
	public static Sessao entrarComo(MockMvc mvc, String nome, String senha) throws Exception {
		MvcResult r = login(mvc, nome, senha);
		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		Cookie novo = r.getResponse().getCookie("XSRF-TOKEN");
		return new Sessao(nome, (MockHttpSession) r.getRequest().getSession(false), new Csrf(novo, novo.getValue()));
	}

	/** Tentativa de login (sem conferir o resultado). */
	public static MvcResult login(MockMvc mvc, String nome, String senha) throws Exception {
		return mvc.perform(csrf(mvc).em(post("/api/auth/login")).contentType(MediaType.APPLICATION_JSON)
				.content("{\"usuario\":\"" + nome + "\",\"senha\":\"" + senha + "\"}"))
			.andReturn();
	}
}
