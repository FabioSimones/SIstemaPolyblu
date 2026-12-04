package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import polyline.TesteDeIntegracao;
import polyline.identidade.SessoesDeTeste.Sessao;
import polyline.identidade.infra.UsuariosJdbc;
import polyline.plataforma.imagens.ImagensDeTeste;

/**
 * Imagem da própria conta: avatar, foto, troca e remoção; só a conta da sessão; sessões preservadas; fotos servidas só
 * a sessões com role e só de contas ativas; arquivos inválidos recusados sem gravar.
 */
@TesteDeIntegracao
class ImagemDaContaApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	@Autowired
	JdbcClient jdbc;

	Sessao entrar(Role role) throws Exception {
		return SessoesDeTeste.entrar(mvc, usuarios, codificador, role);
	}

	long id(String nome) {
		return jdbc.sql("SELECT id FROM usuarios WHERE nome_usuario = :n").param("n", nome).query(Long.class).single();
	}

	int versao(String nome) {
		return jdbc.sql("SELECT versao FROM usuarios WHERE nome_usuario = :n").param("n", nome).query(Integer.class).single();
	}

	static MockMultipartHttpServletRequestBuilder envio(byte[] bytes) {
		MockMultipartHttpServletRequestBuilder r = multipart("/api/conta/imagem/foto");
		r.file(new MockMultipartFile("arquivo", "foto-de-teste.png", "image/png", bytes));
		return r;
	}

	String enviarFoto(Sessao s, byte[] bytes) throws Exception {
		String corpo = mvc.perform(s.em(envio(bytes))).andExpect(status().isOk()).andExpect(jsonPath("$.tipo").value("foto"))
			.andExpect(jsonPath("$.url").value(startsWith("/api/fotos/"))).andReturn().getResponse().getContentAsString();
		return JsonPath.read(corpo, "$.url");
	}

	@Test
	void sem_escolha_a_imagem_e_a_padrao() throws Exception {
		Sessao s = entrar(Role.OPERADOR);
		mvc.perform(s.em(get("/api/auth/eu"))).andExpect(status().isOk()).andExpect(jsonPath("$.imagem.tipo").value("padrao"))
			.andExpect(jsonPath("$.imagem.url").doesNotExist()).andExpect(jsonPath("$.imagem.avatar").doesNotExist());
	}

	@Test
	void avatar_foto_troca_e_remocao_sem_encerrar_a_sessao() throws Exception {
		Sessao s = entrar(Role.AJUDANTE);
		int versaoAntes = versao(s.usuario());

		mvc.perform(s.em(put("/api/conta/imagem/avatar")).contentType(MediaType.APPLICATION_JSON).content("{\"avatar\":\"avatar-03\"}"))
			.andExpect(status().isOk()).andExpect(jsonPath("$.tipo").value("avatar")).andExpect(jsonPath("$.avatar").value("avatar-03"));
		mvc.perform(s.em(get("/api/auth/eu"))).andExpect(jsonPath("$.imagem.avatar").value("avatar-03"));

		String primeira = enviarFoto(s, ImagensDeTeste.png(600, 400));
		mvc.perform(s.em(get(primeira))).andExpect(status().isOk()).andExpect(header().string("Content-Type", "image/jpeg"))
			.andExpect(header().string("Cache-Control", "max-age=600, private"));
		String segunda = enviarFoto(s, ImagensDeTeste.jpeg(300, 300));
		assertThat(segunda).isNotEqualTo(primeira);
		mvc.perform(s.em(get(primeira))).andExpect(status().isNotFound()); // a foto anterior deixa de existir
		mvc.perform(s.em(get("/api/auth/eu"))).andExpect(jsonPath("$.imagem.url").value(segunda));

		mvc.perform(s.em(delete("/api/conta/imagem"))).andExpect(status().isOk()).andExpect(jsonPath("$.tipo").value("padrao"));
		mvc.perform(s.em(get(segunda))).andExpect(status().isNotFound());
		assertThat(jdbc.sql("SELECT count(*) FROM usuario_imagens WHERE usuario_id = :id").param("id", id(s.usuario())).query(Integer.class)
			.single()).isZero(); // os bytes foram apagados, não só desvinculados

		// Nenhuma das alterações mexeu na versão da conta: a sessão continua.
		assertThat(versao(s.usuario())).isEqualTo(versaoAntes);
		mvc.perform(s.em(get("/api/perfis"))).andExpect(status().isOk());
	}

	@Test
	void outros_perfis_veem_a_foto_e_conta_inativada_deixa_de_mostrar() throws Exception {
		Sessao dono = entrar(Role.OPERADOR);
		String url = enviarFoto(dono, ImagensDeTeste.png(300, 300));
		Sessao outro = entrar(Role.AJUDANTE);
		mvc.perform(outro.em(get(url))).andExpect(status().isOk());

		jdbc.sql("UPDATE usuarios SET ativo = false WHERE id = :id").param("id", id(dono.usuario())).update();
		mvc.perform(outro.em(get(url))).andExpect(status().isNotFound());
	}

	@Test
	void avatar_inexistente_e_arquivo_invalido_sao_recusados_sem_gravar() throws Exception {
		Sessao s = entrar(Role.SUPERVISOR);
		for (String avatar : new String[] { "avatar-09", "../avatar-01", "", "AVATAR-01" }) {
			mvc.perform(s.em(put("/api/conta/imagem/avatar")).contentType(MediaType.APPLICATION_JSON).content("{\"avatar\":\"" + avatar + "\"}"))
				.andExpect(status().isBadRequest()).andExpect(jsonPath("$.erros[0].campo").value("avatar"));
		}
		mvc.perform(s.em(envio(ImagensDeTeste.codificar(ImagensDeTeste.desenho(300, 300), "gif")))).andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.erros[0].campo").value("arquivo"))
			.andExpect(jsonPath("$.erros[0].mensagem").value("Envie uma imagem JPEG ou PNG."));
		mvc.perform(s.em(envio("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>".getBytes())))
			.andExpect(status().isBadRequest());
		mvc.perform(s.em(envio(ImagensDeTeste.pngGiganteSoCabecalho()))).andExpect(status().isBadRequest());
		mvc.perform(s.em(multipart("/api/conta/imagem/foto"))).andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.erros[0].campo").value("arquivo"));
		assertThat(jdbc.sql("SELECT count(*) FROM usuario_imagens WHERE usuario_id = :id").param("id", id(s.usuario())).query(Integer.class)
			.single()).isZero();
	}

	@Test
	void exige_sessao_com_role_e_token_csrf() throws Exception {
		mvc.perform(put("/api/conta/imagem/avatar").contentType(MediaType.APPLICATION_JSON).content("{\"avatar\":\"avatar-01\"}"))
			.andExpect(status().isForbidden()); // sem sessão e sem token: o filtro CSRF recusa antes
		Sessao s = entrar(Role.OPERADOR);
		mvc.perform(s.semCsrf(put("/api/conta/imagem/avatar")).contentType(MediaType.APPLICATION_JSON).content("{\"avatar\":\"avatar-01\"}"))
			.andExpect(status().isForbidden()).andExpect(jsonPath("$.title").value("Token CSRF ausente ou inválido"));
		mvc.perform(s.semCsrf(envio(ImagensDeTeste.png(200, 200)))).andExpect(status().isForbidden());
		mvc.perform(s.semCsrf(delete("/api/conta/imagem"))).andExpect(status().isForbidden());
		mvc.perform(get("/api/fotos/7d7e0f2a-3c1b-4f53-9a43-0a6c2d8f9b11")).andExpect(status().isUnauthorized());

		// Troca de senha pendente: sessão sem roles, sem imagem e sem fotos.
		String pendente = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR);
		jdbc.sql("UPDATE usuarios SET troca_de_senha_obrigatoria = true WHERE nome_usuario = :n").param("n", pendente).update();
		Sessao p = SessoesDeTeste.entrarComo(mvc, pendente, UsuariosDeTeste.SENHA);
		mvc.perform(p.em(put("/api/conta/imagem/avatar")).contentType(MediaType.APPLICATION_JSON).content("{\"avatar\":\"avatar-01\"}"))
			.andExpect(status().isForbidden());
		mvc.perform(p.em(get("/api/fotos/7d7e0f2a-3c1b-4f53-9a43-0a6c2d8f9b11"))).andExpect(status().isForbidden());
	}

	@Test
	void nao_ha_como_alterar_a_imagem_de_outra_conta() throws Exception {
		Sessao gestor = entrar(Role.ADMIN);
		Sessao alvo = entrar(Role.OPERADOR);
		long idAlvo = id(alvo.usuario());
		// Rotas com id não existem (negadas pela cadeia de segurança) e parâmetros extras são ignorados.
		mvc.perform(gestor.em(put("/api/usuarios/" + idAlvo + "/imagem")).contentType(MediaType.APPLICATION_JSON).content("{\"avatar\":\"avatar-02\"}"))
			.andExpect(status().isForbidden());
		mvc.perform(gestor.em(put("/api/conta/imagem/avatar")).param("usuarioId", String.valueOf(idAlvo)).contentType(MediaType.APPLICATION_JSON)
			.content("{\"avatar\":\"avatar-02\",\"usuarioId\":" + idAlvo + "}")).andExpect(status().isOk());
		mvc.perform(alvo.em(get("/api/auth/eu"))).andExpect(jsonPath("$.imagem.tipo").value("padrao"));
		mvc.perform(gestor.em(get("/api/auth/eu"))).andExpect(jsonPath("$.imagem.avatar").value("avatar-02"));
	}
}
