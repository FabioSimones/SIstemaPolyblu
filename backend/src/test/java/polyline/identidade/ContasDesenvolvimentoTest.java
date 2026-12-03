package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.password.PasswordEncoder;
import polyline.TesteDeIntegracao;
import polyline.identidade.aplicacao.ContasDesenvolvimento;
import polyline.identidade.infra.UsuariosJdbc;

/** Contas fictícias: criação condicionada e idempotente, contra o PostgreSQL real. Senhas aleatórias do próprio teste. */
@TesteDeIntegracao
class ContasDesenvolvimentoTest {

	private static final List<String> NOMES = ContasDesenvolvimento.CONTAS.stream().map(ContasDesenvolvimento.Conta::usuario).toList();

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void limpar() {
		jdbc.sql("DELETE FROM usuarios WHERE nome_usuario IN (:nomes)").param("nomes", NOMES).update();
	}

	private ContasDesenvolvimento preparador(boolean bancoLocal) {
		return new ContasDesenvolvimento(new MockEnvironment(), usuarios, codificador, () -> bancoLocal);
	}

	private static MockEnvironment ambiente(String perfil, String habilitadas, String senha) {
		MockEnvironment ambiente = new MockEnvironment();
		if (perfil != null) {
			ambiente.setActiveProfiles(perfil);
		}
		if (habilitadas != null) {
			ambiente.setProperty(ContasDesenvolvimento.HABILITADAS, habilitadas);
		}
		if (senha != null) {
			ambiente.setProperty(ContasDesenvolvimento.SENHA, senha);
		}
		return ambiente;
	}

	private static String senhaAleatoria() {
		return "Dev-" + java.util.UUID.randomUUID();
	}

	private long contasExistentes() {
		return jdbc.sql("SELECT count(*) FROM usuarios WHERE nome_usuario IN (:nomes)").param("nomes", NOMES).query(Long.class).single();
	}

	@Test
	void sem_perfil_dev_ou_sem_habilitacao_explicita_nada_e_criado() {
		String senha = senhaAleatoria();
		preparador(true).preparar(ambiente("producao", "true", senha));
		preparador(true).preparar(ambiente("teste", "true", senha));
		preparador(true).preparar(ambiente(null, "true", senha));
		preparador(true).preparar(ambiente("dev", null, senha));
		preparador(true).preparar(ambiente("dev", "false", senha));
		assertThat(contasExistentes()).isZero();
	}

	@Test
	void url_com_qualquer_host_fora_da_maquina_nao_conta_como_local() {
		assertThat(ContasDesenvolvimento.urlEmLoopback("jdbc:postgresql://127.0.0.1:55460/polyline")).isTrue();
		assertThat(ContasDesenvolvimento.urlEmLoopback("jdbc:postgresql://localhost:5432/test?loggerLevel=OFF")).isTrue();
		assertThat(ContasDesenvolvimento.urlEmLoopback("jdbc:postgresql://[::1]:5432/db")).isTrue();
		assertThat(ContasDesenvolvimento.urlEmLoopback("jdbc:postgresql://localhost:5432,banco.exemplo:5432/db")).isFalse();
		assertThat(ContasDesenvolvimento.urlEmLoopback("jdbc:postgresql://10.0.0.5:5432/db")).isFalse();
		assertThat(ContasDesenvolvimento.urlEmLoopback("jdbc:postgresql:db")).isFalse();
	}

	@Test
	void com_banco_fora_da_maquina_a_preparacao_e_recusada() {
		assertThatThrownBy(() -> preparador(false).preparar(ambiente("dev", "true", senhaAleatoria())))
			.isInstanceOf(IllegalStateException.class).hasMessageContaining("própria máquina");
		assertThat(contasExistentes()).isZero();
	}

	@ParameterizedTest
	@NullSource
	@ValueSource(strings = { "", "   ", "curta-123", " com-espacos-nas-pontas-123 " })
	void habilitada_sem_senha_valida_falha_citando_a_chave_e_sem_senha_padrao(String senha) {
		assertThatThrownBy(() -> preparador(true).preparar(ambiente("dev", "true", senha)))
			.isInstanceOf(IllegalStateException.class).hasMessageContaining(ContasDesenvolvimento.SENHA);
		assertThat(contasExistentes()).isZero();
	}

	@Test
	void cria_as_cinco_contas_com_uma_role_cada_e_a_segunda_execucao_nao_duplica_nem_troca_a_senha() {
		String senha = senhaAleatoria();
		preparador(true).preparar(ambiente("dev", "true", senha));

		for (ContasDesenvolvimento.Conta conta : ContasDesenvolvimento.CONTAS) {
			assertThat(usuarios.roles(conta.usuario())).containsExactly(conta.role());
			assertThat(codificador.matches(senha, usuarios.loadUserByUsername(conta.usuario()).getPassword())).isTrue();
		}

		// Conta que perdeu a role (falha entre criar e atribuir): a segunda execução a devolve.
		jdbc.sql("DELETE FROM usuario_roles WHERE usuario_id = (SELECT id FROM usuarios WHERE nome_usuario = 'operador')").update();

		// Segunda execução, com OUTRA senha configurada: não duplica, devolve a role e NÃO redefine a senha.
		String outraSenha = senhaAleatoria();
		preparador(true).preparar(ambiente("dev", "true", outraSenha));
		assertThat(contasExistentes()).isEqualTo(ContasDesenvolvimento.CONTAS.size());
		assertThat(usuarios.roles("operador")).containsExactly(Role.OPERADOR);
		for (ContasDesenvolvimento.Conta conta : ContasDesenvolvimento.CONTAS) {
			String hash = usuarios.loadUserByUsername(conta.usuario()).getPassword();
			assertThat(codificador.matches(senha, hash)).isTrue();
			assertThat(codificador.matches(outraSenha, hash)).isFalse();
		}
	}
}
