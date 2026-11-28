package polyline.identidade.aplicacao;

import java.nio.charset.StandardCharsets;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.authentication.AccountStatusException;
import org.springframework.security.authentication.InternalAuthenticationServiceException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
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

	private final AuthenticationManager autenticador;
	private final UsuariosJdbc usuarios;
	private final PasswordEncoder codificador;
	private final String hashFicticio;

	public ServicoDeAutenticacao(AuthenticationManager autenticador, UsuariosJdbc usuarios, PasswordEncoder codificador) {
		this.autenticador = autenticador;
		this.usuarios = usuarios;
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
}
