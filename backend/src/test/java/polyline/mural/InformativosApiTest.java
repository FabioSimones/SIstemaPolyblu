package polyline.mural;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import polyline.RelogioDeTeste;
import polyline.TesteDeIntegracao;
import polyline.identidade.Role;
import polyline.identidade.SessoesDeTeste;
import polyline.identidade.SessoesDeTeste.Sessao;
import polyline.identidade.infra.UsuariosJdbc;
import polyline.plataforma.imagens.ImagensDeTeste;

/** Informativos: quem administra, validação, versão, publicação, período no mural e visibilidade da imagem. */
@TesteDeIntegracao
@Import(RelogioDeTeste.Configuracao.class)
class InformativosApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	@Autowired
	RelogioDeTeste relogio;

	final String marcador = "Info " + UUID.randomUUID().toString().substring(0, 6);

	Sessao entrar(Role role) throws Exception {
		return SessoesDeTeste.entrar(mvc, usuarios, codificador, role);
	}

	static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder r, String corpo) {
		return r.contentType(MediaType.APPLICATION_JSON).content(corpo);
	}

	String corpo(String titulo, String inicio, String termino, int ordem, String extras) {
		return "{\"titulo\":\"" + titulo + " " + marcador + "\",\"texto\":\"Linha 1\\nLinha 2\",\"inicio\":\"" + inicio + "\",\"termino\":\""
				+ termino + "\",\"ordem\":" + ordem + (extras.isEmpty() ? "" : "," + extras) + "}";
	}

	/** Cadastra e devolve [id, versao]. */
	int[] cadastrar(Sessao s, String titulo, String inicio, String termino, int ordem) throws Exception {
		String r = mvc.perform(s.em(json(post("/api/informativos"), corpo(titulo, inicio, termino, ordem, "")))).andExpect(status().isCreated())
			.andExpect(header().string("Location", startsWith("/api/informativos/"))).andExpect(jsonPath("$.publicado").value(false))
			.andExpect(jsonPath("$.situacao").value("Rascunho")).andReturn().getResponse().getContentAsString();
		return new int[] { JsonPath.read(r, "$.id"), JsonPath.read(r, "$.versao") };
	}

	int publicar(Sessao s, int[] informativo, boolean publicado) throws Exception {
		String r = mvc.perform(s.em(json(put("/api/informativos/" + informativo[0] + "/publicacao"),
				"{\"publicado\":" + publicado + ",\"versao\":" + informativo[1] + "}"))).andExpect(status().isOk()).andReturn().getResponse()
			.getContentAsString();
		informativo[1] = JsonPath.read(r, "$.versao");
		return informativo[1];
	}

	List<String> titulosNoMural(Sessao s) throws Exception {
		String r = mvc.perform(s.em(get("/api/mural/informativos"))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		List<String> titulos = JsonPath.read(r, "$[*].titulo");
		return titulos.stream().filter(t -> t.endsWith(marcador)).map(t -> t.substring(0, t.length() - marcador.length() - 1)).toList();
	}

	/** Acesso direto à API, rota por rota: Supervisor incluído em 2026-12-04; Operador e Ajudante continuam de fora. */
	@Test
	void admin_gerente_e_supervisor_administram_operador_e_ajudante_nao() throws Exception {
		int[] alvo = cadastrar(entrar(Role.GERENTE), "Alvo das recusas", "2026-01-01", "2026-01-31", 1);
		String rota = "/api/informativos/" + alvo[0];
		for (Role role : new Role[] { Role.OPERADOR, Role.AJUDANTE }) {
			Sessao s = entrar(role);
			mvc.perform(s.em(get("/api/informativos"))).andExpect(status().isForbidden());
			mvc.perform(s.em(get(rota))).andExpect(status().isForbidden());
			mvc.perform(s.em(json(post("/api/informativos"), corpo("Negado", "2026-01-01", "2026-01-31", 1, "")))).andExpect(status().isForbidden());
			mvc.perform(s.em(json(put(rota), corpo("Negado", "2026-01-01", "2026-01-31", 1, "\"versao\":" + alvo[1])))).andExpect(status().isForbidden());
			mvc.perform(s.em(json(put(rota + "/publicacao"), "{\"publicado\":true,\"versao\":" + alvo[1] + "}"))).andExpect(status().isForbidden());
			mvc.perform(s.em(multipart(rota + "/imagem").file(new MockMultipartFile("arquivo", "a.png", "image/png", ImagensDeTeste.png(300, 300)))
				.param("versao", String.valueOf(alvo[1])))).andExpect(status().isForbidden());
			mvc.perform(s.em(delete(rota + "/imagem").param("versao", String.valueOf(alvo[1])))).andExpect(status().isForbidden());
		}
		for (Role role : new Role[] { Role.ADMIN, Role.GERENTE, Role.SUPERVISOR }) {
			Sessao s = entrar(role);
			int[] info = cadastrar(s, "Por " + role.name(), "2026-01-01", "2026-01-31", 1);
			String meu = "/api/informativos/" + info[0];
			mvc.perform(s.em(get("/api/informativos"))).andExpect(status().isOk());
			mvc.perform(s.em(get(meu))).andExpect(status().isOk());
			info[1] = JsonPath.read(mvc.perform(s.em(json(put(meu), corpo("Editado por " + role.name(), "2026-01-01", "2026-01-31", 2, "\"versao\":" + info[1]))))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.versao");
			info[1] = JsonPath.read(mvc.perform(s.em(multipart(meu + "/imagem").file(new MockMultipartFile("arquivo", "a.png", "image/png", ImagensDeTeste.png(300, 300)))
				.param("versao", String.valueOf(info[1])))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.versao");
			info[1] = JsonPath.read(mvc.perform(s.em(delete(meu + "/imagem").param("versao", String.valueOf(info[1])))).andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString(), "$.versao");
			publicar(s, info, true);
			publicar(s, info, false);
		}
		Sessao semCsrf = entrar(Role.ADMIN);
		mvc.perform(semCsrf.semCsrf(json(post("/api/informativos"), corpo("Sem token", "2026-01-01", "2026-01-31", 1, ""))))
			.andExpect(status().isForbidden());
	}

	@Test
	void validacao_com_mensagens_nos_campos() throws Exception {
		Sessao s = entrar(Role.GERENTE);
		mvc.perform(s.em(json(post("/api/informativos"), "{\"titulo\":\"  \",\"texto\":\"\",\"inicio\":\"2026-03-10\",\"termino\":\"2026-03-01\",\"ordem\":0}")))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.erros[*].campo").value(containsInAnyOrder("titulo", "texto", "termino", "ordem")));
		mvc.perform(s.em(json(post("/api/informativos"), "{\"titulo\":\"" + "x".repeat(121) + "\",\"texto\":\"ok\",\"ordem\":1}")))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.erros[*].campo").value(containsInAnyOrder("titulo", "inicio", "termino")));
		mvc.perform(s.em(json(post("/api/informativos"), corpo("Controle\\u202e", "2026-03-01", "2026-03-02", 1, ""))))
			.andExpect(status().isBadRequest()).andExpect(jsonPath("$.erros[0].campo").value("titulo"));
		// Texto simples: HTML é guardado como texto e devolvido como está (a interface o exibe como texto).
		mvc.perform(s.em(json(post("/api/informativos"), "{\"titulo\":\"HTML " + marcador + "\",\"texto\":\"<b>negrito</b>\",\"inicio\":\"2026-03-01\","
				+ "\"termino\":\"2026-03-01\",\"ordem\":1}"))).andExpect(status().isCreated()).andExpect(jsonPath("$.texto").value("<b>negrito</b>"));
	}

	@Test
	void edicao_com_versao_e_publicacao() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		Sessao gerente = entrar(Role.GERENTE);
		int[] info = cadastrar(admin, "Original", "2026-04-01", "2026-04-30", 5);
		mvc.perform(gerente.em(json(put("/api/informativos/" + info[0]), corpo("Editado", "2026-04-01", "2026-04-30", 2, "\"versao\":" + info[1]))))
			.andExpect(status().isOk()).andExpect(jsonPath("$.titulo").value("Editado " + marcador)).andExpect(jsonPath("$.ordem").value(2));
		// A versão anterior não vale mais.
		mvc.perform(admin.em(json(put("/api/informativos/" + info[0]), corpo("Atrasado", "2026-04-01", "2026-04-30", 2, "\"versao\":" + info[1]))))
			.andExpect(status().isConflict()).andExpect(jsonPath("$.erros[0].campo").value("versao"));
		mvc.perform(admin.em(get("/api/informativos/" + info[0]))).andExpect(jsonPath("$.titulo").value("Editado " + marcador))
			.andExpect(jsonPath("$.texto").value("Linha 1\nLinha 2"));
		mvc.perform(admin.em(get("/api/informativos/999999999"))).andExpect(status().isNotFound());
	}

	@Test
	void mural_mostra_so_publicados_dentro_do_periodo_na_ordem() throws Exception {
		Sessao gerente = entrar(Role.GERENTE);
		Sessao operador = entrar(Role.OPERADOR);
		int[] segundo = cadastrar(gerente, "Segundo", "2026-05-01", "2026-05-31", 2);
		int[] primeiro = cadastrar(gerente, "Primeiro", "2026-05-10", "2026-05-20", 1);
		int[] rascunho = cadastrar(gerente, "Rascunho", "2026-05-01", "2026-05-31", 1);
		int[] futuro = cadastrar(gerente, "Futuro", "2026-06-01", "2026-06-30", 1);
		publicar(gerente, segundo, true);
		publicar(gerente, primeiro, true);
		publicar(gerente, futuro, true);

		relogio.em(LocalDateTime.of(2026, 5, 9, 23, 59));
		assertThat(titulosNoMural(operador)).containsExactly("Segundo");
		relogio.em(LocalDateTime.of(2026, 5, 10, 0, 0)); // início inclusivo
		assertThat(titulosNoMural(operador)).containsExactly("Primeiro", "Segundo");
		relogio.em(LocalDateTime.of(2026, 5, 20, 23, 59)); // término inclusivo
		assertThat(titulosNoMural(operador)).containsExactly("Primeiro", "Segundo");
		mvc.perform(gerente.em(get("/api/informativos/" + futuro[0]))).andExpect(jsonPath("$.situacao").value("Agendado"));
		mvc.perform(gerente.em(get("/api/informativos/" + rascunho[0]))).andExpect(jsonPath("$.situacao").value("Rascunho"));
		relogio.em(LocalDateTime.of(2026, 5, 21, 0, 0));
		assertThat(titulosNoMural(operador)).containsExactly("Segundo");
		mvc.perform(gerente.em(get("/api/informativos/" + primeiro[0]))).andExpect(jsonPath("$.situacao").value("Encerrado"));

		publicar(gerente, segundo, false); // retirar do mural
		assertThat(titulosNoMural(operador)).isEmpty();
		relogio.em(LocalDateTime.of(2026, 6, 15, 12, 0));
		assertThat(titulosNoMural(operador)).containsExactly("Futuro");
	}

	@Test
	void imagem_do_informativo_so_e_vista_quando_vigente() throws Exception {
		relogio.em(LocalDateTime.of(2026, 7, 10, 10, 0));
		Sessao admin = entrar(Role.ADMIN);
		Sessao ajudante = entrar(Role.AJUDANTE);
		int[] info = cadastrar(admin, "Com imagem", "2026-07-01", "2026-07-31", 1);
		String r = mvc.perform(admin.em(multipart("/api/informativos/" + info[0] + "/imagem").file(new MockMultipartFile("arquivo", "a.jpg",
				"image/jpeg", ImagensDeTeste.jpegComExif(2400, 1200, 1))).param("versao", String.valueOf(info[1]))))
			.andExpect(status().isOk()).andExpect(jsonPath("$.imagem").value(startsWith("/api/informativos/imagens/"))).andReturn().getResponse()
			.getContentAsString();
		String url = JsonPath.read(r, "$.imagem");
		info[1] = JsonPath.read(r, "$.versao");

		mvc.perform(admin.em(get(url))).andExpect(status().isOk()).andExpect(header().string("Content-Type", "image/jpeg"));
		// Rascunho: quem administra vê (Supervisor desde 2026-12-04); os demais recebem 404, sem revelar que existe.
		for (Role role : new Role[] { Role.GERENTE, Role.SUPERVISOR }) {
			mvc.perform(entrar(role).em(get(url))).andExpect(status().isOk());
		}
		mvc.perform(entrar(Role.OPERADOR).em(get(url))).andExpect(status().isNotFound());
		mvc.perform(ajudante.em(get(url))).andExpect(status().isNotFound());
		publicar(admin, info, true);
		mvc.perform(ajudante.em(get(url))).andExpect(status().isOk());
		relogio.em(LocalDateTime.of(2026, 8, 1, 0, 0));
		mvc.perform(ajudante.em(get(url))).andExpect(status().isNotFound());

		mvc.perform(admin.em(multipart("/api/informativos/" + info[0] + "/imagem").file(new MockMultipartFile("arquivo", "a.gif", "image/gif",
				ImagensDeTeste.codificar(ImagensDeTeste.desenho(300, 300), "gif"))).param("versao", String.valueOf(info[1]))))
			.andExpect(status().isBadRequest()).andExpect(jsonPath("$.erros[0].campo").value("arquivo"));
		mvc.perform(admin.em(delete("/api/informativos/" + info[0] + "/imagem").param("versao", String.valueOf(info[1]))))
			.andExpect(status().isOk()).andExpect(jsonPath("$.imagem").doesNotExist());
		mvc.perform(admin.em(get(url))).andExpect(status().isNotFound());
	}
}
