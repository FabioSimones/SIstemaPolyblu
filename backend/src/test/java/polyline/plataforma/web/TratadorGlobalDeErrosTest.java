package polyline.plataforma.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.ProblemDetail;

class TratadorGlobalDeErrosTest {

	@Test
	void erro_inesperado_vira_500_com_texto_fixo_sem_a_mensagem_original() {
		ProblemDetail problema = new TratadorGlobalDeErros()
			.erroInesperado(new IllegalStateException("detalhe interno: senha=abc"));

		assertThat(problema.getStatus()).isEqualTo(500);
		assertThat(problema.getTitle()).isEqualTo("Erro interno");
		assertThat(problema.getDetail()).isEqualTo(TratadorGlobalDeErros.DETALHE_ERRO_INESPERADO).doesNotContain("senha");
	}
}
