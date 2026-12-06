with referencias as (
  select p.id as professor, s.id as sala
  from perfis p cross join salas s
  where p.email = 'ana.souza@demo.example.com' and s.nome = 'Sala 301 (Treino do Mural)'
), horarios as (
  select referencias.*, (
    date_trunc('week', now() at time zone 'America/Sao_Paulo')::date
    + (7 * semanas) + time '18:30'
  ) at time zone 'America/Sao_Paulo' as inicio
  from referencias cross join generate_series(1, 4) semanas
), reservas_novas as (
  insert into reservas (sala_id, usuario_id, inicio, fim, status, finalidade)
  select sala, professor, inicio, inicio + interval '1 hour', 'aprovada', 'Banco de Dados'
  from horarios returning id
)
insert into mural_aulas (reserva_id, curso, periodo, turno, disciplina, turma, bloco, alunos_previstos)
select id, 'Sistemas de Informação', 3, 'noite', 'Banco de Dados', 'SI-3A', 'Bloco C', 32
from reservas_novas;
