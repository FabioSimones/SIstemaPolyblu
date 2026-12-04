package polyline.mural;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import polyline.RelogioDeTeste;
import polyline.TesteDeIntegracao;
import polyline.identidade.Role;
import polyline.identidade.SessoesDeTeste;
import polyline.identidade.SessoesDeTeste.Sessao;
import polyline.identidade.UsuariosDeTeste;
import polyline.identidade.infra.UsuariosJdbc;

/**
 * Aniversariantes do mural com relógio ajustável no fuso da empresa: ordem, exposição mínima, contas fora da lista,
 * virada de mês e de ano, 29 de fevereiro e a apresentação diária da modal. O banco é compartilhado entre as classes de
 * teste: as asserções olham só as pessoas criadas aqui (marcador único no nome).
 */
@TesteDeIntegracao
@Import(RelogioDeTeste.Configuracao.class)
class AniversariantesApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	RelogioDeTeste relogio;

	final String marcador = "Aniv" + UUID.randomUUID().toString().substring(0, 6);

	/** Conta ativa com nome completo (com o marcador) e nascimento; devolve o nome de usuário. */
	String pessoa(String nome, String nascimento) {
		String usuario = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR);
		jdbc.sql("""
				INSERT INTO usuario_dados_pessoais (usuario_id, nome_completo, data_nascimento, email, telefone)
				SELECT id, :nome, :nascimento, 'contato@exemplo.com.br', '11912345678' FROM usuarios WHERE nome_usuario = :u""")
			.param("nome", nome + " " + marcador).param("nascimento", LocalDate.parse(nascimento)).param("u", usuario).update();
		return usuario;
	}

	Sessao entrar() throws Exception {
		return SessoesDeTeste.entrar(mvc, usuarios, codificador, Role.AJUDANTE);
	}

	String mural(Sessao s) throws Exception {
		return mvc.perform(s.em(get("/api/mural/aniversariantes"))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
	}

	/** Só as pessoas deste teste, na ordem da resposta. */
	List<Map<String, Object>> meus(String json) {
		List<Map<String, Object>> todos = JsonPath.read(json, "$.aniversariantes");
		return todos.stream().filter(a -> ((String) a.get("nome")).endsWith(marcador)).toList();
	}

	static List<String> nomes(List<Map<String, Object>> itens) {
		return itens.stream().map(a -> ((String) a.get("nome")).replaceAll(" Aniv\\w+$", "")).toList();
	}

	@Test
	void ordena_por_dia_e_nome_com_dia_e_mes_sem_ano_nem_contatos() throws Exception {
		relogio.em(LocalDateTime.of(2026, 6, 10, 9, 0));
		pessoa("Zélia Prado", "1980-06-03");
		pessoa("Álvaro Lima", "1991-06-21");
		pessoa("Beatriz Souza", "1975-06-03");
		pessoa("Ana Paula Reis", "2000-06-03");
		pessoa("Fora do Mês", "1990-07-03");
		String inativa = pessoa("Conta Inativa", "1990-06-05");
		jdbc.sql("UPDATE usuarios SET ativo = false WHERE nome_usuario = :u").param("u", inativa).update();
		// Conta sem nascimento informado (só o nome) não aparece.
		String semData = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR);
		jdbc.sql("INSERT INTO usuario_dados_pessoais (usuario_id, nome_completo) SELECT id, :n FROM usuarios WHERE nome_usuario = :u")
			.param("n", "Sem Data " + marcador).param("u", semData).update();

		String json = mural(entrar());

		assertThat((Integer) JsonPath.read(json, "$.mes")).isEqualTo(6);
		assertThat((Integer) JsonPath.read(json, "$.dia")).isEqualTo(10);
		List<Map<String, Object>> itens = meus(json);
		assertThat(nomes(itens)).containsExactly("Ana Paula Reis", "Beatriz Souza", "Zélia Prado", "Álvaro Lima");
		assertThat(itens.getFirst()).containsOnlyKeys("nome", "dia", "mes", "hoje", "imagem").containsEntry("dia", 3).containsEntry("mes", 6)
			.containsEntry("hoje", false);
		assertThat(json).doesNotContain("1980").doesNotContain("2000").doesNotContain("contato@exemplo").doesNotContain("11912345678")
			.doesNotContain("\"id\"").doesNotContain("idade").doesNotContain("dataNascimento");
	}

	@Test
	void parametros_sao_ignorados_e_o_mes_vem_do_relogio_no_fuso_da_empresa() throws Exception {
		pessoa("Novembro Final", "1990-11-30");
		pessoa("Dezembro Inicio", "1990-12-01");
		Sessao s = entrar();
		// 30/11 às 23h30 em São Paulo já é 01/12 em UTC: vale o fuso da empresa.
		relogio.em(Instant.parse("2026-12-01T02:30:00Z"));
		String json = mvc.perform(s.em(get("/api/mural/aniversariantes").param("mes", "12").param("ano", "1990"))).andExpect(status().isOk())
			.andReturn().getResponse().getContentAsString();
		assertThat((Integer) JsonPath.read(json, "$.mes")).isEqualTo(11);
		assertThat(nomes(meus(json))).containsExactly("Novembro Final");
		assertThat(meus(json).getFirst()).containsEntry("hoje", true);

		// Virada do mês.
		relogio.em(LocalDateTime.of(2026, 12, 1, 0, 0, 1));
		String dezembro = mural(s);
		assertThat((Integer) JsonPath.read(dezembro, "$.mes")).isEqualTo(12);
		assertThat(nomes(meus(dezembro))).containsExactly("Dezembro Inicio");
	}

	@Test
	void virada_do_ano() throws Exception {
		pessoa("Fim de Ano", "1988-12-31");
		pessoa("Ano Novo", "1988-01-01");
		Sessao s = entrar();
		relogio.em(LocalDateTime.of(2026, 12, 31, 23, 59, 59));
		assertThat(nomes(meus(mural(s)))).containsExactly("Fim de Ano");
		relogio.em(LocalDateTime.of(2027, 1, 1, 0, 0));
		String janeiro = mural(s);
		assertThat((Integer) JsonPath.read(janeiro, "$.mes")).isEqualTo(1);
		assertThat(nomes(meus(janeiro))).containsExactly("Ano Novo");
		assertThat(meus(janeiro).getFirst()).containsEntry("hoje", true);
	}

	@Test
	void nascido_em_29_de_fevereiro_so_fica_hoje_em_ano_bissexto() throws Exception {
		pessoa("Bissexto Silva", "1996-02-29");
		Sessao s = entrar();
		for (LocalDateTime instante : new LocalDateTime[] { LocalDateTime.of(2027, 2, 28, 12, 0) }) {
			relogio.em(instante);
			List<Map<String, Object>> itens = meus(mural(s));
			assertThat(itens).singleElement().satisfies(a -> {
				assertThat(a).containsEntry("dia", 29).containsEntry("mes", 2).containsEntry("hoje", false);
			});
		}
		relogio.em(LocalDateTime.of(2027, 3, 1, 12, 0));
		assertThat(meus(mural(s))).isEmpty(); // nenhuma comemoração em 1º de março
		relogio.em(LocalDateTime.of(2028, 2, 29, 12, 0));
		assertThat(meus(mural(s))).singleElement().satisfies(a -> assertThat(a).containsEntry("hoje", true));
	}

	@Test
	void modal_uma_vez_por_dia_para_cada_usuario() throws Exception {
		pessoa("Modal Hoje", "1985-08-19");
		relogio.em(LocalDateTime.of(2026, 8, 19, 8, 0));
		Sessao primeiro = entrar();
		Sessao segundo = entrar();

		assertThat((Boolean) JsonPath.read(mural(primeiro), "$.apresentarModal")).isTrue();
		mvc.perform(primeiro.em(post("/api/mural/aniversariantes/apresentacao"))).andExpect(status().isNoContent());
		mvc.perform(primeiro.em(post("/api/mural/aniversariantes/apresentacao"))).andExpect(status().isNoContent()); // idempotente
		assertThat((Boolean) JsonPath.read(mural(primeiro), "$.apresentarModal")).isFalse();
		// Entrar de novo (outra sessão da mesma conta) não repete.
		Sessao deNovo = SessoesDeTeste.entrarComo(mvc, primeiro.usuario(), UsuariosDeTeste.SENHA);
		assertThat((Boolean) JsonPath.read(mural(deNovo), "$.apresentarModal")).isFalse();
		// Outro usuário ainda não viu.
		assertThat((Boolean) JsonPath.read(mural(segundo), "$.apresentarModal")).isTrue();

		// No dia seguinte (sem aniversariantes deste teste), nenhuma modal para quem só tinha os deste teste... e o
		// registro de ontem não vale para hoje.
		relogio.em(LocalDateTime.of(2026, 8, 20, 8, 0));
		String amanha = mural(primeiro);
		assertThat(meus(amanha)).allSatisfy(a -> assertThat(a).containsEntry("hoje", false));
		assertThat((Integer) JsonPath.read(amanha, "$.dia")).isEqualTo(20);
		assertThat(jdbc.sql("SELECT count(*) FROM aniversario_apresentacoes a JOIN usuarios u ON u.id = a.usuario_id WHERE u.nome_usuario = :u")
			.param("u", primeiro.usuario()).query(Integer.class).single()).isEqualTo(1);
	}

	@Test
	void sem_aniversariante_hoje_nao_ha_modal() throws Exception {
		pessoa("Outro Dia", "1985-09-02");
		relogio.em(LocalDateTime.of(2026, 9, 25, 8, 0)); // nenhuma data de nascimento dos testes cai em 25/09
		String json = mural(entrar());
		assertThat(meus(json)).hasSize(1);
		assertThat((Boolean) JsonPath.read(json, "$.apresentarModal")).isFalse();
	}

	@Test
	void exige_role_e_csrf() throws Exception {
		mvc.perform(get("/api/mural/aniversariantes")).andExpect(status().isUnauthorized());
		String pendente = UsuariosDeTeste.criar(usuarios, codificador, Role.GERENTE);
		jdbc.sql("UPDATE usuarios SET troca_de_senha_obrigatoria = true WHERE nome_usuario = :n").param("n", pendente).update();
		Sessao p = SessoesDeTeste.entrarComo(mvc, pendente, UsuariosDeTeste.SENHA);
		mvc.perform(p.em(get("/api/mural/aniversariantes"))).andExpect(status().isForbidden());
		mvc.perform(p.em(get("/api/mural/informativos"))).andExpect(status().isForbidden());
		mvc.perform(p.em(post("/api/mural/aniversariantes/apresentacao"))).andExpect(status().isForbidden());
		Sessao s = entrar();
		mvc.perform(s.semCsrf(post("/api/mural/aniversariantes/apresentacao"))).andExpect(status().isForbidden());
		for (Role role : Role.values()) {
			Sessao r = SessoesDeTeste.entrar(mvc, usuarios, codificador, role);
			mvc.perform(r.em(get("/api/mural/aniversariantes"))).andExpect(status().isOk());
		}
	}
}
