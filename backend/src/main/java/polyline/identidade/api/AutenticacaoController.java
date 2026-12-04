package polyline.identidade.api;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.InternalAuthenticationServiceException;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfLogoutHandler;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.DeferredCsrfToken;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import polyline.identidade.ImagemDePerfil;
import polyline.identidade.Role;
import polyline.identidade.aplicacao.ServicoDeImagemDaConta;
import polyline.identidade.aplicacao.ServicoDeAutenticacao;
import polyline.identidade.infra.ContaDaSessao;
import polyline.identidade.infra.UsuariosJdbc;

@RestController
@RequestMapping(path = "/api/auth", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Autenticação", description = """
		Sessão por cookie com proteção CSRF. Sequência de uso:
		1. `GET /api/auth/csrf`: obtém o token CSRF (também gravado no cookie `XSRF-TOKEN`).
		2. `POST /api/auth/login`: envia usuário e senha com o token no cabeçalho `X-XSRF-TOKEN`. Em caso de sucesso,
		   a sessão fica no cookie `POLYLINE_SESSAO` (HttpOnly) e um novo token CSRF é emitido no cookie `XSRF-TOKEN`.
		3. `GET /api/auth/eu`: consulta o usuário da sessão e suas roles.
		4. `POST /api/auth/logout`: encerra a sessão (exige o token CSRF atual).

		No Swagger deste ambiente, o cabeçalho `X-XSRF-TOKEN` é preenchido automaticamente a partir do cookie.
		Respostas: **401** = sem sessão válida ou credenciais recusadas; **403** = sessão sem permissão ou token CSRF
		ausente/inválido; **503** = não foi possível verificar as credenciais (indisponibilidade). Falhas de login têm
		sempre a mesma mensagem genérica.""")
class AutenticacaoController {

	private static final Logger log = LoggerFactory.getLogger(AutenticacaoController.class);

	private final ServicoDeAutenticacao servico;
	private final UsuariosJdbc usuarios;
	private final ServicoDeImagemDaConta imagens;
	private final SecurityContextRepository repositorioDeContexto;
	private final CsrfTokenRepository repositorioCsrf;
	private final String cookieDeSessao;
	private final SecurityContextHolderStrategy contextos = SecurityContextHolder.getContextHolderStrategy();
	private final ChangeSessionIdAuthenticationStrategy fixacaoDeSessao = new ChangeSessionIdAuthenticationStrategy();

	AutenticacaoController(ServicoDeAutenticacao servico, UsuariosJdbc usuarios, ServicoDeImagemDaConta imagens,
			SecurityContextRepository repositorioDeContexto,
			CsrfTokenRepository repositorioCsrf, @Value("${server.servlet.session.cookie.name}") String cookieDeSessao) {
		this.servico = servico;
		this.usuarios = usuarios;
		this.imagens = imagens;
		this.repositorioDeContexto = repositorioDeContexto;
		this.repositorioCsrf = repositorioCsrf;
		this.cookieDeSessao = cookieDeSessao;
	}

	@Schema(description = "Token CSRF a enviar nas requisições que alteram estado")
	record TokenCsrf(@Schema(example = "X-XSRF-TOKEN") String cabecalho, @Schema(description = "Valor do token") String token) {
	}

	@Schema(description = "Credenciais de acesso")
	record Credenciais(
			@NotBlank(message = "Informe o usuário.") @Size(max = 100, message = "O usuário pode ter no máximo 100 caracteres.")
			@Schema(example = "supervisor") String usuario,
			// Limite de tamanho da requisição; o limite efetivo (72 bytes do BCrypt) é tratado como credencial inválida.
			@NotBlank(message = "Informe a senha.") @Size(max = 200, message = "A senha pode ter no máximo 200 caracteres.")
			@Schema(format = "password") String senha) {

		@Override
		public String toString() {
			return "Credenciais[usuario=" + usuario + ", senha=***]";
		}
	}

	@Schema(description = "Usuário autenticado")
	record UsuarioAutenticado(@Schema(example = "supervisor") String usuario,
			@Schema(example = "[\"Supervisor\"]", description = "Vazia enquanto a troca de senha for obrigatória") List<String> roles,
			@Schema(description = "Senha temporária: só a troca de senha (POST /api/auth/senha) é permitida até ela ser trocada")
			boolean trocaDeSenhaObrigatoria,
			@Schema(description = "Imagem da própria conta (padrão, avatar ou foto)") ImagemDePerfil imagem) {

		static UsuarioAutenticado de(Authentication autenticacao, ImagemDePerfil imagem) {
			List<String> roles = autenticacao.getAuthorities().stream().map(GrantedAuthority::getAuthority)
				.map(Role::daAutoridade).flatMap(java.util.Optional::stream).map(Role::nome).sorted().toList();
			boolean troca = autenticacao.getPrincipal() instanceof ContaDaSessao conta && conta.trocaDeSenhaObrigatoria();
			return new UsuarioAutenticado(autenticacao.getName(), roles, troca, imagem);
		}
	}

	@Schema(description = "Troca da própria senha")
	record TrocaDeSenha(@Schema(format = "password") String senhaAtual, @Schema(format = "password") String novaSenha) {

		@Override
		public String toString() {
			return "TrocaDeSenha[***]";
		}
	}

	@GetMapping("/csrf")
	@Operation(summary = "1. Obtém o token CSRF", description = "Não exige sessão. Grava o cookie XSRF-TOKEN e devolve o mesmo valor.")
	@ApiResponse(responseCode = "200", description = "Token disponível")
	TokenCsrf csrf(HttpServletRequest requisicao, HttpServletResponse resposta) {
		// Valor cru do token (o mesmo do cookie), que é o que o cabeçalho deve levar. O filtro CSRF deixa o token
		// adiado na requisição; se faltar, o repositório o carrega (e grava o cookie).
		Object adiado = requisicao.getAttribute(DeferredCsrfToken.class.getName());
		CsrfToken token = adiado instanceof DeferredCsrfToken d ? d.get() : repositorioCsrf.loadDeferredToken(requisicao, resposta).get();
		return new TokenCsrf(token.getHeaderName(), token.getToken());
	}

	@PostMapping(path = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "2. Entra com usuário e senha", description = "Exige o cabeçalho X-XSRF-TOKEN. Cria a sessão e troca o token CSRF.")
	@ApiResponse(responseCode = "200", description = "Sessão criada")
	@ApiResponse(responseCode = "400", description = "Corpo inválido", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "401", description = "Usuário ou senha incorretos (mensagem genérica)", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "403", description = "Token CSRF ausente ou inválido", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "503", description = "Não foi possível verificar as credenciais agora", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	UsuarioAutenticado login(@Valid @RequestBody Credenciais credenciais, HttpServletRequest requisicao, HttpServletResponse resposta) {
		Authentication autenticacao = servico.autenticar(credenciais.usuario(), credenciais.senha());
		return abrirSessao(autenticacao, requisicao, resposta);
	}

	/** Grava a autenticação na sessão (com novo identificador) e emite um novo token CSRF. */
	private UsuarioAutenticado abrirSessao(Authentication autenticacao, HttpServletRequest requisicao, HttpServletResponse resposta) {
		// Proteção contra fixação de sessão: se já havia sessão, ela recebe um novo identificador.
		fixacaoDeSessao.onAuthentication(autenticacao, requisicao, resposta);
		SecurityContext contexto = contextos.createEmptyContext();
		contexto.setAuthentication(autenticacao);
		contextos.setContext(contexto);
		repositorioDeContexto.saveContext(contexto, requisicao, resposta);

		// Emite um novo token CSRF depois do login. Com o repositório em cookie (double-submit), o par antigo
		// cookie+cabeçalho não é revogado no servidor; a proteção vem do SameSite=Strict e de outra origem não
		// conseguir ler nem gravar o cookie.
		repositorioCsrf.saveToken(repositorioCsrf.generateToken(requisicao), requisicao, resposta);
		return UsuarioAutenticado.de(autenticacao, imagemDe(autenticacao));
	}

	private ImagemDePerfil imagemDe(Authentication autenticacao) {
		return autenticacao.getPrincipal() instanceof ContaDaSessao conta ? imagens.imagem(conta.id()) : ImagemDePerfil.PADRAO;
	}

	@GetMapping("/eu")
	@Operation(summary = "3. Consulta o usuário da sessão e suas roles")
	@ApiResponse(responseCode = "200", description = "Usuário autenticado")
	@ApiResponse(responseCode = "401", description = "Sem sessão válida", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	UsuarioAutenticado eu(Authentication autenticacao) {
		return UsuarioAutenticado.de(autenticacao, imagemDe(autenticacao));
	}

	@PostMapping(path = "/senha", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "5. Troca a própria senha", description = """
			Exige sessão e o cabeçalho X-XSRF-TOKEN. Também é a troca obrigatória do primeiro acesso (senha temporária).
			Encerra as outras sessões da conta; a sessão atual continua, com novo identificador e novo token CSRF.
			Senha atual errada conta como tentativa de login (mesmo bloqueio temporário) e responde 400.""")
	@ApiResponse(responseCode = "200", description = "Senha trocada; devolve o usuário da sessão")
	@ApiResponse(responseCode = "400", description = "Senha atual não confere ou nova senha recusada (lista em erros)", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "401", description = "Sem sessão válida", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "403", description = "Token CSRF ausente ou inválido", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "A conta foi alterada por um gestor durante a troca", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	UsuarioAutenticado trocarSenha(@AuthenticationPrincipal ContaDaSessao conta, @RequestBody TrocaDeSenha corpo,
			HttpServletRequest requisicao, HttpServletResponse resposta) {
		servico.trocarSenha(conta, corpo.senhaAtual(), corpo.novaSenha());
		// Sessão atualizada com a nova versão da conta (as demais sessões dela deixam de valer).
		var atualizada = (ContaDaSessao) usuarios.loadUserByUsername(conta.getUsername());
		atualizada.eraseCredentials(); // o hash não fica na sessão (como no login)
		return abrirSessao(UsernamePasswordAuthenticationToken.authenticated(atualizada, null, atualizada.getAuthorities()), requisicao,
				resposta);
	}

	@PostMapping("/logout")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Operation(summary = "4. Encerra a sessão", description = "Exige o cabeçalho X-XSRF-TOKEN. Invalida a sessão e apaga os cookies de sessão e de CSRF.")
	@ApiResponse(responseCode = "204", description = "Sessão encerrada")
	@ApiResponse(responseCode = "401", description = "Sem sessão válida", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "403", description = "Token CSRF ausente ou inválido", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	void logout(Authentication autenticacao, HttpServletRequest requisicao, HttpServletResponse resposta) {
		new SecurityContextLogoutHandler().logout(requisicao, resposta, autenticacao);
		new CsrfLogoutHandler(repositorioCsrf).logout(requisicao, resposta, autenticacao);
		new CookieClearingLogoutHandler(cookieDeSessao).logout(requisicao, resposta, autenticacao);
	}

	/** Indisponibilidade ao verificar as credenciais (por exemplo, banco fora do ar): 503, com o detalhe só no log. */
	@ExceptionHandler(InternalAuthenticationServiceException.class)
	ResponseEntity<ProblemDetail> verificacaoIndisponivel(InternalAuthenticationServiceException excecao) {
		log.error("Falha ao verificar credenciais", excecao);
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE,
				"Não foi possível verificar as credenciais agora. Tente de novo em instantes.");
		problema.setTitle("Serviço indisponível");
		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(problema);
	}

	/** Falha de login: 401 com mensagem genérica, sem ecoar nada do que foi enviado. */
	@ExceptionHandler(BadCredentialsException.class)
	ResponseEntity<ProblemDetail> credenciaisRecusadas() {
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, ServicoDeAutenticacao.CREDENCIAIS_INVALIDAS);
		problema.setTitle("Não autenticado");
		return ResponseEntity.status(HttpStatus.UNAUTHORIZED).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(problema);
	}
}
