package polyline.identidade;

/** Conta da sessão atual, para os módulos que precisam só do id (por exemplo, o mural). */
public interface ContaAutenticada {

	long id();
}
