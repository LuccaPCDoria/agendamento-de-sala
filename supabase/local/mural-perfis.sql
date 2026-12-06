insert into auth.users (email, encrypted_password, email_confirmed_at)
values ('aluno@demo.example.com', extensions.crypt('Demo@2026', extensions.gen_salt('bf', 10)), now());

insert into perfis (id, nome, email, papel)
select id, 'Aluno Demo', email, 'aluno' from auth.users where email = 'aluno@demo.example.com';

insert into mural_turma_alunos (curso, periodo, turno, turma, email)
values ('sistemas de informação', 3, 'noite', 'si-3a', 'aluno@demo.example.com');

with sala as (
  insert into salas (nome, tipo, capacidade) values ('Sala 301 (Treino do Mural)', 'laboratorio', 40) returning id
), aulas(disciplina, curso, periodo, turma, hora) as (
  values ('Banco de Dados', 'Sistemas de Informação', 3, 'SI-3A', time '18:30'),
         ('Redes de Computadores', 'Sistemas de Informação', 3, 'SI-3A', time '20:00'),
         ('Informática Aplicada', 'Administração', 2, 'ADM-2A', time '16:00')
), reservas_novas as (
  insert into reservas (sala_id, usuario_id, inicio, fim, status, finalidade)
  select sala.id, p.id,
    ((now() at time zone 'America/Sao_Paulo')::date + a.hora) at time zone 'America/Sao_Paulo',
    ((now() at time zone 'America/Sao_Paulo')::date + a.hora + interval '1 hour') at time zone 'America/Sao_Paulo',
    'aprovada', a.disciplina
  from sala cross join aulas a cross join perfis p where p.email = 'ana.souza@demo.example.com'
  returning id, finalidade
)
insert into mural_aulas (reserva_id, curso, periodo, turno, disciplina, turma, bloco, alunos_previstos)
select r.id, a.curso, a.periodo, case when a.hora >= time '18:00' then 'noite' else 'tarde' end,
  a.disciplina, a.turma, 'Bloco C', 32
from reservas_novas r join aulas a on a.disciplina = r.finalidade;
