-- V3: restrições adicionais de identidade (revisões da TJ06a). A V2 não é editada.
-- Nome de usuário: só letras minúsculas ASCII, dígitos, ponto, sublinhado e hífen. Evita divergência entre a
-- normalização do Java e a do PostgreSQL com caracteres Unicode, e nomes visualmente iguais (homógrafos).
ALTER TABLE usuarios
    ADD CONSTRAINT ck_usuarios_nome_usuario_caracteres CHECK (nome_usuario ~ '^[a-z0-9._-]{1,100}$');

-- Hash de senha: só BCrypt, no formato do DelegatingPasswordEncoder ({bcrypt}$2...). Impede que um registro
-- inserido por fora com algoritmo fraco ({noop}, {MD5}...) passe a valer.
ALTER TABLE usuarios
    ADD CONSTRAINT ck_usuarios_senha_hash_bcrypt CHECK (senha_hash LIKE '{bcrypt}$2%');
