package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import polyline.TesteDeIntegracao;
import polyline.identidade.infra.UsuariosJdbc;

/** Persistência de identidade contra o PostgreSQL real: contagem atômica de tentativas e restrições da V2/V3. */
@TesteDeIntegracao
class UsuariosJdbcTest {

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	@Autowired
	JdbcClient jdbc;

	@Test
	void tentativas_simultaneas_avaliam_no_maximo_o_limite_e_as_demais_sao_recusadas() throws Exception {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR);
		int paralelas = 20;
		ExecutorService executor = Executors.newFixedThreadPool(paralelas);
		CountDownLatch largada = new CountDownLatch(1);
		try {
			List<Future<Boolean>> resultados = new ArrayList<>();
			for (int i = 0; i < paralelas; i++) {
				Callable<Boolean> tentativa = () -> {
					largada.await();
					return usuarios.registrarTentativaEstavaBloqueada(nome);
				};
				resultados.add(executor.submit(tentativa));
			}
			largada.countDown();
			long avaliadas = 0;
			for (Future<Boolean> r : resultados) {
				if (!r.get()) {
					avaliadas++;
				}
			}
			// Exatamente o limite de tentativas pode chegar à comparação da senha; as outras encontram a conta bloqueada.
			assertThat(avaliadas).isEqualTo(UsuariosJdbc.FALHAS_PARA_BLOQUEIO);
		}
		finally {
			executor.shutdownNow();
		}
		assertThat(jdbc.sql("SELECT bloqueado_ate > now() FROM usuarios WHERE nome_usuario = :n").param("n", nome).query(Boolean.class).single()).isTrue();
	}

	@Test
	void usuario_inexistente_nao_e_contado_nem_bloqueado() {
		assertThat(usuarios.registrarTentativaEstavaBloqueada("nao-existe-xyz")).isFalse();
	}

	@Test
	void banco_recusa_nome_fora_do_padrao_e_hash_que_nao_e_bcrypt() {
		String hash = codificador.encode("Senha-qualquer-123");
		for (String nome : List.of("Maiuscula", " espaco", "acentuação", "")) {
			assertThatThrownBy(() -> jdbc.sql("INSERT INTO usuarios (nome_usuario, senha_hash) VALUES (:n, :h)")
					.param("n", nome).param("h", hash).update())
				.as(nome).isInstanceOf(DataIntegrityViolationException.class);
		}
		for (String hashFraco : List.of("{noop}senha", "{MD5}abc", "sem-prefixo")) {
			assertThatThrownBy(() -> jdbc.sql("INSERT INTO usuarios (nome_usuario, senha_hash) VALUES ('hash-fraco', :h)")
					.param("h", hashFraco).update())
				.as(hashFraco).isInstanceOf(DataIntegrityViolationException.class);
		}
		assertThatThrownBy(() -> usuarios.criar("Nome Invalido", hash, java.util.Set.of(Role.OPERADOR)))
			.isInstanceOf(IllegalArgumentException.class);
	}
}
