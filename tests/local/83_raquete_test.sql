-- =====================================================================
-- A raquete do jogador
--
--   1. quem nunca escolheu nada tem uma raquete válida;
--   2. mudar uma peça não mexe nas outras;
--   3. peça, estilo ou cor que não existe é recusado;
--   4. a escolha chega ao resumo do perfil;
--   5. o app antigo continua conseguindo trocar as duas cores dele;
--   6. sem login, ninguém muda nada.
-- =====================================================================
begin;

insert into auth.users (id, email, raw_user_meta_data)
values ('83830000-0000-0000-0000-000000000083', 'raquete@teste.local',
        '{"username":"raquete_teste","full_name":"Rita Raquete"}'::jsonb);

create or replace function pg_temp.recusa(p jsonb) returns boolean
language plpgsql as $$
begin
  perform public.update_my_racket(p);
  return false;
exception when sqlstate 'NQ019' then
  return true;
end $$;

select set_config('request.jwt.claim.sub', '83830000-0000-0000-0000-000000000083', true);

do $$
declare v jsonb;
begin
  select racket into v from public.profiles where id = '83830000-0000-0000-0000-000000000083';
  assert public.racket_is_valid(v), format('a raquete padrão precisa ser válida: %s', v);

  v := public.update_my_racket('{"model":"madeira","court":"grass"}');
  v := public.update_my_racket('{"damper":"anel","damper_color":"#EE9BB0"}');
  assert v ->> 'model' = 'madeira' and v ->> 'court' = 'grass',
    format('mudar o antivibrador não pode desfazer o modelo: %s', v);
  assert v ->> 'damper' = 'anel', 'antivibrador trocado';

  assert pg_temp.recusa('{"model":"titanio"}'),        'modelo que não existe';
  assert pg_temp.recusa('{"court":"carpete"}'),        'piso que não existe';
  assert pg_temp.recusa('{"paint":"degrade"}'),        'pintura que não existe';
  assert pg_temp.recusa('{"damper":"estrela"}'),       'antivibrador que não existe';
  assert pg_temp.recusa('{"accent":"#123456"}'),       'cor fora da paleta';
  assert pg_temp.recusa('{"frame":null}'),             'peça vazia';
  assert pg_temp.recusa('{"patrocinio":"x"}'),         'peça desconhecida';
  assert pg_temp.recusa('[]'),                         'não é uma raquete';
  assert pg_temp.recusa(null),                         'nada';

  v := public.my_profile_summary() -> 'profile' -> 'racket';
  assert v ->> 'model' = 'madeira', format('o resumo traz a raquete: %s', v);

  perform public.update_my_profile(null, '#5C3D8F', '#FFFFFF');
  v := public.my_profile_summary() -> 'profile';
  assert v -> 'racket' ->> 'frame' = '#5C3D8F', 'cor trocada pelo app antigo vale na raquete';
  assert v -> 'racket' ->> 'model' = 'madeira', 'e não apaga o resto';

  perform public.update_my_racket('{"frame":"#F2C230"}');
  assert public.my_profile_summary() -> 'profile' ->> 'racket_frame_color' = '#F2C230',
    'a coluna antiga acompanha a raquete';

  assert (select count(*) from public.racket_palette) = 16, 'a paleta antiga saiu';
end $$;

select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  perform public.update_my_racket('{"model":"classica"}');
  assert false, 'sem login não muda raquete';
exception when sqlstate 'NQ001' then null;
end $$;

rollback;
\echo '✔ raquete do jogador'
