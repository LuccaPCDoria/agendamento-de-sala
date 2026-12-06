-- Execute depois de dados-demo.sql e da migração do Mural; pode rodar mais de uma vez.
with catalogo(finalidade, curso, periodo, disciplina, turma, bloco, alunos_previstos) as (
  values
    ('[DEMO] Aula de pesquisa bibliográfica', 'Letras', 2, 'Pesquisa Bibliográfica', 'LET-2', 'Bloco A', 12),
    ('[DEMO] Aula prática de química', 'Química', 3, 'Química Experimental', 'QUI-3', 'Bloco B', 14),
    ('[DEMO] Experimento de física: óptica', 'Física', 2, 'Óptica', 'FIS-2', 'Bloco B', 15),
    ('[DEMO] Aula de programação em Python', 'Sistemas de Informação', 1, 'Programação em Python', 'SI-1', 'Bloco B', 16),
    ('[DEMO] Prática de biologia: microscopia', 'Ciências Biológicas', 3, 'Microscopia', 'BIO-3', 'Bloco B', 14),
    ('[DEMO] Aula de introdução à eletrônica', 'Engenharia Elétrica', 2, 'Introdução à Eletrônica', 'EE-2', 'Bloco B', 15),
    ('[DEMO] Oficina de robótica', 'Engenharia Elétrica', 4, 'Robótica', 'EE-4', 'Bloco B', 16)
), aulas as (
  select r.id, c.*, case
    when (r.inicio at time zone 'America/Sao_Paulo')::time < time '12:00' then 'manha'
    when (r.inicio at time zone 'America/Sao_Paulo')::time < time '18:00' then 'tarde'
    else 'noite'
  end as turno
  from reservas r
  join catalogo c on c.finalidade = r.finalidade
  join salas s on s.id = r.sala_id and s.ativa and s.nome like '% (Demo)'
  join perfis p on p.id = r.usuario_id and p.ativo and p.email like '%@demo.example.com'
  where r.status = 'aprovada'
)
insert into mural_aulas (reserva_id, curso, periodo, turno, disciplina, turma, bloco, alunos_previstos)
select id, curso, periodo, turno, disciplina, turma, bloco, alunos_previstos
from aulas
on conflict (reserva_id) do nothing;
