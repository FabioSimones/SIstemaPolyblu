package polyline.identidade.aplicacao;

import java.nio.charset.StandardCharsets;
import java.util.List;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.authentication.AccountStatusException;
import org.springframework.security.authentication.InternalAuthenticationServiceException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import polyline.identidade.infra.ContaDaSessao;
import polyline.identidade.infra.ContasJdbc;
import polyline.plataforma.web.FalhaDeNegocio;
import polyline.plataforma.web.FalhaDeNegocio.ErroDeCampo;
import polyline.identidade.infra.UsuariosJdbc;

/**
 * Confere usuário e senha com bloqueio temporário por tentativas. Toda falha sai como a mesma
 * {@link BadCredentialsException} genérica: usuário inexistente, senha errada, conta bloqueada e conta
 * inativa são indistinguíveis para quem chama, inclusive no tempo de resposta (conta bloqueada também
 * passa por uma comparação de hash fictícia).
 */
@Service
public class ServicoDeAutenticacao {

	public static final String CREDENCIAIS_INVALIDAS = "Usuário ou senha incorretos.";
	/** O BCrypt considera no máximo 72 bytes; senha maior nunca pode estar cadastrada. */
	public static final int MAXIMO_DE_BYTES_DA_SENHA = 72;

	public static final String MUITAS_TENTATIVAS = "Muitas tentativas erradas seguidas. Aguarde alguns minutos e tente de novo.";
	public static final String SENHA_ATUAL_NAO_CONFERE = "A senha atual não confere. Confira e tente de novo.";
	public static final String NOVA_IGUAL_A_ATUAL = "A nova senha deve ser diferente da atual.";
	public static final String CONTA_ALTERADA = "Sua conta foi alterada por um gestor enquanto você trocava a senha. Entre de novo.";

	private final AuthenticationManager autenticador;
	private final UsuariosJdbc usuarios;
	private final ContasJdbc contas;
	private final PasswordEncoder codificador;
	private final String hashFicticio;

	public ServicoDeAutenticacao(AuthenticationManager autenticador, UsuariosJdbc usuarios, ContasJdbc contas, PasswordEncoder codificador) {
		this.autenticador = autenticador;
		this.usuarios = usuarios;
		this.contas = contas;
		this.codificador = codificador;
		this.hashFicticio = codificador.encode("hash-ficticio-para-igualar-o-tempo");
	}

	public Authentication autenticar(String nomeUsuario, String senha) {
		String nome = UsuariosJdbc.normalizar(nomeUsuario);
		// A tentativa é contada antes da senha (ver UsuariosJdbc.registrarTentativaEstavaBloqueada).
		if (usuarios.registrarTentativaEstavaBloqueada(nome)) {
			codificador.matches(senha == null ? "" : senha, hashFicticio);
			throw new BadCredentialsException(CREDENCIAIS_INVALIDAS);
		}
		if (senha == null || senha.getBytes(StandardCharsets.UTF_8).length > MAXIMO_DE_BYTES_DA_SENHA) {
			throw new BadCredentialsException(CREDENCIAIS_INVALIDAS);
		}
		try {
			Authentication autenticado = autenticador.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(nome, senha));
			usuarios.registrarSucesso(nome);
			return autenticado;
		}
		catch (InternalAuthenticationServiceException e) {
			// Falha de infraestrutura (por exemplo, banco fora do ar): não é "senha incorreta".
			throw e;
		}
		catch (BadCredentialsException | AccountStatusException | IllegalArgumentException e) {
			// Senha errada, usuário inexistente, conta inativa ou hash ilegível: mesma resposta.
			throw new BadCredentialsException(CREDENCIAIS_INVALIDAS);
		}
	}

	/**
	 * Troca da própria senha (também a troca obrigatória do primeiro acesso). A senha atual errada conta como tentativa
	 * de login (o mesmo bloqueio temporário) e responde 400 no campo, nunca 401: a sessão continua aberta. Sem
	 * transação aqui: a tentativa contada não pode ser desfeita pela recusa.
	 */
	public void trocarSenha(ContaDaSessao conta, String senhaAtual, String novaSenha) {
		String nome = conta.getUsername();
		if (usuarios.registrarTentativaEstavaBloqueada(nome)) {
			codificador.matches(senhaAtual == null ? "" : senhaAtual, hashFicticio);
			throw FalhaDeNegocio.invalido(List.of(new ErroDeCampo("senhaAtual", MUITAS_TENTATIVAS)));
		}
		String hash = contas.senhaHash(conta.id()).orElse(hashFicticio);
		if (senhaAtual == null || senhaAtual.getBytes(StandardCharsets.UTF_8).length > MAXIMO_DE_BYTES_DA_SENHA
				|| !codificador.matches(senhaAtual, hash)) {
			throw FalhaDeNegocio.invalido(List.of(new ErroDeCampo("senhaAtual", SENHA_ATUAL_NAO_CONFERE)));
		}
		usuarios.registrarSucesso(nome);
		String problema = PoliticaDeSenha.problema(novaSenha, nome).orElse(null);
		if (problema == null && codificador.matches(novaSenha, hash)) {
			problema = NOVA_IGUAL_A_ATUAL;
		}
		if (problema != null) {
			throw FalhaDeNegocio.invalido(List.of(new ErroDeCampo("novaSenha", problema)));
		}
		if (!contas.trocarPropriaSenha(conta.id(), codificador.encode(novaSenha), conta.versao())) {
			throw FalhaDeNegocio.conflito(null, CONTA_ALTERADA);
		}
	}
}
