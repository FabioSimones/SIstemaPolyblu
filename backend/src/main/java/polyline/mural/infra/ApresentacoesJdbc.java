package polyline.mural.infra;

import java.time.LocalDate;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Apresentações da modal de aniversário, por usuário e data da empresa (a data vem do relógio da aplicação). */
@Repository
public class ApresentacoesJdbc {

	/** Registros mais antigos que isto são apagados (de todos os usuários) a cada gravação; poucas linhas por dia. */
	static final int DIAS_GUARDADOS = 30;

	private final JdbcClient jdbc;

	public ApresentacoesJdbc(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public boolean apresentada(long usuario, LocalDate data) {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM aniversario_apresentacoes WHERE usuario_id = :id AND data = :data)")
			.param("id", usuario).param("data", data).query(Boolean.class).single();
	}

	/** Idempotente: duas abas registrando ao mesmo tempo gravam uma linha só. */
	public void registrar(long usuario, LocalDate data) {
		jdbc.sql("INSERT INTO aniversario_apresentacoes (usuario_id, data) VALUES (:id, :data) ON CONFLICT DO NOTHING")
			.param("id", usuario).param("data", data).update();
		jdbc.sql("DELETE FROM aniversario_apresentacoes WHERE data < :limite").param("limite", data.minusDays(DIAS_GUARDADOS)).update();
	}
}
