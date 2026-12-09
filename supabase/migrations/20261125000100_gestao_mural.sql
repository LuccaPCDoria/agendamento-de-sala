alter table mural_aulas
  add column status text not null default 'publicada'
    check (status in ('publicada', 'inativa', 'desatualizada', 'cancelada')),
  add column motivo_cancelamento text check (char_length(motivo_cancelamento) <= 500),
  add column aviso_iniciado_em timestamptz,
  add column aviso jsonb;

create table mural_turma_alunos (
  curso text not null check (char_length(curso) between 1 and 120),
  periodo smallint not null check (periodo > 0),
  turno text not null check (turno in ('manha', 'tarde', 'noite')),
  turma text not null check (char_length(turma) between 1 and 80),
  email text not null check (char_length(email) between 3 and 254),
  primary key (curso, periodo, turno, turma, email)
);

alter table mural_turma_alunos enable row level security;
