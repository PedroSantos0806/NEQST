-- =====================================================================
-- A raquete do jogador, montada peça por peça.
--
-- Eram duas cores. Agora são nove escolhas: modelo, piso do fundo,
-- pintura (estilo e duas cores), cordas, cabo e antivibrador (estilo e
-- cor). Vão num jsonb porque sempre são lidas e gravadas juntas.
--
-- `frame` e `grip` continuam sendo chaves da raquete, com o mesmo
-- sentido de antes, para o app já aberto no celular de alguém seguir
-- desenhando a fila até ser recarregado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. A paleta: só da raquete, nunca de tela (marca/README.md)
-- ---------------------------------------------------------------------
insert into public.racket_palette (color, name, sort_order) values
  ('#F6F1E6', 'Areia',         1),
  ('#FFFFFF', 'Branco',        2),
  ('#111111', 'Preto',         3),
  ('#0F271D', 'Verde escuro',  4),
  ('#173F2E', 'Verde',         5),
  ('#2C7A50', 'Verde claro',   6),
  ('#95D800', 'Limão',         7),
  ('#F2C230', 'Amarelo',       8),
  ('#CE5D35', 'Laranja',       9),
  ('#B5252B', 'Vermelho',     10),
  ('#6A1E33', 'Vinho',        11),
  ('#EE9BB0', 'Rosa',         12),
  ('#5C3D8F', 'Roxo',         13),
  ('#1C2C54', 'Azul marinho', 14),
  ('#39678C', 'Azul',         15),
  ('#8CC4E4', 'Azul claro',   16)
on conflict (color) do update set name = excluded.name, sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------
-- 2. O que é uma raquete válida
--
-- As opções de cada peça moram aqui. As cores ficam na paleta, que é
-- tabela, e quem confere é update_my_racket.
-- ---------------------------------------------------------------------
create or replace function public.racket_is_valid(p_racket jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(p_racket) = 'object' then coalesce(
    p_racket ?& array['model', 'court', 'paint', 'frame', 'accent',
                          'strings', 'grip', 'damper', 'damper_color']
    and p_racket - array['model', 'court', 'paint', 'frame', 'accent',
                         'strings', 'grip', 'damper', 'damper_color'] = '{}'::jsonb
    and p_racket ->> 'model'  in ('classica', 'potencia', 'madeira')
    and p_racket ->> 'court'  in ('clay', 'grass', 'hard')
    and p_racket ->> 'paint'  in ('lisa', 'ombros', 'topo', 'laterais',
                                  'faixas', 'metade', 'base', 'filete')
    and p_racket ->> 'damper' in ('bolinha', 'anel', 'quadrado', 'longo', 'sem')
    and p_racket ->> 'frame'        ~ '^#[0-9A-F]{6}$'
    and p_racket ->> 'accent'       ~ '^#[0-9A-F]{6}$'
    and p_racket ->> 'strings'      ~ '^#[0-9A-F]{6}$'
    and p_racket ->> 'grip'         ~ '^#[0-9A-F]{6}$'
    and p_racket ->> 'damper_color' ~ '^#[0-9A-F]{6}$',
    false) else false end;
$$;

-- ---------------------------------------------------------------------
-- 3. A coluna, e as cores antigas levadas para a mais próxima
--
-- Só na primeira vez: rodar de novo não pode desfazer escolha de
-- ninguém. O padrão antigo (ocre com giz) vira o padrão novo.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'profiles'
                   and column_name = 'racket') then
    alter table public.profiles add column racket jsonb not null default
      '{"model":"classica","court":"clay","paint":"ombros","frame":"#F6F1E6","accent":"#0F271D","strings":"#F6F1E6","grip":"#0F271D","damper":"bolinha","damper_color":"#95D800"}'::jsonb;

    with de_para (antiga, nova) as (values
      ('#C49051', '#F2C230'),
      ('#F1ECEF', '#F6F1E6'),
      ('#B13F16', '#CE5D35'),
      ('#6D9CB7', '#8CC4E4'),
      ('#D0C0C9', '#EE9BB0'),
      ('#74B69D', '#2C7A50')
    )
    update public.profiles p
       set racket = p.racket || jsonb_build_object(
                      'frame',   coalesce((select nova from de_para where antiga = upper(p.racket_frame_color)), '#F6F1E6'),
                      'grip',    coalesce((select nova from de_para where antiga = upper(p.racket_grip_color)), '#0F271D'),
                      'strings', coalesce((select nova from de_para where antiga = upper(p.racket_grip_color)), '#F6F1E6'))
     where (upper(p.racket_frame_color), upper(p.racket_grip_color)) <> ('#C49051', '#F1ECEF');

    update public.profiles
       set racket_frame_color = racket ->> 'frame',
           racket_grip_color  = racket ->> 'grip';
  end if;
end $$;

alter table public.profiles alter column racket_frame_color set default '#F6F1E6';
alter table public.profiles alter column racket_grip_color  set default '#0F271D';

do $$ begin
  alter table public.profiles
    add constraint profiles_racket_valid check (public.racket_is_valid(racket));
exception when duplicate_object then null; end $$;

comment on column public.profiles.racket is
  'A raquete do jogador, peça por peça. Só update_my_racket escreve.';

delete from public.racket_palette
 where color in ('#C49051', '#F1ECEF', '#B13F16', '#6D9CB7', '#D0C0C9', '#74B69D');

-- ---------------------------------------------------------------------
-- 4. Mudar a própria raquete
--
-- Recebe só o que mudou: dois toques seguidos em peças diferentes não
-- desfazem um ao outro.
-- ---------------------------------------------------------------------
create or replace function public.update_my_racket(p_changes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_racket jsonb;
begin
  if v_user is null then
    raise exception 'Autenticação obrigatória' using errcode = 'NQ001';
  end if;

  if p_changes is null or jsonb_typeof(p_changes) <> 'object' then
    raise exception 'Raquete inválida' using errcode = 'NQ019';
  end if;

  select p.racket || p_changes into v_racket
  from public.profiles p where p.id = v_user
  for update;

  if not public.racket_is_valid(v_racket) then
    raise exception 'Raquete inválida' using errcode = 'NQ019';
  end if;

  if exists (select 1
             from unnest(array['frame', 'accent', 'strings', 'grip', 'damper_color']) k
             where p_changes ? k
               and not exists (select 1 from public.racket_palette rp
                               where rp.color = p_changes ->> k)) then
    raise exception 'Cor fora da paleta' using errcode = 'NQ019';
  end if;

  update public.profiles p
     set racket             = v_racket,
         racket_frame_color = v_racket ->> 'frame',
         racket_grip_color  = v_racket ->> 'grip'
   where p.id = v_user;

  return v_racket;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. As funções que já existiam, agora com a raquete inteira
-- ---------------------------------------------------------------------
create or replace function public.update_my_profile(
  p_full_name   text default null,
  p_frame_color text default null,
  p_grip_color  text default null,
  p_avatar_tone smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_row  public.profiles%rowtype;
begin
  if v_user is null then
    raise exception 'Autenticação obrigatória' using errcode = 'NQ001';
  end if;

  if p_frame_color is not null
     and not exists (select 1 from public.racket_palette rp
                     where rp.color = upper(p_frame_color) and rp.for_frame) then
    raise exception 'Cor de aro fora da paleta: %', p_frame_color using errcode = 'NQ019';
  end if;

  if p_grip_color is not null
     and not exists (select 1 from public.racket_palette rp
                     where rp.color = upper(p_grip_color) and rp.for_grip) then
    raise exception 'Cor de grip fora da paleta: %', p_grip_color using errcode = 'NQ019';
  end if;

  update public.profiles p
     set full_name          = coalesce(nullif(trim(p_full_name), ''), p.full_name),
         racket_frame_color = coalesce(upper(p_frame_color), p.racket_frame_color),
         racket_grip_color  = coalesce(upper(p_grip_color), p.racket_grip_color),
         avatar_tone        = coalesce(p_avatar_tone, p.avatar_tone),
         racket             = p.racket || jsonb_strip_nulls(jsonb_build_object(
                                'frame', upper(p_frame_color),
                                'grip',  upper(p_grip_color)))
   where p.id = v_user
  returning * into v_row;

  return jsonb_build_object(
    'user_id',            v_row.id,
    'username',           v_row.username,
    'full_name',          v_row.full_name,
    'initials',           public.initials_of(v_row.full_name),
    'avatar_tone',        v_row.avatar_tone,
    'racket_frame_color', v_row.racket_frame_color,
    'racket_grip_color',  v_row.racket_grip_color,
    'racket',             v_row.racket
  );
end;
$$;

create or replace function public.my_profile_summary()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'profile', (
      select jsonb_build_object(
        'user_id',            p.id,
        'username',           p.username,
        'full_name',          p.full_name,
        'email',              p.email,
        'avatar_url',         p.avatar_url,
        'role',               p.role,
        'created_at',         p.created_at,
        'avatar_tone',        p.avatar_tone,
        'racket_frame_color', p.racket_frame_color,
        'racket_grip_color',  p.racket_grip_color,
        'racket',             p.racket
      )
      from public.profiles p where p.id = auth.uid()
    ),
    'stats', (
      select jsonb_build_object(
        'matches_played', count(*)::integer,
        'minutes_played', coalesce(sum(
          greatest(round(extract(epoch from (e.ended_at - e.started_at)) / 60)::integer, 0)
        ), 0)::integer,
        'courts_visited', count(distinct e.court_id)::integer,
        'last_match_at',  max(e.ended_at)
      )
      from public.queue_entry_members m
      join public.queue_entries e on e.id = m.entry_id
      where m.user_id = auth.uid() and e.status = 'done' and e.ended_at is not null
    ),
    'active_entries', public.my_active_entries()
  );
$$;

-- Igual à de 20261107120000, só que a raquete sai inteira do perfil.
create or replace function public.court_queue_items(p_court_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with court as (
    select c.id, c.slot_minutes,
           c.handover_phase, c.handover_until,
           c.changeover_seconds as handover_cost,
           (c.pause_kind is not null or c.armed_pause_kind is not null) as frozen,
           (select count(*) from public.matches mt
             where mt.court_id = c.id and mt.ended_at is null) as live,
           (select greatest(0, floor(extract(epoch from (mt.expires_at - now())))::integer)
              from public.matches mt
             where mt.court_id = c.id and mt.ended_at is null
             limit 1) as remaining
    from public.courts c where c.id = p_court_id
  ),
  gap as (
    select case
             when frozen then null
             when live > 0 then coalesce(remaining, 0) + handover_cost
             when handover_phase is not null and handover_until > now()
               then greatest(0, ceil(extract(epoch from (handover_until - now())))::integer)
             else 0
           end as to_head,
           slot_minutes * 60 + handover_cost as per_turn
    from court
  ),
  q as (
    select qp.entry_id, qp.position, qp.status, e.first_joined_at as joined_at,
           e.call_expires_at, e.is_offline, e.offline_label, e.turn_number,
           e.party_name, e.party_size, e.source,
           coalesce(
             (select pr.racket
                from public.queue_entry_members mm
                join public.profiles pr on pr.id = mm.user_id
               where mm.entry_id = qp.entry_id and mm.is_active and mm.role = 'owner'
               limit 1),
             case when e.is_offline
                  then jsonb_build_object('frame', '#9AA39C', 'grip', '#F1ECEF') end
           ) as racket,
           public.match_side_players(qp.entry_id) as players
    from public.queue_positions qp
    join public.queue_entries e on e.id = qp.entry_id
    where qp.court_id = p_court_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'entry_id',    q.entry_id,
        'position',    q.position,
        'position_label', q.position || 'º',
        'group_size',  public.entry_size(q.entry_id),
        'group_label', case when q.party_name is not null
                              then public.party_label(q.party_size)
                            when q.is_offline then 'Sem app'
                            else public.group_label(jsonb_array_length(q.players)) end,
        'mode_label',  case when q.party_name is not null
                              then public.party_label(q.party_size)
                            when q.is_offline then 'Sem app'
                            else public.group_label(jsonb_array_length(q.players)) end,
        'party_name',  q.party_name,
        'party_members', public.party_members(q.entry_id),
        'source',      q.source,
        'status',      q.status,
        'is_called',   q.status = 'ready',
        'is_being_called', q.entry_id = (select handover_entry_id from public.courts
                                          where id = p_court_id),
        'call_expires_at', q.call_expires_at,
        'joined_at',   q.joined_at,
        'turn_number', q.turn_number,
        'teams_ahead', (q.position - 1) + coalesce((select live from court), 0),
        'is_mine',     exists (
                         select 1 from public.queue_entry_members mm
                         where mm.entry_id = q.entry_id and mm.user_id = auth.uid() and mm.is_active
                       ),
        'is_offline',  q.is_offline,
        'offline_label', q.offline_label,
        'racket',      q.racket,
        'players',     q.players,
        'team_label',  public.entry_label(q.entry_id),
        'stack', (
          select coalesce(jsonb_agg(s.racket order by s.position), '[]'::jsonb)
          from (
            select q2.racket, q2.position
            from q q2
            where q2.position <= q.position and q2.racket is not null
            order by q2.position desc
            limit 5
          ) s
        ),
        'stack_more', greatest(q.position - 5, 0),
        'eta_seconds', case when (select to_head from gap) is null then null
                            else (select to_head from gap)
                                 + (q.position - 1) * (select per_turn from gap)
                       end
      )
      order by q.position
    ),
    '[]'::jsonb
  )
  from q;
$$;

-- ---------------------------------------------------------------------
-- 6. Permissões
-- ---------------------------------------------------------------------
-- O check da coluna roda com o papel de quem escreve no perfil: sem este
-- grant, trocar o próprio nome direto na tabela falharia.
revoke all on function public.racket_is_valid(jsonb) from public, anon, authenticated;
grant execute on function public.racket_is_valid(jsonb) to authenticated, service_role;

revoke all on function public.update_my_racket(jsonb) from public, anon, authenticated;
grant execute on function public.update_my_racket(jsonb) to authenticated;
