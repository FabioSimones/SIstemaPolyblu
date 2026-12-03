package polyline.perfis;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import polyline.TesteDeIntegracao;
import polyline.perfis.aplicacao.ServicoDePerfis;
import polyline.plataforma.web.FalhaDeNegocio;

/**
 * C01 e C02 de MAPA-TESTES-T01.md: duas gravações simultâneas do mesmo código, em transações e conexões próprias.
 * O serviço não faz checagem prévia: o índice único do PostgreSQL decide e a violação vira a mensagem controlada.
 * Por isso o resultado não depende da ordem em que as threads chegam.
 */
@TesteDeIntegracao
class PerfisConcorrenciaTest {

	@Autowired
	ServicoDePerfis servico;

	@Autowired
	JdbcClient jdbc;

	/** Dispara as duas ações juntas e devolve, para cada uma, null (sucesso) ou a falha controlada. */
	static List<FalhaDeNegocio> simultaneas(Callable<?> a, Callable<?> b) throws Exception {
		CountDownLatch largada = new CountDownLatch(1);
		try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
			List<Future<FalhaDeNegocio>> resultados = List.of(a, b).stream().map(acao -> threads.submit(() -> {
				largada.await();
				try {
					acao.call();
					return (FalhaDeNegocio) null;
				} catch (FalhaDeNegocio f) {
					return f;
				}
			})).toList();
			largada.countDown();
			var falhas = new java.util.ArrayList<FalhaDeNegocio>();
			for (Future<FalhaDeNegocio> r : resultados) {
				falhas.add(r.get(15, TimeUnit.SECONDS));
			}
			return falhas;
		}
	}

	@Test
	void C01_dois_cadastros_simultaneos_do_mesmo_codigo_geram_um_perfil_e_um_erro_controlado() throws Exception {
		String codigo = PerfisServicoTest.unico("CC");

		List<FalhaDeNegocio> falhas = simultaneas(() -> servico.criar(codigo, "Primeiro"), () -> servico.criar(codigo, "Segundo"));

		assertThat(falhas).filteredOn(f -> f == null).hasSize(1);
		FalhaDeNegocio recusa = falhas.stream().filter(f -> f != null).findFirst().orElseThrow();
		assertThat(recusa.status()).isEqualTo(HttpStatus.CONFLICT);
		assertThat(recusa.getMessage())
			.isEqualTo("Já existe um perfil com o código “" + codigo + "”. Use outro código ou abra o perfil existente na lista.");
		assertThat(jdbc.sql("SELECT count(*) FROM perfis WHERE codigo = :c").param("c", codigo).query(Long.class).single()).isEqualTo(1);
	}

	@Test
	void C02_dois_lados_simultaneos_com_o_mesmo_codigo_no_mesmo_perfil_geram_um_lado() throws Exception {
		long perfil = servico.criar(PerfisServicoTest.unico("CL"), "Lados").id();

		List<FalhaDeNegocio> falhas = simultaneas(() -> servico.adicionarLado(perfil, "AV20", "interno", "86"),
				() -> servico.adicionarLado(perfil, "AV20", "externo", "56"));

		assertThat(falhas).filteredOn(f -> f == null).hasSize(1);
		assertThat(falhas.stream().filter(f -> f != null).findFirst().orElseThrow().getMessage())
			.isEqualTo("Este perfil já tem um lado com o código “AV20”. Use outro código ou edite o lado existente.");
		assertThat(jdbc.sql("SELECT count(*) FROM perfil_lados WHERE perfil_id = :p").param("p", perfil).query(Long.class).single())
			.isEqualTo(1);
	}
}
