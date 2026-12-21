-- =====================================================================
-- PROYECTO CAFÉ RADIO — MUSIC HUB SCHEMA (100% AISLADO DE MARKDOWN)
-- Ejecutar en Supabase SQL Editor del proyecto PROYECTO CAFÉ
-- (gmothqjjqvbxshvvlbrq). NO ejecutar en el Supabase de MarkDown.
-- =====================================================================

-- =====================================================================
-- Tablas para el Reproductor de Música (tipo Spotify) en markDown (/musica)
-- Permite sincronizar playlists y favoritos ("Me Gusta") entre PC y celular.
-- Si aún no ejecutas este script, el reproductor funciona igualmente con localStorage.
-- Ejecuta este script una sola vez en Supabase -> SQL Editor.
-- =====================================================================

create table if not exists public.music_playlists (
  id text primary key,
  name text not null,
  description text not null default '',
  track_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.music_favorites (
  track_id text primary key,
  added_at timestamptz not null default now()
);

-- Habilitar Row Level Security (RLS)
alter table public.music_playlists enable row level security;
alter table public.music_favorites enable row level security;

-- Políticas de acceso (coherentes con el resto de markDown Hub)
drop policy if exists "Allow all music_playlists" on public.music_playlists;
create policy "Allow all music_playlists"
  on public.music_playlists
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow all music_favorites" on public.music_favorites;
create policy "Allow all music_favorites"
  on public.music_favorites
  for all
  to anon, authenticated
  using (true)
  with check (true);


-- =====================================================================
-- Tabla de estado de reproducción sincronizado ("Spotify Connect" privado)
-- Sincroniza en tiempo real la canción actual, cola, posición, play/pause,
-- shuffle, repeat y dispositivo activo entre:
--   1. Página Web Desktop (/musica)
--   2. Página Web Móvil (/musica)
--   3. Deck Lateral (Extensión Chrome Sidepanel / Popup)
-- Ejecuta este script una sola vez en Supabase -> SQL Editor.
-- =====================================================================

create table if not exists public.music_playback_state (
  id text primary key default 'default',
  current_track_id text,
  current_track jsonb,
  queue_tracks jsonb not null default '[]'::jsonb,
  current_index integer not null default -1,
  is_playing boolean not null default false,
  position_seconds double precision not null default 0,
  duration_seconds double precision not null default 0,
  shuffle boolean not null default false,
  repeat_mode text not null default 'off',
  volume double precision not null default 0.85,
  is_muted boolean not null default false,
  active_device_id text,
  active_device_name text,
  command_seq bigint not null default 0,
  updated_at timestamptz not null default now()
);

-- Fila inicial por defecto (singleton para el servicio privado)
insert into public.music_playback_state (id)
values ('default')
on conflict (id) do nothing;

-- Habilitar Row Level Security (RLS)
alter table public.music_playback_state enable row level security;

drop policy if exists "Allow all music_playback_state" on public.music_playback_state;
create policy "Allow all music_playback_state"
  on public.music_playback_state
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- Habilitar Supabase Realtime para cambios instantáneos entre dispositivos
do $$
begin
  alter publication supabase_realtime add table public.music_playback_state;
exception
  when duplicate_object then null;
  when others then null;
end $$;


-- =====================================================================
-- Tabla de dispositivos conectados para Music Hub ("Spotify Connect")
-- Registra las instancias activas (Web Desktop, Móvil, Deck Lateral)
-- para poder elegir en qué dispositivo suena la música.
-- Ejecuta este script una sola vez en Supabase -> SQL Editor.
-- =====================================================================

create table if not exists public.music_devices (
  device_id text primary key,
  device_name text not null,
  device_type text not null default 'web', -- 'web' | 'mobile' | 'extension'
  last_seen timestamptz not null default now()
);

alter table public.music_devices enable row level security;

drop policy if exists "Allow all music_devices" on public.music_devices;
create policy "Allow all music_devices"
  on public.music_devices
  for all
  to anon, authenticated
  using (true)
  with check (true);


-- =====================================================================
-- Tabla y funciones seguras para Dedicatorias de 1 Canción (/dedicatoria/:id)
-- + Chat opcional basado en la canción (solo si el creador lo habilita)
-- + Tonos de dedicatoria y frase de cierre personalizable
--
-- Permite crear enlaces públicos SIN restricciones para escuchar 1 sola canción
-- y leer su dedicatoria, mientras protege la creación/edición/eliminación
-- exigiendo el código general (PIN) de la app almacenado en public.app_security.
-- Si `allow_replies = true`, la persona receptora puede responder y chatear
-- sobre la canción (incluyendo momentos exactos de la pista).
--
-- Script 100% idempotente: puedes ejecutarlo en una base nueva o sobre una
-- instalación previa en Supabase -> SQL Editor sin perder datos existentes.
-- =====================================================================

create table if not exists public.music_dedications (
  id text primary key,
  track_id text not null,
  track_title text not null,
  track_artist text not null default '',
  track_album text not null default '',
  track_duration integer not null default 0,
  has_cover boolean not null default true,
  recipient_name text not null default '',
  sender_name text not null default '',
  dedication_text text not null,
  theme text not null default 'warm',
  tone text not null default 'carino',
  closing_phrase text not null default '',
  allow_replies boolean not null default false,
  reply_prompt text not null default '',
  play_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migración segura para instalaciones existentes
alter table public.music_dedications
  add column if not exists tone text not null default 'carino';
alter table public.music_dedications
  add column if not exists closing_phrase text not null default '';
alter table public.music_dedications
  add column if not exists allow_replies boolean not null default false;
alter table public.music_dedications
  add column if not exists reply_prompt text not null default '';

create index if not exists idx_music_dedications_created_at
  on public.music_dedications (created_at desc);

-- =====================================================================
-- Tabla de mensajes del chat basado en la canción
-- =====================================================================
create table if not exists public.music_dedication_messages (
  id text primary key,
  dedication_id text not null references public.music_dedications(id) on delete cascade,
  sender_role text not null check (sender_role in ('recipient', 'creator')),
  sender_name text not null default '',
  message_text text not null,
  song_timestamp integer default null,
  created_at timestamptz not null default now()
);

create index if not exists idx_music_dedication_messages_dedication_created
  on public.music_dedication_messages (dedication_id, created_at asc);

-- Habilitar Row Level Security (RLS)
alter table public.music_dedications enable row level security;
alter table public.music_dedication_messages enable row level security;

-- Lectura pública SIN restricciones para music_dedications
drop policy if exists "Public read music_dedications" on public.music_dedications;
create policy "Public read music_dedications"
  on public.music_dedications
  for select
  to anon, authenticated
  using (true);

-- Eliminar cualquier política de escritura abierta previa
drop policy if exists "Allow all music_dedications" on public.music_dedications;

-- Lectura de mensajes del chat (escritura estrictamente controlada por RPC)
drop policy if exists "Public read music_dedication_messages" on public.music_dedication_messages;
create policy "Public read music_dedication_messages"
  on public.music_dedication_messages
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow all music_dedication_messages" on public.music_dedication_messages;

-- Habilitar Supabase Realtime para el chat (si la publicación existe)
do $$
begin
  alter publication supabase_realtime add table public.music_dedication_messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- Helper interno: verifica que el hash del PIN coincida con el código general de la app
-- (si aún no se ha guardado un PIN personalizado en app_security, usa el hash del PIN inicial '1020': 'pin_wb6l_4')
create or replace function public.verify_app_general_pin_hash(p_pin_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stored_hash text;
begin
  if p_pin_hash is null or btrim(p_pin_hash) = '' then
    return false;
  end if;

  begin
    select value
      into v_stored_hash
      from public.app_security
     where key = 'app_pin_code'
     limit 1;
  exception
    when undefined_table then
      v_stored_hash := null;
  end;

  if v_stored_hash is null or btrim(v_stored_hash) = '' then
    v_stored_hash := 'pin_wb6l_4';
  end if;

  return p_pin_hash = v_stored_hash;
end;
$$;

-- Eliminar firma antigua de 12 parámetros para evitar ambigüedad de sobrecarga en PostgREST
drop function if exists public.upsert_music_dedication(
  text, text, text, text, text, text, integer, boolean, text, text, text, text
);

-- Crear o actualizar una dedicatoria (SOLO con código general de la app)
create or replace function public.upsert_music_dedication(
  p_pin_hash text,
  p_id text,
  p_track_id text,
  p_track_title text,
  p_track_artist text default '',
  p_track_album text default '',
  p_track_duration integer default 0,
  p_has_cover boolean default true,
  p_recipient_name text default '',
  p_sender_name text default '',
  p_dedication_text text default '',
  p_theme text default 'warm',
  p_tone text default 'carino',
  p_closing_phrase text default '',
  p_allow_replies boolean default false,
  p_reply_prompt text default ''
)
returns public.music_dedications
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.music_dedications;
begin
  if not public.verify_app_general_pin_hash(p_pin_hash) then
    raise exception 'UNAUTHORIZED_PIN: Código general de la app incorrecto';
  end if;

  if p_id is null or btrim(p_id) = '' then
    raise exception 'ID de dedicatoria requerido';
  end if;

  if p_track_id is null or btrim(p_track_id) = '' then
    raise exception 'Canción requerida';
  end if;

  if p_dedication_text is null or btrim(p_dedication_text) = '' then
    raise exception 'La dedicatoria no puede estar vacía';
  end if;

  insert into public.music_dedications (
    id,
    track_id,
    track_title,
    track_artist,
    track_album,
    track_duration,
    has_cover,
    recipient_name,
    sender_name,
    dedication_text,
    theme,
    tone,
    closing_phrase,
    allow_replies,
    reply_prompt,
    created_at,
    updated_at
  )
  values (
    btrim(p_id),
    btrim(p_track_id),
    coalesce(nullif(btrim(p_track_title), ''), 'Sin título'),
    coalesce(btrim(p_track_artist), ''),
    coalesce(btrim(p_track_album), ''),
    greatest(0, coalesce(p_track_duration, 0)),
    coalesce(p_has_cover, true),
    coalesce(btrim(p_recipient_name), ''),
    coalesce(btrim(p_sender_name), ''),
    btrim(p_dedication_text),
    coalesce(nullif(btrim(p_theme), ''), 'warm'),
    coalesce(nullif(btrim(p_tone), ''), 'carino'),
    coalesce(btrim(p_closing_phrase), ''),
    coalesce(p_allow_replies, false),
    coalesce(btrim(p_reply_prompt), ''),
    now(),
    now()
  )
  on conflict (id) do update
  set
    track_id = excluded.track_id,
    track_title = excluded.track_title,
    track_artist = excluded.track_artist,
    track_album = excluded.track_album,
    track_duration = excluded.track_duration,
    has_cover = excluded.has_cover,
    recipient_name = excluded.recipient_name,
    sender_name = excluded.sender_name,
    dedication_text = excluded.dedication_text,
    theme = excluded.theme,
    tone = excluded.tone,
    closing_phrase = excluded.closing_phrase,
    allow_replies = excluded.allow_replies,
    reply_prompt = excluded.reply_prompt,
    updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- Eliminar una dedicatoria (SOLO con código general de la app)
create or replace function public.delete_music_dedication(
  p_pin_hash text,
  p_id text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.verify_app_general_pin_hash(p_pin_hash) then
    raise exception 'UNAUTHORIZED_PIN: Código general de la app incorrecto';
  end if;

  delete from public.music_dedications where id = p_id;
  return found;
end;
$$;

-- Activar o desactivar respuestas en una dedicatoria existente (SOLO con código general)
create or replace function public.set_music_dedication_allow_replies(
  p_pin_hash text,
  p_dedication_id text,
  p_allow_replies boolean
)
returns public.music_dedications
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.music_dedications;
begin
  if not public.verify_app_general_pin_hash(p_pin_hash) then
    raise exception 'UNAUTHORIZED_PIN: Código general de la app incorrecto';
  end if;

  update public.music_dedications
     set allow_replies = coalesce(p_allow_replies, false),
         updated_at = now()
   where id = p_dedication_id
   returning * into v_row;

  if v_row.id is null then
    raise exception 'DEDICATION_NOT_FOUND: Dedicatoria no encontrada';
  end if;

  return v_row;
end;
$$;

-- Incrementar contador de reproducciones (público, sin dar acceso de escritura general)
create or replace function public.increment_music_dedication_plays(p_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.music_dedications
     set play_count = play_count + 1
   where id = p_id;
end;
$$;

-- Publicar respuesta de la persona receptora (PÚBLICO, pero SOLO si allow_replies = true)
create or replace function public.post_music_dedication_reply(
  p_dedication_id text,
  p_sender_name text default '',
  p_message_text text default '',
  p_song_timestamp integer default null
)
returns public.music_dedication_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allow boolean;
  v_default_recipient text;
  v_clean_msg text;
  v_clean_name text;
  v_msg_id text;
  v_row public.music_dedication_messages;
begin
  select allow_replies, recipient_name
    into v_allow, v_default_recipient
    from public.music_dedications
   where id = p_dedication_id;

  if not found then
    raise exception 'DEDICATION_NOT_FOUND: Dedicatoria no encontrada';
  end if;

  if not coalesce(v_allow, false) then
    raise exception 'REPLIES_DISABLED: Las respuestas no están habilitadas en esta dedicatoria';
  end if;

  v_clean_msg := btrim(coalesce(p_message_text, ''));
  if v_clean_msg = '' then
    raise exception 'El mensaje no puede estar vacío';
  end if;
  if char_length(v_clean_msg) > 1000 then
    v_clean_msg := left(v_clean_msg, 1000);
  end if;

  v_clean_name := left(btrim(coalesce(p_sender_name, '')), 80);
  if v_clean_name = '' then
    v_clean_name := coalesce(nullif(btrim(v_default_recipient), ''), 'Invitado');
  end if;

  v_msg_id := 'm_' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS') || '_' || substr(md5(random()::text), 1, 6);

  insert into public.music_dedication_messages (
    id,
    dedication_id,
    sender_role,
    sender_name,
    message_text,
    song_timestamp,
    created_at
  )
  values (
    v_msg_id,
    p_dedication_id,
    'recipient',
    v_clean_name,
    v_clean_msg,
    case when p_song_timestamp is not null and p_song_timestamp >= 0 then p_song_timestamp else null end,
    now()
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- Publicar mensaje del creador / autor en el chat (SOLO con código general de la app)
create or replace function public.post_music_dedication_creator_message(
  p_pin_hash text,
  p_dedication_id text,
  p_sender_name text default '',
  p_message_text text default '',
  p_song_timestamp integer default null
)
returns public.music_dedication_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allow boolean;
  v_default_sender text;
  v_clean_msg text;
  v_clean_name text;
  v_msg_id text;
  v_row public.music_dedication_messages;
begin
  if not public.verify_app_general_pin_hash(p_pin_hash) then
    raise exception 'UNAUTHORIZED_PIN: Código general de la app incorrecto';
  end if;

  select allow_replies, sender_name
    into v_allow, v_default_sender
    from public.music_dedications
   where id = p_dedication_id;

  if not found then
    raise exception 'DEDICATION_NOT_FOUND: Dedicatoria no encontrada';
  end if;

  if not coalesce(v_allow, false) then
    raise exception 'REPLIES_DISABLED: Activa las respuestas primero para chatear en esta canción';
  end if;

  v_clean_msg := btrim(coalesce(p_message_text, ''));
  if v_clean_msg = '' then
    raise exception 'El mensaje no puede estar vacío';
  end if;
  if char_length(v_clean_msg) > 1000 then
    v_clean_msg := left(v_clean_msg, 1000);
  end if;

  v_clean_name := left(btrim(coalesce(p_sender_name, '')), 80);
  if v_clean_name = '' then
    v_clean_name := coalesce(nullif(btrim(v_default_sender), ''), 'Autor');
  end if;

  v_msg_id := 'm_' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS') || '_' || substr(md5(random()::text), 1, 6);

  insert into public.music_dedication_messages (
    id,
    dedication_id,
    sender_role,
    sender_name,
    message_text,
    song_timestamp,
    created_at
  )
  values (
    v_msg_id,
    p_dedication_id,
    'creator',
    v_clean_name,
    v_clean_msg,
    case when p_song_timestamp is not null and p_song_timestamp >= 0 then p_song_timestamp else null end,
    now()
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- Eliminar un mensaje específico del chat (SOLO con código general de la app)
create or replace function public.delete_music_dedication_message(
  p_pin_hash text,
  p_message_id text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.verify_app_general_pin_hash(p_pin_hash) then
    raise exception 'UNAUTHORIZED_PIN: Código general de la app incorrecto';
  end if;

  delete from public.music_dedication_messages where id = p_message_id;
  return found;
end;
$$;

grant execute on function public.upsert_music_dedication(
  text, text, text, text, text, text, integer, boolean, text, text, text, text, text, text, boolean, text
) to anon, authenticated;
grant execute on function public.delete_music_dedication(text, text) to anon, authenticated;
grant execute on function public.set_music_dedication_allow_replies(text, text, boolean) to anon, authenticated;
grant execute on function public.increment_music_dedication_plays(text) to anon, authenticated;
grant execute on function public.post_music_dedication_reply(text, text, text, integer) to anon, authenticated;
grant execute on function public.post_music_dedication_creator_message(text, text, text, text, integer) to anon, authenticated;
grant execute on function public.delete_music_dedication_message(text, text) to anon, authenticated;
