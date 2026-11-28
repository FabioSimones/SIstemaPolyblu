# Sistema Polyline

Sistema web para gestão de processos industriais de PVC: laminação/recobrimento, extrusão, refilação, mistura, estoque, qualidade e manutenção.

## Estágio atual

**O repositório foi preparado, mas ainda não contém o código da aplicação.** A nova implementação em Java/Spring Boot e React/TypeScript **ainda não existe e não pode ser executada**. Não há telas, API, migrations nem testes neste repositório por enquanto.

| Etapa | Situação |
|---|---|
| TJ01: preparação do repositório (este README, `.gitignore`, `.gitattributes`) | Concluída |
| TJ02: ambiente de desenvolvimento (JDK e Node) | Não iniciada |
| TJ03: esqueleto do backend e banco de desenvolvimento | Não iniciada |
| TJ04: esqueleto do frontend | Não iniciada |
| TJ05: primeira prova interativa da interface | Não iniciada |
| TJ06 a TJ08: entrada, permissões, cadastro de perfis e testes de ponta a ponta | Não iniciadas |

Este README é atualizado ao fim de cada etapa.

## Stack planejada

As versões abaixo são **propostas**. Cada uma é reconferida na fonte oficial antes da instalação, na etapa que a introduz.

| Camada | Tecnologia | Versão proposta |
|---|---|---|
| Backend | Java + Spring Boot (monólito modular, organizado por domínio) | Java 25 LTS; Spring Boot 4.2.x |
| Persistência | PostgreSQL + Spring Data JPA + Flyway (migrations em SQL) | PostgreSQL 18.7 |
| Frontend | React + TypeScript + Vite | React 19.3; TypeScript 6.0; Vite 8 |
| Roteamento e dados no frontend | React Router; TanStack Query | 8.x; 5.x |
| Testes | JUnit + Testcontainers; Vitest; Playwright Test | conforme o BOM do Spring Boot e o `package-lock.json` |
| Build | Maven Wrapper; npm com `package-lock.json` | Maven 3.9; Node 24 LTS |
| Implantação futura | Docker numa VPS | a definir |

## Estrutura prevista

```
backend/    API Spring Boot (Maven Wrapper)
frontend/   interface React + TypeScript (Vite)
e2e/        testes de ponta a ponta (Playwright Test)
infra/      Docker Compose de desenvolvimento e, depois, Dockerfile de implantação
```

As pastas serão criadas nas etapas TJ03 (`backend/`, `infra/`), TJ04 (`frontend/`) e TJ08 (`e2e/`).

## Como executar

Ainda não há o que executar. Esta seção receberá os comandos quando o esqueleto do backend e do frontend existir.

## Configuração e segredos

- Credenciais (senhas de banco, contas de desenvolvimento, chaves) **nunca** entram no repositório.
- Os exemplos de configuração terão valores fictícios (por exemplo, `.env.example`). A configuração real fica só na máquina de quem executa.

## Como contribuir

- Cada commit identifica a etapa, por exemplo `TJ03: esqueleto do backend Spring Boot`.
- Antes do commit: executar as verificações da etapa e revisar o diff, inclusive em busca de credenciais e arquivos locais.
- Sem force push e sem contornar a proteção da branch `main`.

## Licença

Ainda não definida.
