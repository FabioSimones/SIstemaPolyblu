package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import polyline.TesteDeIntegracao;
import polyline.identidade.aplicacao.ServicoDeUsuarios;
import polyline.identidade.infra.ContaDaSessao;
import polyline.identidade.infra.UsuariosJdbc;
import polyline.plataforma.web.FalhaDeNegocio;

/**
 * Proteção do Admin ativo em operações simultâneas, em transações e conexões próprias: dois Admins tentam tirar um ao
 * outro ao mesmo tempo. As escritas ficam em fila e a segunda relê o próprio gestor, que já não vale: só uma grava e
 * sempre sobra um Admin ativo, qualquer que seja a ordem de chegada.
 */
@TesteDeIntegracao
class UsuariosConcorrenciaTest {

	@Autowired
	ServicoDeUsuarios servico;

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	@Autowired
	JdbcClient jdbc;

	/** Dispara as duas ações juntas; para cada uma, null (gravou) ou a recusa controlada. */
	static List<FalhaDeNegocio> simultaneas(Callable<?> a, Callable<?> b) throws Exception {
		CountDownLatch largada = new CountDownLatch(1);
		try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
			List<Future<FalhaDeNegocio>> resultados = List.of(a, b).stream().map(acao -> threads.submit(() -> {
				largada.await();
				try {
					acao.call();
					return (FalhaDeNegocio) null;
				}
				catch (FalhaDeNegocio f) {
					return f;
				}
			})).toList();
			largada.countDown();
			List<FalhaDeNegocio> falhas = new ArrayList<>();
			for (Future<FalhaDeNegocio> r : resultados) {
				falhas.add(r.get(15, TimeUnit.SECONDS));
			}
			return falhas;
		}
	}

	record Admin(ContaDaSessao sessao, long id) {
	}

	Admin admin() {
		var sessao = (ContaDaSessao) usuarios.loadUserByUsername(UsuariosDeTeste.criar(usuarios, codificador, Role.ADMIN));
		return new Admin(sessao, sessao.id());
	}

	int versao(long id) {
		return jdbc.sql("SELECT versao FROM usuarios WHERE id = :id").param("id", id).query(Integer.class).single();
	}

	boolean adminAtivo(long id) {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM usuarios u JOIN usuario_roles r ON r.usuario_id = u.id AND r.role = 'ADMIN' WHERE u.id = :id AND u.ativo)")
			.param("id", id).query(Boolean.class).single();
	}

	void soUmaGravouESobrouUmAdmin(List<FalhaDeNegocio> falhas, Admin a, Admin b) {
		assertThat(falhas).filteredOn(f -> f == null).hasSize(1);
		FalhaDeNegocio recusa = falhas.stream().filter(f -> f != null).findFirst().orElseThrow();
		assertThat(recusa.status()).isEqualTo(HttpStatus.FORBIDDEN);
		assertThat(recusa.getMessage()).isEqualTo(ServicoDeUsuarios.SESSAO_DESATUALIZADA);
		assertThat(adminAtivo(a.id()) ^ adminAtivo(b.id())).isTrue();
	}

	@RepeatedTest(3)
	void dois_admins_inativando_um_ao_outro_ao_mesmo_tempo() throws Exception {
		Admin a = admin();
		Admin b = admin();
		int va = versao(a.id());
		int vb = versao(b.id());

		List<FalhaDeNegocio> falhas = simultaneas(
				() -> servico.alterarSituacao(a.sessao(), b.id(), "Inativo", vb),
				() -> servico.alterarSituacao(b.sessao(), a.id(), "Inativo", va));

		soUmaGravouESobrouUmAdmin(falhas, a, b);
	}

	@RepeatedTest(3)
	void dois_admins_rebaixando_um_ao_outro_ao_mesmo_tempo() throws Exception {
		Admin a = admin();
		Admin b = admin();
		int va = versao(a.id());
		int vb = versao(b.id());

		List<FalhaDeNegocio> falhas = simultaneas(
				() -> servico.alterarPerfil(a.sessao(), b.id(), "Operador", vb),
				() -> servico.alterarPerfil(b.sessao(), a.id(), "Operador", va));

		soUmaGravouESobrouUmAdmin(falhas, a, b);
	}
}
