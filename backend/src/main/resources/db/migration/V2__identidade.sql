-- V2: identidade (TJ06a). Usuários locais e suas roles.
-- Roles confirmadas: Admin, Gerente, Supervisor e Operador (L-173). Não há cadastro público nem
-- gerenciamento de usuários nesta etapa; as contas de desenvolvimento são criadas pela aplicação
-- só no perfil dev com habilitação explícita.

CREATE TABLE usuarios (
    id                bigint      GENERATED ALWAYS AS IDENTITY,
    nome_usuario      text        NOT NULL,
    senha_hash        text        NOT NULL,
    ativo             boolean     NOT NULL DEFAULT true,
    -- Bloqueio temporário depois de tentativas erradas seguidas (proteção contra força bruta).
    tentativas_falhas integer     NOT NULL DEFAULT 0,
    bloqueado_ate     timestamptz,
    criado_em         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_usuarios PRIMARY KEY (id),
    -- Nome de usuário guardado normalizado (minúsculas, sem espaços nas pontas): único sem diferenciar caixa.
    CONSTRAINT uq_usuarios_nome_usuario UNIQUE (nome_usuario),
    CONSTRAINT ck_usuarios_nome_usuario CHECK (nome_usuario = lower(btrim(nome_usuario)) AND char_length(nome_usuario) BETWEEN 1 AND 100),
    CONSTRAINT ck_usuarios_senha_hash CHECK (char_length(senha_hash) > 0),
    CONSTRAINT ck_usuarios_tentativas_falhas CHECK (tentativas_falhas >= 0)
);

CREATE TABLE usuario_roles (
    usuario_id bigint NOT NULL,
    role       text   NOT NULL,
    -- A chave primária começa por usuario_id e também serve de índice para a chave estrangeira.
    CONSTRAINT pk_usuario_roles PRIMARY KEY (usuario_id, role),
    CONSTRAINT fk_usuario_roles_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
    CONSTRAINT ck_usuario_roles_role CHECK (role IN ('ADMIN', 'GERENTE', 'SUPERVISOR', 'OPERADOR'))
);
