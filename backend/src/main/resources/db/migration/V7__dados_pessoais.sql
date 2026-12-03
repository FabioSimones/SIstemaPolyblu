-- V7: dados pessoais das contas (2026-12-02). Tabela 1:1 própria, com versão própria: alterar telefone, e-mail ou
-- apelido não toca em usuarios.versao, que é a "geração" das sessões (V5). Assim a edição dos dados pessoais não
-- encerra sessões, e os dados ficam fora do caminho do login e da sessão.
--
-- Contas anteriores não têm linha aqui ("Não informado"); nada é inventado. Nome completo e data de nascimento são
-- obrigatórios no cadastro novo e não podem ser apagados depois de informados, mas a regra fica na aplicação: no banco
-- são anuláveis, para que uma conta antiga possa receber só o telefone, por exemplo, sem dado inventado.
-- Campo opcional vazio é gravado como NULL (os CHECKs recusam texto vazio). E-mail sem unicidade: não decidido.
-- Data futura é recusada na aplicação (current_date não serve em CHECK).
CREATE TABLE usuario_dados_pessoais (
    usuario_id      bigint      NOT NULL,
    nome_completo   text,
    apelido         text,
    data_nascimento date,
    email           text,
    telefone        text,
    versao          integer     NOT NULL DEFAULT 1,
    atualizado_em   timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_usuario_dados_pessoais PRIMARY KEY (usuario_id),
    -- Sem cascata, como o histórico (V5): usuários não são apagados.
    CONSTRAINT fk_usuario_dados_pessoais_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
    CONSTRAINT ck_usuario_dados_pessoais_nome_completo CHECK (nome_completo = btrim(nome_completo) AND char_length(nome_completo) BETWEEN 1 AND 150),
    CONSTRAINT ck_usuario_dados_pessoais_apelido CHECK (apelido = btrim(apelido) AND char_length(apelido) BETWEEN 1 AND 50),
    CONSTRAINT ck_usuario_dados_pessoais_nascimento CHECK (data_nascimento >= DATE '1900-01-01'),
    -- Forma mínima: um só @, sem espaços, algo antes do @, um ponto depois e pelo menos 2 caracteres no fim.
    CONSTRAINT ck_usuario_dados_pessoais_email CHECK (email = lower(btrim(email)) AND char_length(email) <= 254
        AND email LIKE '_%@_%.__%' AND email NOT LIKE '% %'
        AND char_length(email) - char_length(replace(email, '@', '')) = 1),
    -- Só dígitos: DDD e número (10 ou 11), com o 55 opcional (até 13).
    CONSTRAINT ck_usuario_dados_pessoais_telefone CHECK (telefone ~ '^[0-9]{10,13}$'),
    CONSTRAINT ck_usuario_dados_pessoais_versao CHECK (versao >= 1)
);

-- Histórico: nova ação, sem os valores (o histórico não pode ser corrigido nem apagado). "para" guarda só os nomes
-- dos campos alterados, por exemplo "telefone,apelido".
ALTER TABLE usuario_eventos
    DROP CONSTRAINT ck_usuario_eventos_acao,
    ADD CONSTRAINT ck_usuario_eventos_acao CHECK (acao IN ('CADASTRO', 'ALTERACAO_DO_USUARIO', 'TROCA_DE_PERFIL', 'INATIVACAO',
        'REATIVACAO', 'SENHA_TEMPORARIA', 'TROCA_DE_SENHA', 'ALTERACAO_DOS_DADOS_PESSOAIS')),
    DROP CONSTRAINT ck_usuario_eventos_detalhe,
    ADD CONSTRAINT ck_usuario_eventos_detalhe CHECK (CASE acao
        WHEN 'CADASTRO' THEN de IS NULL AND para IS NOT NULL
        WHEN 'ALTERACAO_DO_USUARIO' THEN de IS NOT NULL AND para IS NOT NULL
        WHEN 'TROCA_DE_PERFIL' THEN de IS NOT NULL AND para IS NOT NULL
        WHEN 'ALTERACAO_DOS_DADOS_PESSOAIS' THEN de IS NULL AND para IS NOT NULL AND para ~ '^(nome_completo|apelido|data_nascimento|email|telefone)(,(nome_completo|apelido|data_nascimento|email|telefone))*$'
        ELSE de IS NULL AND para IS NULL END);
