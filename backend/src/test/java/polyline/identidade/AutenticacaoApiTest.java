package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import polyline.TesteDeIntegracao;
import polyline.identidade.infra.UsuariosJdbc;

/**
 * Contrato /api/auth com PostgreSQL real. O token CSRF é sempre obtido pelo fluxo verdadeiro (GET /api/auth/csrf):
 * nada de csrf() nem @WithMockUser, que contornariam o que está sendo testado.
 */
@TesteDeIntegracao
@ExtendWith(OutputCaptureExtension.class)
class AutenticacaoApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	@Autowired
	JdbcClient jdbc;

	record Csrf(Cookie cookie, String token) {
		MockHttpServletRequestBuilder em(MockHttpServletRequestBuilder requisicao) {
			return requisicao.cookie(cookie).header("X-XSRF-TOKEN", token);
		}
	}

	record Sessao(MockHttpSession sessao, Csrf csrf) {
	}

	Csrf obterCsrf() throws Exception {
		MvcResult r = mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andReturn();
		Cookie cookie = r.getResponse().getCookie("XSRF-TOKEN");
		String token = JsonPath.read(r.getResponse().getContentAsString(), "$.token");
		assertThat(cookie).isNotNull();
		assertThat(cookie.getValue()).isEqualTo(token);
		return new Csrf(cookie, token);
	}

	static String credenciais(String usuario, String senha) {
		return "{\"usuario\":\"" + usuario + "\",\"senha\":\"" + senha + "\"}";
	}

	MvcResult tentarLogin(Csrf csrf, String usuario, String senha) throws Exception {
		return mvc.perform(csrf.em(post("/api/auth/login")).contentType(MediaType.APPLICATION_JSON).content(credenciais(usuario, senha)))
			.andReturn();
	}

	Sessao entrar(String usuario) throws Exception {
		MvcResult r = tentarLogin(obterCsrf(), usuario, UsuariosDeTeste.SENHA);
		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		Cookie novo = r.getResponse().getCookie("XSRF-TOKEN");
		return new Sessao((MockHttpSession) r.getRequest().getSession(false), new Csrf(novo, novo.getValue()));
	}

	@Test
	void csrf_devolve_o_cabecalho_e_o_mesmo_token_do_cookie_sem_criar_sessao() throws Exception {
		MvcResult r = mvc.perform(get("/api/auth/csrf"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.cabecalho").value("X-XSRF-TOKEN"))
			.andReturn();
		assertThat(r.getResponse().getCookie("XSRF-TOKEN").getValue()).isEqualTo(JsonPath.read(r.getResponse().getContentAsString(), "$.token"));
		assertThat(r.getRequest().getSession(false)).isNull();
	}

	@Test
	void login_valido_cria_sessao_emite_novo_token_csrf_e_eu_devolve_usuario_e_roles() throws Exception {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, Role.SUPERVISOR);
		Csrf antes = obterCsrf();

		MvcResult r = mvc.perform(antes.em(post("/api/auth/login")).contentType(MediaType.APPLICATION_JSON)
				.content(credenciais(nome.toUpperCase(), UsuariosDeTeste.SENHA))) // nome sem diferenciar caixa
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.usuario").value(nome))
			.andExpect(jsonPath("$.roles[0]").value("Supervisor"))
			.andExpect(jsonPath("$.senha").doesNotExist())
			.andReturn();
		MockHttpSession sessao = (MockHttpSession) r.getRequest().getSession(false);
		assertThat(sessao).isNotNull();
		assertThat(r.getResponse().getCookie("XSRF-TOKEN").getValue()).isNotEqualTo(antes.token());

		mvc.perform(get("/api/auth/eu").session(sessao))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.usuario").value(nome))
			.andExpect(jsonPath("$.roles.length()").value(1))
			.andExpect(jsonPath("$.roles[0]").value("Supervisor"));
	}

	@Test
	void senha_errada_responde_401_generico_sem_eco_sem_sessao_e_sem_a_senha_no_log(CapturedOutput saida) throws Exception {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR);
		MvcResult r = tentarLogin(obterCsrf(), nome, "senha-errada-marcador-7Q");

		assertThat(r.getResponse().getStatus()).isEqualTo(401);
		assertThat(r.getResponse().getContentType()).startsWith(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
		assertThat(r.getResponse().getContentAsString()).contains("Usuário ou senha incorretos.")
			.doesNotContain("senha-errada-marcador-7Q").doesNotContain(nome);
		assertThat(r.getRequest().getSession(false)).isNull();
		assertThat(saida.getAll()).doesNotContain("senha-errada-marcador-7Q");
	}

	@Test
	void usuario_inexistente_recebe_exatamente_a_mesma_resposta_da_senha_errada() throws Exception {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR);
		String senhaErrada = tentarLogin(obterCsrf(), nome, "errada-123456").getResponse().getContentAsString();
		String inexistente = tentarLogin(obterCsrf(), "nao-existe-" + nome, "errada-123456").getResponse().getContentAsString();
		assertThat(inexistente).isEqualTo(senhaErrada);
	}

	@Test
	void senha_acima_de_72_bytes_responde_401_generico_e_nao_500() throws Exception {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR);
		MvcResult r = tentarLogin(obterCsrf(), nome, "ã".repeat(40)); // 40 caracteres, 80 bytes
		assertThat(r.getResponse().getStatus()).isEqualTo(401);
		assertThat(r.getResponse().getContentAsString()).contains("Usuário ou senha incorretos.");
	}

	@Test
	void corpo_invalido_responde_400_em_problem_details_sem_a_senha() throws Exception {
		MvcResult r = tentarLogin(obterCsrf(), "", "senha-digitada-xyz");
		assertThat(r.getResponse().getStatus()).isEqualTo(400);
		assertThat(r.getResponse().getContentType()).startsWith(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
		assertThat(r.getResponse().getContentAsString()).doesNotContain("senha-digitada-xyz");
		assertThat(r.getRequest().getSession(false)).isNull();
	}

	@Test
	void login_sem_token_csrf_ou_com_token_invalido_responde_403_e_nao_autentica() throws Exception {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, Role.ADMIN);
		Csrf csrf = obterCsrf();
		MvcResult semToken = mvc.perform(post("/api/auth/login").cookie(csrf.cookie()).contentType(MediaType.APPLICATION_JSON)
				.content(credenciais(nome, UsuariosDeTeste.SENHA)))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.title").value("Token CSRF ausente ou inválido"))
			.andReturn();
		mvc.perform(post("/api/auth/login").cookie(csrf.cookie()).header("X-XSRF-TOKEN", "token-forjado")
				.contentType(MediaType.APPLICATION_JSON).content(credenciais(nome, UsuariosDeTeste.SENHA)))
			.andExpect(status().isForbidden());
		// Cabeçalho sem o cookie correspondente (outra origem não lê nem grava o cookie): também recusado.
		mvc.perform(post("/api/auth/login").header("X-XSRF-TOKEN", csrf.token())
				.contentType(MediaType.APPLICATION_JSON).content(credenciais(nome, UsuariosDeTeste.SENHA)))
			.andExpect(status().isForbidden());
		assertThat(semToken.getRequest().getSession(false)).isNull();
	}

	@Test
	void anonimo_recebe_401_e_usuario_autenticado_recebe_403_em_rota_nao_liberada() throws Exception {
		mvc.perform(get("/api/auth/eu"))
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.title").value("Não autenticado"));

		Sessao operador = entrar(UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR));
		// /api/perfis ainda não existe e não é liberado: com sessão, a resposta passa a ser 403 (sem permissão).
		mvc.perform(get("/api/perfis").session(operador.sessao()))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.title").value("Acesso negado"));
	}

	@Test
	void logout_sem_token_responde_403_e_a_sessao_continua_valida() throws Exception {
		Sessao s = entrar(UsuariosDeTeste.criar(usuarios, codificador, Role.GERENTE));
		mvc.perform(post("/api/auth/logout").session(s.sessao()))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.title").value("Token CSRF ausente ou inválido"));
		mvc.perform(get("/api/auth/eu").session(s.sessao())).andExpect(status().isOk());
	}

	@Test
	void logout_com_o_token_recebido_no_login_encerra_e_a_sessao_antiga_e_recusada() throws Exception {
		Sessao s = entrar(UsuariosDeTeste.criar(usuarios, codificador, Role.ADMIN));
		// Usa o token devolvido pela resposta do login, sem chamar /api/auth/csrf de novo.
		mvc.perform(s.csrf().em(post("/api/auth/logout")).session(s.sessao()))
			.andExpect(status().isNoContent());
		assertThat(s.sessao().isInvalid()).isTrue();
		mvc.perform(get("/api/auth/eu").session(s.sessao())).andExpect(status().isUnauthorized());
	}

	@Test
	void logout_anonimo_com_token_valido_responde_401() throws Exception {
		mvc.perform(obterCsrf().em(post("/api/auth/logout"))).andExpect(status().isUnauthorized());
	}

	@Test
	void cinco_senhas_erradas_bloqueiam_temporariamente_mesmo_com_a_senha_certa_e_o_bloqueio_expira() throws Exception {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR);
		for (int i = 0; i < UsuariosJdbc.FALHAS_PARA_BLOQUEIO; i++) {
			assertThat(tentarLogin(obterCsrf(), nome, "errada-" + i).getResponse().getStatus()).isEqualTo(401);
		}
		MvcResult bloqueado = tentarLogin(obterCsrf(), nome, UsuariosDeTeste.SENHA);
		assertThat(bloqueado.getResponse().getStatus()).isEqualTo(401);
		assertThat(bloqueado.getResponse().getContentAsString()).contains("Usuário ou senha incorretos."); // nada revela o bloqueio
		assertThat(jdbc.sql("SELECT bloqueado_ate > now() FROM usuarios WHERE nome_usuario = :n").param("n", nome).query(Boolean.class).single()).isTrue();

		// Simula o fim do bloqueio: a senha certa volta a funcionar e o contador é zerado.
		jdbc.sql("UPDATE usuarios SET bloqueado_ate = now() - interval '1 minute' WHERE nome_usuario = :n").param("n", nome).update();
		assertThat(tentarLogin(obterCsrf(), nome, UsuariosDeTeste.SENHA).getResponse().getStatus()).isEqualTo(200);
		assertThat(jdbc.sql("SELECT tentativas_falhas = 0 AND bloqueado_ate IS NULL FROM usuarios WHERE nome_usuario = :n")
			.param("n", nome).query(Boolean.class).single()).isTrue();
	}
}
