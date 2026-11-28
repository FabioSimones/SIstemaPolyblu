package polyline.saude;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.sql.Connection;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;

import javax.sql.DataSource;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;

class SaudeControllerTest {

	@Test
	void banco_indisponivel_responde_503_em_problem_details_sem_detalhes_internos() throws Exception {
		DataSource semBanco = mock(DataSource.class);
		when(semBanco.getConnection()).thenThrow(new SQLException("Connection to 10.0.0.5:5432 refused for user segredo"));

		ResponseEntity<?> resposta = new SaudeController(semBanco).verificar();

		assertThat(resposta.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
		assertThat(resposta.getHeaders().getContentType()).isEqualTo(MediaType.APPLICATION_PROBLEM_JSON);
		ProblemDetail problema = (ProblemDetail) resposta.getBody();
		assertThat(problema.getDetail()).isEqualTo(SaudeController.DETALHE_BANCO_INDISPONIVEL)
			.doesNotContain("10.0.0.5")
			.doesNotContain("segredo");
	}

	@Test
	void banco_e_consultado_no_maximo_uma_vez_por_intervalo() throws Exception {
		DataSource banco = mock(DataSource.class);
		Connection conexao = mock(Connection.class);
		when(banco.getConnection()).thenReturn(conexao);
		when(conexao.isValid(2)).thenReturn(true);
		Instant inicio = Instant.parse("2026-11-28T12:00:00Z");
		Clock relogio = mock(Clock.class);
		when(relogio.instant()).thenReturn(inicio, inicio.plusSeconds(1), inicio.plusSeconds(4), inicio.plusSeconds(6));
		SaudeController saude = new SaudeController(banco, relogio);

		for (int i = 0; i < 3; i++) {
			assertThat(saude.verificar().getStatusCode()).isEqualTo(HttpStatus.OK); // 0 s, 1 s e 4 s: uma consulta só
		}
		verify(banco, times(1)).getConnection();

		saude.verificar(); // 6 s: passou o intervalo de 5 s, consulta de novo
		verify(banco, times(2)).getConnection();
	}
}
