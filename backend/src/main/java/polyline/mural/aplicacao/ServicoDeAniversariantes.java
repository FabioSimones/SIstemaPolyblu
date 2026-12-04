package polyline.mural.aplicacao;

import java.text.Collator;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import polyline.identidade.Aniversariantes;
import polyline.identidade.Aniversariantes.Aniversariante;
import polyline.identidade.ImagemDePerfil;
import polyline.mural.infra.ApresentacoesJdbc;

/**
 * Aniversariantes do mês corrente no fuso da empresa (relógio injetado). Ordem: dia, nome (ordem alfabética do
 * português) e conta, para o desempate ser estável. Nascido em 29 de fevereiro aparece em fevereiro com o dia 29; em
 * ano não bissexto não há "hoje" para ele (nenhuma comemoração em outra data).
 */
@Service
public class ServicoDeAniversariantes {

	/** Item do mural: sem ano, idade, contatos nem id. */
	public record Item(String nome, int dia, int mes, boolean hoje, ImagemDePerfil imagem) {
	}

	/** {@code apresentarModal}: há aniversariantes hoje e a modal de hoje ainda não foi apresentada a quem consulta. */
	public record Mural(int mes, int dia, boolean apresentarModal, List<Item> aniversariantes) {
	}

	private final Aniversariantes aniversariantes;
	private final ApresentacoesJdbc apresentacoes;
	private final Clock relogio;

	public ServicoDeAniversariantes(Aniversariantes aniversariantes, ApresentacoesJdbc apresentacoes, Clock relogio) {
		this.aniversariantes = aniversariantes;
		this.apresentacoes = apresentacoes;
		this.relogio = relogio;
	}

	public Mural doMes(long conta) {
		LocalDate hoje = LocalDate.now(relogio);
		Collator alfabetica = Collator.getInstance(Locale.of("pt", "BR"));
		List<Item> itens = aniversariantes.doMes(hoje.getMonthValue()).stream()
			.sorted(Comparator.comparingInt(Aniversariante::dia).thenComparing(Aniversariante::nome, alfabetica)
				.thenComparingLong(Aniversariante::conta))
			.map(a -> new Item(a.nome(), a.dia(), a.mes(), a.dia() == hoje.getDayOfMonth(), a.imagem()))
			.toList();
		boolean algumHoje = itens.stream().anyMatch(Item::hoje);
		return new Mural(hoje.getMonthValue(), hoje.getDayOfMonth(), algumHoje && !apresentacoes.apresentada(conta, hoje), itens);
	}

	@Transactional
	public void registrarApresentacao(long conta) {
		apresentacoes.registrar(conta, LocalDate.now(relogio));
	}
}
