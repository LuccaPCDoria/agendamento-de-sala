-- Inscrever uma reserva nesta tabela autoriza a exibição de seus dados acadêmicos no Mural.
create table mural_aulas (
  id uuid primary key default gen_random_uuid(),
  reserva_id uuid not null unique references reservas (id) on delete cascade,
  curso text not null check (char_length(btrim(curso)) between 1 and 120),
  periodo smallint not null check (periodo > 0),
  turno text not null check (turno in ('manha', 'tarde', 'noite')),
  disciplina text not null check (char_length(btrim(disciplina)) between 1 and 120),
  turma text not null check (char_length(btrim(turma)) between 1 and 80),
  bloco text not null check (char_length(btrim(bloco)) between 1 and 80),
  alunos_previstos integer check (alunos_previstos >= 0)
);

alter table mural_aulas enable row level security;

create index reservas_aprovadas_inicio_idx on reservas (inicio) where status = 'aprovada';
