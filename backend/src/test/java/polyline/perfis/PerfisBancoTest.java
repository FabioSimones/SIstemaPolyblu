package polyline.perfis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.sql.SQLException;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import polyline.TesteDeIntegracao;

/**
 * Defesa em profundidade da migration V4, gravando direto no banco, sem passar pelo serviço (A04 a A09 de
 * MAPA-TESTES-T01.md, com os nomes de constraint em snake_case).
 */
@TesteDeIntegracao
class PerfisBancoTest {

	@Autowired
	JdbcClient jdbc;

	long inserirPerfil(String codigo, String nome) {
		return jdbc.sql("INSERT INTO perfis (codigo, nome, status) VALUES (:c, :n, 'ATIVO') RETURNING id")
			.param("c", codigo).param("n", nome).query(Long.class).single();
	}

	void inserirLado(long perfil, String codigo, String identificacao, String largura) {
		jdbc.sql("INSERT INTO perfil_lados (perfil_id, codigo, identificacao, largura_corte_mm) VALUES (:p, :c, :i, :l::numeric)")
			.param("p", perfil).param("c", codigo).param("i", identificacao).param("l", largura).update();
	}

	static void violaRestricao(ThrowingCallable acao, String sqlState, String restricao) {
		assertThatThrownBy(acao).isInstanceOfSatisfying(DataAccessException.class, e -> {
			assertThat(e.getMostSpecificCause()).isInstanceOf(SQLException.class);
			assertThat(((SQLException) e.getMostSpecificCause()).getSQLState()).isEqualTo(sqlState);
			assertThat(e.getMostSpecificCause().getMessage()).contains(restricao);
		});
	}

	@Test
	void A04_indice_unico_impede_codigo_duplicado_mesmo_sem_o_servico() {
		String codigo = PerfisServicoTest.unico("PG");
		inserirPerfil(codigo, "A");
		violaRestricao(() -> inserirPerfil(codigo, "B"), "23505", "uq_perfis_codigo");
	}

	@Test
	void unicidade_compara_o_texto_exato() {
		String codigo = PerfisServicoTest.unico("cx");
		inserirPerfil(codigo, "minúsculas");
		inserirPerfil(codigo.toUpperCase(), "maiúsculas");
		inserirPerfil("0" + codigo, "zero à esquerda");
	}

	@ParameterizedTest(name = "A05-A08: código [{0}], nome [{1}]")
	@CsvSource(delimiter = '|', value = { // '' = texto vazio; célula vazia = código único gerado no teste
			"''    | Nome | ck_perfis_codigo_nao_vazio",
			"'   ' | Nome | ck_perfis_codigo_nao_vazio",
			"       | ''   | ck_perfis_nome_nao_vazio",
			"       | '   '| ck_perfis_nome_nao_vazio" })
	void A05_a_A08_banco_recusa_codigo_ou_nome_vazios(String codigo, String nome, String restricao) {
		String c = codigo == null ? PerfisServicoTest.unico("CK") : codigo;
		violaRestricao(() -> inserirPerfil(c, nome), "23514", restricao);
	}

	@Test
	void banco_recusa_codigo_com_espacos_nas_pontas() {
		violaRestricao(() -> inserirPerfil(" " + PerfisServicoTest.unico("SP"), "N"), "23514", "ck_perfis_codigo_nao_vazio");
		long perfil = inserirPerfil(PerfisServicoTest.unico("SL"), "N");
		violaRestricao(() -> inserirLado(perfil, "AV20 ", "interno", "10"), "23514", "ck_perfil_lados_codigo_nao_vazio");
	}

	@Test
	void banco_recusa_status_fora_da_lista_e_textos_acima_do_limite() {
		violaRestricao(() -> jdbc.sql("INSERT INTO perfis (codigo, nome, status) VALUES (:c, 'N', 'PENDENTE')")
			.param("c", PerfisServicoTest.unico("SX")).update(), "23514", "ck_perfis_status");
		violaRestricao(() -> inserirPerfil("C".repeat(51), "N"), "23514", "ck_perfis_codigo_tamanho");
		violaRestricao(() -> inserirPerfil(PerfisServicoTest.unico("TN"), "n".repeat(201)), "23514", "ck_perfis_nome_tamanho");
	}

	@Test
	void A09_banco_recusa_lado_com_codigo_ou_identificacao_vazios_e_largura_nao_positiva() {
		long perfil = inserirPerfil(PerfisServicoTest.unico("LV"), "Lado vazio");
		violaRestricao(() -> inserirLado(perfil, " ", "interno", "10"), "23514", "ck_perfil_lados_codigo_nao_vazio");
		violaRestricao(() -> inserirLado(perfil, "L9", "", "10"), "23514", "ck_perfil_lados_identificacao_nao_vazia");
		violaRestricao(() -> inserirLado(perfil, "L9", "interno", "0"), "23514", "ck_perfil_lados_largura");
		violaRestricao(() -> inserirLado(perfil, "L9", "interno", "10000"), "22003", "overflow"); // numeric(6,2)
	}

	@Test
	void codigo_de_lado_unico_no_perfil_e_chave_estrangeira_sem_cascata() {
		long perfil = inserirPerfil(PerfisServicoTest.unico("FK"), "Chave");
		inserirLado(perfil, "AV20", "interno", "86");
		violaRestricao(() -> inserirLado(perfil, "AV20", "externo", "56"), "23505", "uq_perfil_lados_perfil_codigo");
		violaRestricao(() -> inserirLado(Long.MAX_VALUE, "AV20", "interno", "86"), "23503", "fk_perfil_lados_perfil");
		violaRestricao(() -> jdbc.sql("DELETE FROM perfis WHERE id = :id").param("id", perfil).update(), "23503", "fk_perfil_lados_perfil");
		assertThat(jdbc.sql("SELECT largura_corte_mm FROM perfil_lados WHERE perfil_id = :p").param("p", perfil)
			.query(BigDecimal.class).single()).isEqualTo(new BigDecimal("86.00"));
	}
}
