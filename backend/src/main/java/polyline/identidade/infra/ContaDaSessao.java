package polyline.identidade.infra;

import java.util.Collection;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.User;

/**
 * Usuário guardado na sessão: além do nome e das roles, o id e a versão da conta no momento do login. A sessão vale
 * enquanto a conta continuar ativa e com a mesma versão (ver {@code VerificacaoDaSessao}).
 *
 * <p>Com troca de senha obrigatória, a sessão nasce sem roles: as regras de acesso dos módulos a recusam, e só as
 * rotas que exigem apenas autenticação (consultar a sessão, sair, trocar a senha) respondem.
 */
public final class ContaDaSessao extends User implements polyline.identidade.ContaAutenticada {

	private final long id;
	private final int versao;
	private final boolean trocaDeSenhaObrigatoria;

	ContaDaSessao(long id, String nomeUsuario, String senhaHash, boolean ativo, int versao, boolean trocaDeSenhaObrigatoria,
			Collection<? extends GrantedAuthority> autoridades) {
		super(nomeUsuario, senhaHash, ativo, true, true, true, autoridades);
		this.id = id;
		this.versao = versao;
		this.trocaDeSenhaObrigatoria = trocaDeSenhaObrigatoria;
	}

	@Override
	public long id() {
		return id;
	}

	public int versao() {
		return versao;
	}

	public boolean trocaDeSenhaObrigatoria() {
		return trocaDeSenhaObrigatoria;
	}

	// User compara só o nome; a versão também distingue duas sessões da mesma conta.
	@Override
	public boolean equals(Object outro) {
		return outro instanceof ContaDaSessao c && super.equals(c) && c.id == id && c.versao == versao;
	}

	@Override
	public int hashCode() {
		return super.hashCode();
	}
}
