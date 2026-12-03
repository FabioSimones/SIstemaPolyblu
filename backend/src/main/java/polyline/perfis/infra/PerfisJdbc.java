package polyline.perfis.infra;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import polyline.perfis.LadoDoPerfil;
import polyline.perfis.Perfil;
import polyline.perfis.StatusDoPerfil;

/**
 * Perfis e lados no PostgreSQL. As alterações conferem a versão no próprio UPDATE (concorrência otimista):
 * 0 linhas = registro inexistente ou versão desatualizada; quem chama distingue os dois casos.
 * Violações de unicidade sobem como {@code DuplicateKeyException}.
 */
@Repository
public class PerfisJdbc {

	private final JdbcClient jdbc;

	public PerfisJdbc(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public List<Perfil> listar() {
		Map<Long, List<LadoDoPerfil>> lados = jdbc.sql("SELECT * FROM perfil_lados ORDER BY codigo, id")
			.query((rs, i) -> Map.entry(rs.getLong("perfil_id"), lado(rs))).list().stream()
			.collect(Collectors.groupingBy(Map.Entry::getKey, Collectors.mapping(Map.Entry::getValue, Collectors.toList())));
		return jdbc.sql("SELECT * FROM perfis ORDER BY codigo, id")
			.query((rs, i) -> perfil(rs, lados.getOrDefault(rs.getLong("id"), List.of()))).list();
	}

	public Optional<Perfil> obter(long id) {
		List<LadoDoPerfil> lados = jdbc.sql("SELECT * FROM perfil_lados WHERE perfil_id = :id ORDER BY codigo, id")
			.param("id", id).query((rs, i) -> lado(rs)).list();
		return jdbc.sql("SELECT * FROM perfis WHERE id = :id").param("id", id).query((rs, i) -> perfil(rs, lados)).optional();
	}

	public boolean existe(long id) {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM perfis WHERE id = :id)").param("id", id).query(Boolean.class).single();
	}

	public long inserir(String codigo, String nome) {
		return jdbc.sql("INSERT INTO perfis (codigo, nome, status) VALUES (:codigo, :nome, :status) RETURNING id")
			.param("codigo", codigo).param("nome", nome).param("status", StatusDoPerfil.ATIVO.name())
			.query(Long.class).single();
	}

	public boolean alterar(long id, String codigo, String nome, int versao) {
		return jdbc.sql("UPDATE perfis SET codigo = :codigo, nome = :nome, versao = versao + 1 WHERE id = :id AND versao = :versao")
			.param("codigo", codigo).param("nome", nome).param("id", id).param("versao", versao).update() == 1;
	}

	public boolean alterarStatus(long id, StatusDoPerfil status, int versao) {
		return jdbc.sql("UPDATE perfis SET status = :status, versao = versao + 1 WHERE id = :id AND versao = :versao")
			.param("status", status.name()).param("id", id).param("versao", versao).update() == 1;
	}

	public long inserirLado(long perfilId, String codigo, String identificacao, BigDecimal larguraMm) {
		return jdbc.sql("""
				INSERT INTO perfil_lados (perfil_id, codigo, identificacao, largura_corte_mm)
				VALUES (:perfil, :codigo, :identificacao, :largura) RETURNING id""")
			.param("perfil", perfilId).param("codigo", codigo).param("identificacao", identificacao).param("largura", larguraMm)
			.query(Long.class).single();
	}

	public boolean alterarLado(long perfilId, long ladoId, String codigo, String identificacao, BigDecimal larguraMm, int versao) {
		return jdbc.sql("""
				UPDATE perfil_lados SET codigo = :codigo, identificacao = :identificacao, largura_corte_mm = :largura,
				    versao = versao + 1
				WHERE id = :lado AND perfil_id = :perfil AND versao = :versao""")
			.param("codigo", codigo).param("identificacao", identificacao).param("largura", larguraMm)
			.param("lado", ladoId).param("perfil", perfilId).param("versao", versao).update() == 1;
	}

	/** Lado deste perfil, se existir: um lado de outro perfil não é encontrado pela rota deste (A19). */
	public Optional<LadoDoPerfil> obterLado(long perfilId, long ladoId) {
		return jdbc.sql("SELECT * FROM perfil_lados WHERE id = :lado AND perfil_id = :perfil")
			.param("lado", ladoId).param("perfil", perfilId).query((rs, i) -> lado(rs)).optional();
	}

	private static Perfil perfil(ResultSet rs, List<LadoDoPerfil> lados) throws SQLException {
		return new Perfil(rs.getLong("id"), rs.getString("codigo"), rs.getString("nome"),
				StatusDoPerfil.valueOf(rs.getString("status")), rs.getInt("versao"), lados);
	}

	private static LadoDoPerfil lado(ResultSet rs) throws SQLException {
		return new LadoDoPerfil(rs.getLong("id"), rs.getString("codigo"), rs.getString("identificacao"),
				rs.getBigDecimal("largura_corte_mm"), rs.getInt("versao"));
	}
}
