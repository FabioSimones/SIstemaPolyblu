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

	// Ao criar uma nova migration, ajustar as asserções de quantidade de migrations e de tabelas abaixo.
	@Test
	void migrations_foram_aplicadas_com_sucesso() {
		List<Map<String, Object>> historico = jdbc.sql("""
				SELECT version, script, success FROM public.flyway_schema_history WHERE version IS NOT NULL ORDER BY installed_rank""")
			.query().listOfRows();
		assertThat(historico).hasSize(3);
		assertThat(historico.get(0)).containsEntry("version", "1").containsEntry("script", "V1__fundacao.sql").containsEntry("success", true);
		assertThat(historico.get(1)).containsEntry("version", "2").containsEntry("script", "V2__identidade.sql").containsEntry("success", true);
		assertThat(historico.get(2)).containsEntry("version", "3").containsEntry("script", "V3__restricoes_de_identidade.sql").containsEntry("success", true);
	}

	@Test
	void existem_so_as_tabelas_de_identidade() {
		List<String> tabelas = jdbc.sql("""
				SELECT table_name FROM information_schema.tables
				WHERE table_schema = 'public' AND table_name <> 'flyway_schema_history' ORDER BY table_name""")
			.query(String.class).list();
		assertThat(tabelas).containsExactly("usuario_roles", "usuarios");
		assertThat(jdbc.sql("SELECT obj_description('public'::regnamespace, 'pg_namespace')").query(String.class).single())
			.startsWith("Sistema Polyline");
	}

	@Test
	void flyway_reconhece_o_postgresql_18_sem_aviso_de_versao_nao_suportada(CapturedOutput saida) {
		// Execução real contra o PostgreSQL 18.7: o Flyway registra a versão detectada e avisaria se não a suportasse.
		assertThat(jdbc.sql("SHOW server_version").query(String.class).single()).startsWith("18.7");
		MigrationInfo atual = Flyway.configure().dataSource(dataSource).locations("classpath:db/migration")
			.load().info().current();

		assertThat(atual.getVersion().getVersion()).isEqualTo("3");
		// A linha "Database: ... (PostgreSQL 18.7)" é escrita por esta própria instância do Flyway, ao conectar.
		assertThat(saida.getAll()).contains("PostgreSQL 18.7")
			.doesNotContain("newer than this version of Flyway")
			.doesNotContain("not been tested")
			.doesNotContainIgnoringCase("unsupported");
	}
}
