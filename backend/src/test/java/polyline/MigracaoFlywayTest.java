package polyline;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.simple.JdbcClient;

@TesteDeIntegracao
@ExtendWith(OutputCaptureExtension.class)
class MigracaoFlywayTest {

	@Autowired
	DataSource dataSource;

	@Autowired
	JdbcClient jdbc;

	// Ao criar a V2, ajustar as asserções de quantidade de migrations e de tabelas abaixo.
	@Test
	void migration_de_fundacao_foi_aplicada_com_sucesso() {
		List<Map<String, Object>> historico = jdbc.sql("""
				SELECT version, script, success FROM public.flyway_schema_history WHERE version IS NOT NULL ORDER BY installed_rank""")
			.query().listOfRows();
		assertThat(historico).hasSize(1);
		assertThat(historico.getFirst()).containsEntry("version", "1")
			.containsEntry("script", "V1__fundacao.sql")
			.containsEntry("success", true);
	}

	@Test
	void fundacao_nao_cria_tabelas_de_negocio() {
		List<String> tabelas = jdbc.sql("""
				SELECT table_name FROM information_schema.tables
				WHERE table_schema = 'public' AND table_name <> 'flyway_schema_history'""")
			.query(String.class).list();
		assertThat(tabelas).isEmpty();
		assertThat(jdbc.sql("SELECT obj_description('public'::regnamespace, 'pg_namespace')").query(String.class).single())
			.startsWith("Sistema Polyline");
	}

	@Test
	void flyway_reconhece_o_postgresql_18_sem_aviso_de_versao_nao_suportada(CapturedOutput saida) {
		// Execução real contra o PostgreSQL 18.7: o Flyway registra a versão detectada e avisaria se não a suportasse.
		assertThat(jdbc.sql("SHOW server_version").query(String.class).single()).startsWith("18.7");
		MigrationInfo atual = Flyway.configure().dataSource(dataSource).locations("classpath:db/migration")
			.load().info().current();

		assertThat(atual.getVersion().getVersion()).isEqualTo("1");
		// A linha "Database: ... (PostgreSQL 18.7)" é escrita por esta própria instância do Flyway, ao conectar.
		assertThat(saida.getAll()).contains("PostgreSQL 18.7")
			.doesNotContain("newer than this version of Flyway")
			.doesNotContain("not been tested")
			.doesNotContainIgnoringCase("unsupported");
	}
}
