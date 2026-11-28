/**
 * Infraestrutura transversal (tratamento de erros, segurança, documentação da API). Módulo aberto:
 * os módulos de negócio podem usar seus tipos sem que isso conte como violação de fronteira.
 */
@ApplicationModule(type = ApplicationModule.Type.OPEN)
package polyline.plataforma;

import org.springframework.modulith.ApplicationModule;
