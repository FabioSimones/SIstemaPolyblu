package polyline.perfis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.UUID;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import polyline.TesteDeIntegracao;
import polyline.perfis.aplicacao.ServicoDePerfis;
import polyline.plataforma.web.FalhaDeNegocio;

/** Regras do cadastro de perfil e lados contra o PostgreSQL real (grupo A de MAPA-TESTES-T01.md). */
@TesteDeIntegracao
class PerfisServicoTest {

	@Autowired
	ServicoDePerfis servico;

	static String unico(String prefixo) {
		return prefixo + UUID.randomUUID().toString().substring(0, 8);
	}

	static void recusa(ThrowingCallable acao, HttpStatus status, String trechoDaMensagem) {
		assertThatThrownBy(acao).isInstanceOfSatisfying(FalhaDeNegocio.class, f -> {
			assertThat(f.status()).isEqualTo(status);
			assertThat(f.getMessage()).contains(trechoDaMensagem);
		});
	}

	@Test
	void A01_perfil_novo_nasce_Ativo_e_preserva_letras_e_zeros_a_esquerda() {
		String codigo = unico("00AB");
		Perfil perfil = servico.criar(codigo, "Perfil teste");

		Perfil lido = servico.obter(perfil.id());
		assertThat(lido.codigo()).isEqualTo(codigo);
		assertThat(lido.status()).isEqualTo(StatusDoPerfil.ATIVO);
		assertThat(lido.lados()).isEmpty();
	}

	@Test
	void A02_codigo_so_numerico_com_zero_a_esquerda_continua_texto() {
		String codigo = "0" + (100000 + (int) (Math.random() * 899999));
		assertThat(servico.obter(servico.criar(codigo, "Perfil zero").id()).codigo()).isEqualTo(codigo);
	}

	@Test
	void so_os_espacos_das_pontas_sao_removidos_e_a_caixa_e_preservada() {
		String codigo = unico("aB");
		Perfil perfil = servico.criar("  " + codigo + "  ", "  Nome  com  espaços  ");
		assertThat(perfil.codigo()).isEqualTo(codigo);
		assertThat(perfil.nome()).isEqualTo("Nome  com  espaços");
	}

	@Test
	void A03_codigo_duplicado_e_recusado_com_a_mensagem_que_cita_o_codigo() {
		String codigo = unico("DUP");
		servico.criar(codigo, "Primeiro");
		recusa(() -> servico.criar(codigo, "Segundo"), HttpStatus.CONFLICT,
				"Já existe um perfil com o código “" + codigo + "”. Use outro código ou abra o perfil existente na lista.");
	}

	@Test
	void campos_vazios_ou_longos_sao_recusados_todos_de_uma_vez() {
		assertThatThrownBy(() -> servico.criar("   ", null)).isInstanceOfSatisfying(FalhaDeNegocio.class, f -> {
			assertThat(f.status()).isEqualTo(HttpStatus.BAD_REQUEST);
			assertThat(f.erros()).extracting(FalhaDeNegocio.ErroDeCampo::campo).containsExactly("codigo", "nome");
			assertThat(f.erros()).extracting(FalhaDeNegocio.ErroDeCampo::mensagem)
				.containsExactly("Informe o código industrial.", "Informe o nome do perfil.");
		});
		recusa(() -> servico.criar("C".repeat(51), "Nome"), HttpStatus.BAD_REQUEST, "O código pode ter no máximo 50 caracteres.");
		recusa(() -> servico.criar(unico("N"), "n".repeat(201)), HttpStatus.BAD_REQUEST, "O nome pode ter no máximo 200 caracteres.");
		assertThat(servico.criar(unico("C") + "x".repeat(41), "n".repeat(200)).codigo()).hasSize(50); // limites exatos aceitos
	}

	@Test
	void A10_edicao_nao_pode_assumir_codigo_de_outro_perfil() {
		String a = unico("EA");
		servico.criar(a, "A");
		Perfil b = servico.criar(unico("EB"), "B");

		recusa(() -> servico.alterar(b.id(), a, "B", b.versao()), HttpStatus.CONFLICT, a);
		assertThat(servico.obter(b.id()).codigo()).isEqualTo(b.codigo());
	}

	@Test
	void A11_status_alterna_entre_Ativo_e_Inativo_e_inativo_continua_consultavel() {
		Perfil perfil = servico.criar(unico("ST"), "Status");

		Perfil inativo = servico.alterarStatus(perfil.id(), StatusDoPerfil.INATIVO, perfil.versao());
		assertThat(inativo.status()).isEqualTo(StatusDoPerfil.INATIVO);
		assertThat(servico.listar()).extracting(Perfil::id).contains(perfil.id());

		assertThat(servico.alterarStatus(perfil.id(), StatusDoPerfil.ATIVO, inativo.versao()).status()).isEqualTo(StatusDoPerfil.ATIVO);
	}

	@Test
	void A12_versao_desatualizada_e_recusada_sem_perder_a_alteracao_anterior() {
		Perfil original = servico.criar(unico("CC"), "Concorrencia");
		servico.alterar(original.id(), original.codigo(), "Primeira edicao", original.versao());

		recusa(() -> servico.alterar(original.id(), unico("QQ"), "Segunda edicao", original.versao()), HttpStatus.CONFLICT,
				"Outra pessoa alterou este registro enquanto você editava. Abra-o de novo e refaça a alteração.");
		recusa(() -> servico.alterarStatus(original.id(), StatusDoPerfil.INATIVO, original.versao()), HttpStatus.CONFLICT,
				"Outra pessoa alterou");
		Perfil depois = servico.obter(original.id());
		assertThat(depois.nome()).isEqualTo("Primeira edicao");
		assertThat(depois.status()).isEqualTo(StatusDoPerfil.ATIVO);
	}

	@Test
	void perfil_inexistente_responde_nao_encontrado() {
		recusa(() -> servico.obter(Long.MAX_VALUE), HttpStatus.NOT_FOUND, "Este perfil não foi encontrado.");
		recusa(() -> servico.alterar(Long.MAX_VALUE, "X", "Y", 0), HttpStatus.NOT_FOUND, "Este perfil não foi encontrado.");
		recusa(() -> servico.adicionarLado(Long.MAX_VALUE, "L1", "interno", "10"), HttpStatus.NOT_FOUND, "Este perfil não foi encontrado.");
	}

	@Test
	void A13_lados_e_larguras_de_corte_sao_persistidos_e_editados() {
		Perfil perfil = servico.criar(unico("LD"), "Com lados");
		servico.adicionarLado(perfil.id(), "AV20", "interno", "86");
		servico.adicionarLado(perfil.id(), "AV30", "externo", "56.5");

		var lados = servico.obter(perfil.id()).lados();
		assertThat(lados).extracting(LadoDoPerfil::codigo).containsExactly("AV20", "AV30");
		assertThat(lados).extracting(LadoDoPerfil::identificacao).containsExactly("interno", "externo");
		assertThat(lados).extracting(LadoDoPerfil::larguraCorteMm).containsExactly(new BigDecimal("86.00"), new BigDecimal("56.50"));

		LadoDoPerfil av20 = lados.getFirst();
		LadoDoPerfil alterado = servico.alterarLado(perfil.id(), av20.id(), "AV20", "interno", "80", av20.versao());
		assertThat(alterado.larguraCorteMm()).isEqualTo(new BigDecimal("80.00"));
		assertThat(servico.obter(perfil.id()).lados().getFirst().larguraCorteMm()).isEqualTo(new BigDecimal("80.00"));
	}

	@Test
	void largura_com_virgula_decimal_e_lida_como_decimal_e_nao_como_milhar() {
		Perfil perfil = servico.criar(unico("VG"), "Virgula");
		assertThat(servico.adicionarLado(perfil.id(), "L1", "interno", "56,5").larguraCorteMm()).isEqualTo(new BigDecimal("56.50"));
		assertThat(servico.adicionarLado(perfil.id(), "L2", "interno", " 0.01 ").larguraCorteMm()).isEqualTo(new BigDecimal("0.01"));
		assertThat(servico.adicionarLado(perfil.id(), "L3", "interno", "9999.990").larguraCorteMm()).isEqualTo(new BigDecimal("9999.99"));
	}

	@Test
	void A14_codigo_de_lado_repetido_no_mesmo_perfil_e_recusado_mas_aceito_em_outro_perfil() {
		Perfil p1 = servico.criar(unico("R1"), "P1");
		Perfil p2 = servico.criar(unico("R2"), "P2");
		servico.adicionarLado(p1.id(), "AV20", "interno", "86");

		recusa(() -> servico.adicionarLado(p1.id(), "AV20", "externo", "56"), HttpStatus.CONFLICT,
				"Este perfil já tem um lado com o código “AV20”. Use outro código ou edite o lado existente.");
		assertThat(servico.adicionarLado(p2.id(), "AV20", "interno", "90").codigo()).isEqualTo("AV20");

		LadoDoPerfil av30 = servico.adicionarLado(p1.id(), "AV30", "externo", "56");
		recusa(() -> servico.alterarLado(p1.id(), av30.id(), "AV20", "externo", "56", av30.versao()), HttpStatus.CONFLICT, "AV20");
	}

	/** A15 a A18 (e A16 com sinal: o texto com "-" não é número aceito). */
	@ParameterizedTest
	@ValueSource(strings = { "0", "-1", "86.555", "10000" })
	void A15_a_A18_largura_invalida_e_recusada_sem_arredondar(String largura) {
		Perfil perfil = servico.criar(unico("LG"), "Largura");
		assertThatThrownBy(() -> servico.adicionarLado(perfil.id(), "L1", "interno", largura))
			.isInstanceOfSatisfying(FalhaDeNegocio.class, f -> {
				assertThat(f.status()).isEqualTo(HttpStatus.BAD_REQUEST);
				assertThat(f.erros().getFirst().campo()).isEqualTo("larguraCorteMm");
			});
		assertThat(servico.obter(perfil.id()).lados()).isEmpty();
	}

	@Test
	void cada_largura_invalida_tem_a_mensagem_que_diz_como_resolver() {
		Perfil perfil = servico.criar(unico("LM"), "Mensagens");
		recusa(() -> servico.adicionarLado(perfil.id(), "L1", "i", "0"), HttpStatus.BAD_REQUEST, "A largura de corte deve ser maior que zero.");
		recusa(() -> servico.adicionarLado(perfil.id(), "L1", "i", "86.555"), HttpStatus.BAD_REQUEST, "Use no máximo duas casas decimais na largura de corte.");
		recusa(() -> servico.adicionarLado(perfil.id(), "L1", "i", "10000"), HttpStatus.BAD_REQUEST, "A largura de corte pode ser no máximo 9999,99 mm.");
		recusa(() -> servico.adicionarLado(perfil.id(), "L1", "i", ""), HttpStatus.BAD_REQUEST, "Informe a largura de corte em milímetros.");
		recusa(() -> servico.adicionarLado(perfil.id(), "L1", "i", "-1"), HttpStatus.BAD_REQUEST, "(por exemplo, 72,5)");
	}

	@Test
	void caracteres_invisiveis_e_largura_gigante_sao_recusados_com_400_e_nao_chegam_ao_banco() {
		recusa(() -> servico.criar(unico("NU") + "\u0000", "Nome"), HttpStatus.BAD_REQUEST, "caracteres invisíveis");
		recusa(() -> servico.criar(unico("TB"), "Nome\tcom tab"), HttpStatus.BAD_REQUEST, "caracteres invisíveis");
		recusa(() -> servico.criar(unico("SU") + "\uD800", "Nome"), HttpStatus.BAD_REQUEST, "caracteres invisíveis");
		Perfil perfil = servico.criar(unico("GG"), "Gigante");
		recusa(() -> servico.adicionarLado(perfil.id(), "L1", "interno", "9".repeat(1_000_000)), HttpStatus.BAD_REQUEST,
				"A largura de corte pode ser no máximo 9999,99 mm.");
		recusa(() -> servico.adicionarLado(perfil.id(), "L1\u0000", "interno", "10"), HttpStatus.BAD_REQUEST, "caracteres invisíveis");
		assertThat(servico.obter(perfil.id()).lados()).isEmpty();
	}

	@Test
	void A19_lado_de_outro_perfil_nao_e_editado_pela_rota_deste_perfil() {
		Perfil dono = servico.criar(unico("D1"), "Dono");
		Perfil outro = servico.criar(unico("D2"), "Outro");
		LadoDoPerfil lado = servico.adicionarLado(dono.id(), "AV20", "interno", "86");

		recusa(() -> servico.alterarLado(outro.id(), lado.id(), "AV20", "interno", "1", lado.versao()), HttpStatus.NOT_FOUND,
				"Este lado não foi encontrado no perfil. Volte ao perfil e abra o lado de novo.");
		assertThat(servico.obter(dono.id()).lados().getFirst().larguraCorteMm()).isEqualTo(new BigDecimal("86.00"));
	}

	@Test
	void versao_antiga_do_lado_e_recusada_e_a_largura_gravada_permanece() {
		Perfil perfil = servico.criar(unico("VL"), "Versao lado");
		LadoDoPerfil lado = servico.adicionarLado(perfil.id(), "AV20", "interno", "86");
		servico.alterarLado(perfil.id(), lado.id(), "AV20", "interno", "80", lado.versao());

		recusa(() -> servico.alterarLado(perfil.id(), lado.id(), "AV20", "interno", "70", lado.versao()), HttpStatus.CONFLICT,
				"Outra pessoa alterou");
		assertThat(servico.obter(perfil.id()).lados().getFirst().larguraCorteMm()).isEqualTo(new BigDecimal("80.00"));
	}
}
