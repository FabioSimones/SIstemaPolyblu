package polyline.mural.infra;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Informativos (V8). As listas e consultas nunca leem a coluna {@code imagem}, só {@link #imagem(UUID)}. */
@Repository
public class InformativosJdbc {

	public record Informativo(long id, String titulo, String texto, LocalDate inicio, LocalDate termino, int ordem, boolean publicado,
			UUID imagemChave, String descricaoDaImagem, int versao) {
	}

	/** Campos editáveis, já validados e normalizados. */
	public record Dados(String titulo, String texto, LocalDate inicio, LocalDate termino, int ordem, String descricaoDaImagem) {
	}

	private static final String COLUNAS = "id, titulo, texto, inicio, termino, ordem, publicado, imagem_chave, descricao_da_imagem, versao";

	private final JdbcClient jdbc;

	public InformativosJdbc(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	// shortcut: lista sem paginação (poucos informativos por mês); paginar se passar de algumas centenas.
	public List<Informativo> listar() {
		return jdbc.sql("SELECT " + COLUNAS + " FROM informativos ORDER BY inicio DESC, ordem, id").query(InformativosJdbc::informativo).list();
	}

	/** Publicados com o período contendo a data informada (datas inclusivas), na ordem de exibição. */
	public List<Informativo> vigentes(LocalDate hoje) {
		return jdbc.sql("SELECT " + COLUNAS + " FROM informativos WHERE publicado AND inicio <= :hoje AND termino >= :hoje ORDER BY ordem, inicio DESC, id")
			.param("hoje", hoje).query(InformativosJdbc::informativo).list();
	}

	public Optional<Informativo> obter(long id) {
		return jdbc.sql("SELECT " + COLUNAS + " FROM informativos WHERE id = :id").param("id", id).query(InformativosJdbc::informativo).optional();
	}

	public long inserir(Dados dados, long autor) {
		return jdbc.sql("""
				INSERT INTO informativos (titulo, texto, inicio, termino, ordem, descricao_da_imagem, criado_por, atualizado_por)
				VALUES (:titulo, :texto, :inicio, :termino, :ordem, :descricao, :autor, :autor) RETURNING id""")
			.params(valores(dados)).param("autor", autor).query(Long.class).single();
	}

	public boolean alterar(long id, Dados dados, int versao, long autor) {
		return jdbc.sql("""
				UPDATE informativos SET titulo = :titulo, texto = :texto, inicio = :inicio, termino = :termino, ordem = :ordem,
				       descricao_da_imagem = :descricao, versao = versao + 1, atualizado_por = :autor, atualizado_em = now()
				WHERE id = :id AND versao = :versao""")
			.params(valores(dados)).param("id", id).param("versao", versao).param("autor", autor).update() == 1;
	}

	public boolean publicar(long id, boolean publicado, int versao, long autor) {
		return jdbc.sql("""
				UPDATE informativos SET publicado = :publicado, versao = versao + 1, atualizado_por = :autor, atualizado_em = now()
				WHERE id = :id AND versao = :versao""")
			.param("publicado", publicado).param("id", id).param("versao", versao).param("autor", autor).update() == 1;
	}

	/** Troca (ou remove, com {@code jpeg} nulo, junto com a descrição) a imagem; a chave nova é gerada aqui. */
	public boolean trocarImagem(long id, byte[] jpeg, int versao, long autor) {
		return jdbc.sql("""
				UPDATE informativos SET imagem_chave = :chave, imagem = :imagem, versao = versao + 1, atualizado_por = :autor,
				       descricao_da_imagem = CASE WHEN :manterDescricao THEN descricao_da_imagem END, atualizado_em = now()
				WHERE id = :id AND versao = :versao""")
			.param("chave", jpeg == null ? null : UUID.randomUUID()).param("manterDescricao", jpeg != null).param("imagem", jpeg).param("id", id).param("versao", versao)
			.param("autor", autor).update() == 1;
	}

	/**
	 * Bytes da imagem pela chave, só se a sessão pode vê-la: quem gerencia, qualquer uma; os demais, só a de informativo
	 * publicado com o período contendo {@code hoje}. A decisão fica no SQL, para não ler bytes que não serão servidos.
	 */
	public Optional<byte[]> imagem(UUID chave, boolean gestor, LocalDate hoje) {
		return jdbc.sql("""
				SELECT imagem FROM informativos
				WHERE imagem_chave = :chave AND (:gestor OR (publicado AND inicio <= :hoje AND termino >= :hoje))""")
			.param("chave", chave).param("gestor", gestor).param("hoje", hoje).query(byte[].class).optional();
	}

	private static java.util.Map<String, Object> valores(Dados dados) {
		var valores = new java.util.HashMap<String, Object>();
		valores.put("titulo", dados.titulo());
		valores.put("texto", dados.texto());
		valores.put("inicio", dados.inicio());
		valores.put("termino", dados.termino());
		valores.put("ordem", dados.ordem());
		valores.put("descricao", dados.descricaoDaImagem());
		return valores;
	}

	private static Informativo informativo(ResultSet rs, int linha) throws SQLException {
		return new Informativo(rs.getLong("id"), rs.getString("titulo"), rs.getString("texto"), rs.getObject("inicio", LocalDate.class),
				rs.getObject("termino", LocalDate.class), rs.getInt("ordem"), rs.getBoolean("publicado"), rs.getObject("imagem_chave", UUID.class),
				rs.getString("descricao_da_imagem"), rs.getInt("versao"));
	}
}
