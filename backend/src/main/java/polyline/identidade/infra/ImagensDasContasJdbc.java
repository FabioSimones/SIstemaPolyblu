package polyline.identidade.infra;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import polyline.identidade.Aniversariantes;
import polyline.identidade.ImagemDePerfil;

/**
 * Imagem das contas ({@code usuario_imagens}, V8) e a consulta de aniversariantes. Nenhuma escrita aqui toca em
 * {@code usuarios.versao}: mudar a imagem não encerra sessões. As consultas de imagem nunca leem a coluna {@code foto},
 * exceto {@link #foto(UUID)}.
 */
@Repository
public class ImagensDasContasJdbc implements Aniversariantes {

	private final JdbcClient jdbc;

	public ImagensDasContasJdbc(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public ImagemDePerfil imagem(long usuario) {
		return jdbc.sql("SELECT avatar, foto_chave FROM usuario_imagens WHERE usuario_id = :id").param("id", usuario)
			.query((rs, i) -> ImagemDePerfil.de(rs.getString("avatar"), rs.getObject("foto_chave", UUID.class)))
			.optional().orElse(ImagemDePerfil.PADRAO);
	}

	public void usarAvatar(long usuario, String avatar) {
		jdbc.sql("""
				INSERT INTO usuario_imagens (usuario_id, avatar) VALUES (:id, :avatar)
				ON CONFLICT (usuario_id) DO UPDATE SET avatar = EXCLUDED.avatar, foto_chave = NULL, foto = NULL, atualizado_em = now()""")
			.param("id", usuario).param("avatar", avatar).update();
	}

	/** Grava a foto já processada com uma chave nova (a anterior deixa de existir). */
	public UUID usarFoto(long usuario, byte[] jpeg) {
		UUID chave = UUID.randomUUID();
		jdbc.sql("""
				INSERT INTO usuario_imagens (usuario_id, foto_chave, foto) VALUES (:id, :chave, :foto)
				ON CONFLICT (usuario_id) DO UPDATE SET avatar = NULL, foto_chave = EXCLUDED.foto_chave, foto = EXCLUDED.foto,
				    atualizado_em = now()""")
			.param("id", usuario).param("chave", chave).param("foto", jpeg).update();
		return chave;
	}

	/** Volta à imagem padrão: a linha (e a foto, se houver) é apagada. */
	public void remover(long usuario) {
		jdbc.sql("DELETE FROM usuario_imagens WHERE usuario_id = :id").param("id", usuario).update();
	}

	/** Bytes da foto, só se a conta estiver ativa. */
	public Optional<byte[]> foto(UUID chave) {
		return jdbc.sql("""
				SELECT i.foto FROM usuario_imagens i JOIN usuarios u ON u.id = i.usuario_id
				WHERE i.foto_chave = :chave AND u.ativo""")
			.param("chave", chave).query(byte[].class).optional();
	}

	/** Dia e mês calculados no SQL: o ano de nascimento não sai do banco. */
	@Override
	public List<Aniversariante> doMes(int mes) {
		return jdbc.sql("""
				SELECT u.id, d.nome_completo, extract(day FROM d.data_nascimento)::int AS dia, i.avatar, i.foto_chave
				FROM usuarios u JOIN usuario_dados_pessoais d ON d.usuario_id = u.id
				                LEFT JOIN usuario_imagens i ON i.usuario_id = u.id
				WHERE u.ativo AND d.nome_completo IS NOT NULL AND d.data_nascimento IS NOT NULL
				  AND extract(month FROM d.data_nascimento) = :mes""")
			.param("mes", mes)
			.query((rs, i) -> new Aniversariante(rs.getLong("id"), rs.getString("nome_completo"), rs.getInt("dia"), mes,
					ImagemDePerfil.de(rs.getString("avatar"), rs.getObject("foto_chave", UUID.class))))
			.list();
	}
}
