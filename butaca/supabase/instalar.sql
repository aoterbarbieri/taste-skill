-- =====================================================================
-- BUTACA · INSTALACIÓN COMPLETA DE LA BASE DE DATOS
-- Pega TODO este archivo en Supabase → SQL Editor → New query y pulsa "Run".
-- Solo hay que hacerlo una vez, en un proyecto nuevo.
-- (Generado automáticamente a partir de supabase/migrations/. No lo edites a mano.)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 20261130120000_core_schema.sql
-- ---------------------------------------------------------------------

-- Butaca · esquema principal
-- Tablas, relaciones, restricciones e índices. Las políticas RLS están en la migración siguiente.

create extension if not exists citext with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Búsqueda sin acentos ni mayúsculas. unaccent() no es IMMUTABLE; este envoltorio sí, para poder indexarlo.
create or replace function public.normalize_text(value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(value, '')));
$$;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('user', 'moderator', 'admin');
create type public.content_status as enum ('published', 'hidden', 'removed');
create type public.credit_kind as enum ('cast', 'crew');
create type public.cinema_review_kind as enum ('establishment', 'session');
create type public.award_result as enum ('nominated', 'won');
create type public.report_target as enum ('review', 'review_comment', 'profile', 'cinema_review', 'list', 'movie', 'cinema');
create type public.report_status as enum ('open', 'resolved', 'dismissed');
create type public.movie_list_kind as enum ('now_playing', 'upcoming', 'popular');

-- updated_at automático
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Perfiles (1:1 con auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username extensions.citext not null unique
    check (username::text ~ '^[A-Za-z0-9_]{3,24}$'),
  display_name text check (char_length(display_name) <= 60),
  bio text check (char_length(bio) <= 500),
  avatar_url text check (char_length(avatar_url) <= 500),
  city text check (char_length(city) <= 80),
  role public.user_role not null default 'user',
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_username_trgm on public.profiles using gin (public.normalize_text(username::text) extensions.gin_trgm_ops);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Crea el perfil al registrarse. El nombre de usuario llega en raw_user_meta_data.username.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := coalesce(new.raw_user_meta_data ->> 'username', '');
  candidate text;
  suffix int := 0;
begin
  if wanted !~ '^[A-Za-z0-9_]{3,24}$' then
    wanted := 'cinefilo_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  candidate := wanted;
  while exists (select 1 from public.profiles where username = candidate::extensions.citext) loop
    suffix := suffix + 1;
    candidate := left(wanted, 20) || suffix::text;
  end loop;

  insert into public.profiles (id, username, display_name)
  values (new.id, candidate, nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60), ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Ayudantes de autorización (security definer para no recurrir en RLS)
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('moderator', 'admin') and not is_suspended
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and not is_suspended
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not is_suspended);
$$;

-- Límite de frecuencia genérico contra spam y valoraciones automatizadas.
-- Argumentos: columna del usuario, intervalo, máximo de filas nuevas en ese intervalo.
create or replace function public.rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_column text := tg_argv[0];
  window_size interval := tg_argv[1]::interval;
  max_rows int := tg_argv[2]::int;
  owner uuid := (to_jsonb(new) ->> user_column)::uuid;
  recent int;
begin
  if owner is null or auth.role() = 'service_role' then
    return new;
  end if;
  execute format(
    'select count(*) from %I.%I where %I = $1 and created_at > now() - $2',
    tg_table_schema, tg_table_name, user_column
  ) into recent using owner, window_size;
  if recent >= max_rows then
    raise exception 'Has alcanzado el límite de publicaciones. Inténtalo más tarde.'
      using errcode = 'P0429';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Catálogo de películas (origen principal: TMDB)
-- ---------------------------------------------------------------------------
create table public.genres (
  id int primary key,             -- id de género de TMDB
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$')
);

create table public.people (
  id int primary key,             -- id de persona de TMDB
  name text not null,
  profile_path text,
  known_for_department text,
  updated_at timestamptz not null default now()
);
create index people_name_trgm on public.people using gin (public.normalize_text(name) extensions.gin_trgm_ops);

create table public.movies (
  id bigint generated always as identity primary key,
  tmdb_id int unique,
  imdb_id text unique,
  wikidata_id text unique,
  title text not null check (char_length(title) between 1 and 300),
  original_title text not null check (char_length(original_title) between 1 and 300),
  overview text,
  tagline text,
  poster_path text,
  backdrop_path text,
  release_date date,
  release_date_es date,
  runtime int check (runtime is null or runtime between 1 and 1500),
  original_language text check (original_language is null or original_language ~ '^[a-z]{2,3}$'),
  origin_countries text[] not null default '{}',
  spoken_languages text[] not null default '{}',
  production_companies jsonb not null default '[]'::jsonb,
  certification_es text,
  trailer_key text,
  trailer_site text check (trailer_site is null or trailer_site in ('YouTube', 'Vimeo')),
  tmdb_vote_average numeric(4, 2),
  tmdb_vote_count int,
  tmdb_popularity numeric,
  source text not null default 'tmdb' check (source in ('tmdb', 'manual', 'demo')),
  is_demo boolean not null default false,
  details_synced_at timestamptz,
  awards_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (source <> 'tmdb' or tmdb_id is not null),
  check (is_demo = (source = 'demo'))
);
create index movies_title_trgm on public.movies using gin (public.normalize_text(title) extensions.gin_trgm_ops);
create index movies_original_title_trgm on public.movies using gin (public.normalize_text(original_title) extensions.gin_trgm_ops);
create index movies_release_es_idx on public.movies (release_date_es);
create index movies_release_idx on public.movies (release_date);
create index movies_popularity_idx on public.movies (tmdb_popularity desc nulls last);
create trigger movies_touch before update on public.movies
  for each row execute function public.touch_updated_at();

create table public.movie_genres (
  movie_id bigint not null references public.movies (id) on delete cascade,
  genre_id int not null references public.genres (id) on delete cascade,
  primary key (movie_id, genre_id)
);
create index movie_genres_genre_idx on public.movie_genres (genre_id);

create table public.movie_credits (
  id bigint generated always as identity primary key,
  movie_id bigint not null references public.movies (id) on delete cascade,
  person_id int not null references public.people (id) on delete cascade,
  kind public.credit_kind not null,
  character text,
  job text not null default '',
  department text,
  ord int not null default 0,
  unique (movie_id, person_id, kind, job)
);
create index movie_credits_person_idx on public.movie_credits (person_id);
create index movie_credits_movie_idx on public.movie_credits (movie_id, kind, ord);

-- Listados sincronizados con TMDB (cartelera, próximos estrenos, populares) por región.
create table public.movie_list_entries (
  kind public.movie_list_kind not null,
  region char(2) not null default 'ES',
  movie_id bigint not null references public.movies (id) on delete cascade,
  position int not null,
  synced_at timestamptz not null default now(),
  primary key (kind, region, movie_id)
);
create index movie_list_entries_order_idx on public.movie_list_entries (kind, region, position);

-- ---------------------------------------------------------------------------
-- Categorías de puntuación (películas y cines)
-- ---------------------------------------------------------------------------
create table public.rating_categories (
  key text primary key check (key ~ '^[a-z_]+$'),
  scope text not null check (scope in ('movie', 'cinema')),
  label text not null,
  description text,
  sort int not null default 0,
  is_active boolean not null default true,
  unique (key, scope)
);

-- ---------------------------------------------------------------------------
-- Valoraciones de películas: una por usuario y película (editable)
-- ---------------------------------------------------------------------------
create table public.movie_ratings (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  movie_id bigint not null references public.movies (id) on delete cascade,
  overall numeric(3, 1) not null check (overall between 0 and 10 and overall * 2 = round(overall * 2)),
  liked boolean,
  would_recommend boolean,
  worth_cinema boolean,
  would_rewatch boolean,
  -- La duración nunca se usa como medida de calidad; esto solo recoge si el ritmo y la duración encajan.
  length_fit text check (length_fit in ('too_short', 'right', 'too_long')),
  best_aspect text check (char_length(best_aspect) <= 500),
  improve_aspect text check (char_length(improve_aspect) <= 500),
  watched_on date check (watched_on is null or watched_on >= date '1895-12-28'),
  is_flagged boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, movie_id)
);
create index movie_ratings_movie_idx on public.movie_ratings (movie_id) where not is_flagged;
create index movie_ratings_updated_idx on public.movie_ratings (updated_at desc);
create trigger movie_ratings_touch before update on public.movie_ratings
  for each row execute function public.touch_updated_at();
create trigger movie_ratings_rate_limit before insert on public.movie_ratings
  for each row execute function public.rate_limit('user_id', '1 hour', '60');

create table public.movie_rating_scores (
  rating_id bigint not null references public.movie_ratings (id) on delete cascade,
  category_key text not null,
  scope text not null default 'movie' check (scope = 'movie'),
  score numeric(3, 1) not null check (score between 0 and 10 and score * 2 = round(score * 2)),
  primary key (rating_id, category_key),
  foreign key (category_key, scope) references public.rating_categories (key, scope)
);
create index movie_rating_scores_category_idx on public.movie_rating_scores (category_key);

-- ---------------------------------------------------------------------------
-- Críticas, votos de utilidad y comentarios
-- ---------------------------------------------------------------------------
create table public.reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  movie_id bigint not null references public.movies (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 140),
  body text not null check (char_length(body) between 20 and 20000),
  has_spoilers boolean not null default false,
  status public.content_status not null default 'published',
  helpful_count int not null default 0 check (helpful_count >= 0),
  not_helpful_count int not null default 0 check (not_helpful_count >= 0),
  comment_count int not null default 0 check (comment_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, movie_id)
);
create index reviews_movie_idx on public.reviews (movie_id, status, created_at desc);
create index reviews_recent_idx on public.reviews (created_at desc) where status = 'published';
create index reviews_title_trgm on public.reviews using gin (public.normalize_text(title) extensions.gin_trgm_ops);
create trigger reviews_touch before update on public.reviews
  for each row execute function public.touch_updated_at();
create trigger reviews_rate_limit before insert on public.reviews
  for each row execute function public.rate_limit('user_id', '1 hour', '10');

-- Una crítica siempre lleva la puntuación general de su autor.
create or replace function public.review_requires_rating()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.movie_ratings where user_id = new.user_id and movie_id = new.movie_id
  ) then
    raise exception 'Puntúa la película antes de publicar la crítica.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger reviews_need_rating before insert on public.reviews
  for each row execute function public.review_requires_rating();

-- Si se borra la valoración, la crítica asociada deja de tener sentido.
create or replace function public.delete_review_with_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.reviews where user_id = old.user_id and movie_id = old.movie_id;
  return old;
end;
$$;
create trigger movie_ratings_cascade_review after delete on public.movie_ratings
  for each row execute function public.delete_review_with_rating();

create table public.review_votes (
  review_id bigint not null references public.reviews (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  is_helpful boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
create index review_votes_user_idx on public.review_votes (user_id);

create table public.review_comments (
  id bigint generated always as identity primary key,
  review_id bigint not null references public.reviews (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  status public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index review_comments_review_idx on public.review_comments (review_id, created_at);
create trigger review_comments_touch before update on public.review_comments
  for each row execute function public.touch_updated_at();
create trigger review_comments_rate_limit before insert on public.review_comments
  for each row execute function public.rate_limit('user_id', '10 minutes', '20');

create or replace function public.review_vote_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.reviews where id = new.review_id and user_id = new.user_id) then
    raise exception 'No puedes marcar como útil tu propia crítica.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger review_votes_guard before insert on public.review_votes
  for each row execute function public.review_vote_guard();

-- Contadores desnormalizados
create or replace function public.sync_review_counters()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target bigint := coalesce(new.review_id, old.review_id);
begin
  if tg_table_name = 'review_votes' then
    update public.reviews
      set helpful_count = (select count(*) from public.review_votes where review_id = target and is_helpful),
          not_helpful_count = (select count(*) from public.review_votes where review_id = target and not is_helpful)
      where id = target;
  else
    update public.reviews
      set comment_count = (
        select count(*) from public.review_comments where review_id = target and status = 'published'
      )
      where id = target;
  end if;
  return null;
end;
$$;
create trigger review_votes_count after insert or delete or update of is_helpful on public.review_votes
  for each row execute function public.sync_review_counters();
create trigger review_comments_count after insert or delete or update of status on public.review_comments
  for each row execute function public.sync_review_counters();

-- Los contadores no deben alterar updated_at (que señala ediciones del autor).
create or replace function public.reviews_touch_on_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.title is distinct from old.title or new.body is distinct from old.body
     or new.has_spoilers is distinct from old.has_spoilers then
    new.updated_at := now();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;
drop trigger reviews_touch on public.reviews;
create trigger reviews_touch before update on public.reviews
  for each row execute function public.reviews_touch_on_edit();

-- ---------------------------------------------------------------------------
-- Cines, salas y reseñas de cines
-- ---------------------------------------------------------------------------
create table public.cinemas (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 2 and 160),
  chain text,
  address text,
  city text not null,
  province text,
  postal_code text,
  country_code char(2) not null default 'ES',
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  screens_count int check (screens_count is null or screens_count between 1 and 60),
  accessibility text[] not null default '{}',
  services text[] not null default '{}',
  technologies text[] not null default '{}',
  website text,
  phone text,
  photos jsonb not null default '[]'::jsonb,   -- [{ "url", "credit", "license" }]
  source text not null default 'manual' check (source in ('manual', 'osm', 'demo')),
  source_ref text,
  source_url text,
  is_demo boolean not null default false,
  verified_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_ref),
  check (is_demo = (source = 'demo'))
);
create index cinemas_city_idx on public.cinemas (public.normalize_text(city));
create index cinemas_name_trgm on public.cinemas using gin (public.normalize_text(name) extensions.gin_trgm_ops);
create trigger cinemas_touch before update on public.cinemas
  for each row execute function public.touch_updated_at();

create table public.cinema_screens (
  id bigint generated always as identity primary key,
  cinema_id bigint not null references public.cinemas (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  seats int check (seats is null or seats between 1 and 2000),
  technologies text[] not null default '{}',
  accessibility_notes text check (char_length(accessibility_notes) <= 500),
  unique (cinema_id, name),
  unique (cinema_id, id)
);

-- kind = establishment: opinión general del cine (una por usuario y cine, editable).
-- kind = session: una visita concreta (fecha, sala, formato de proyección, película). Varias por usuario.
create table public.cinema_reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  cinema_id bigint not null references public.cinemas (id) on delete cascade,
  kind public.cinema_review_kind not null,
  screen_id bigint,
  visit_date date,
  projection_format text check (char_length(projection_format) <= 60),
  movie_id bigint references public.movies (id) on delete set null,
  overall numeric(3, 1) not null check (overall between 0 and 10 and overall * 2 = round(overall * 2)),
  title text check (char_length(title) <= 140),
  body text check (char_length(body) <= 5000),
  status public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (cinema_id, screen_id) references public.cinema_screens (cinema_id, id) on delete set null (screen_id),
  check (kind = 'session' or (screen_id is null and movie_id is null and visit_date is null and projection_format is null)),
  check (kind = 'establishment' or visit_date is not null),
  check (visit_date is null or visit_date >= date '1990-01-01')
);
create unique index cinema_reviews_one_establishment on public.cinema_reviews (user_id, cinema_id)
  where kind = 'establishment';
create unique index cinema_reviews_one_session on public.cinema_reviews (user_id, cinema_id, visit_date, coalesce(screen_id, 0))
  where kind = 'session';
create index cinema_reviews_cinema_idx on public.cinema_reviews (cinema_id, kind, status);
create index cinema_reviews_screen_idx on public.cinema_reviews (screen_id) where screen_id is not null;
create trigger cinema_reviews_touch before update on public.cinema_reviews
  for each row execute function public.touch_updated_at();
create trigger cinema_reviews_rate_limit before insert on public.cinema_reviews
  for each row execute function public.rate_limit('user_id', '1 day', '15');

create or replace function public.cinema_review_date_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.visit_date is not null and new.visit_date > current_date then
    raise exception 'La fecha de la visita no puede estar en el futuro.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger cinema_reviews_date_guard before insert or update on public.cinema_reviews
  for each row execute function public.cinema_review_date_guard();

create table public.cinema_review_scores (
  review_id bigint not null references public.cinema_reviews (id) on delete cascade,
  category_key text not null,
  scope text not null default 'cinema' check (scope = 'cinema'),
  score numeric(3, 1) not null check (score between 0 and 10 and score * 2 = round(score * 2)),
  primary key (review_id, category_key),
  foreign key (category_key, scope) references public.rating_categories (key, scope)
);

-- ---------------------------------------------------------------------------
-- Diario personal, listas y seguidores
-- ---------------------------------------------------------------------------
create table public.user_movies (
  user_id uuid not null references public.profiles (id) on delete cascade,
  movie_id bigint not null references public.movies (id) on delete cascade,
  watched boolean not null default false,
  watched_at date,
  watchlist boolean not null default false,
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, movie_id)
);
create index user_movies_movie_idx on public.user_movies (movie_id);
create index user_movies_updated_idx on public.user_movies (updated_at desc);
create trigger user_movies_touch before update on public.user_movies
  for each row execute function public.touch_updated_at();

create table public.lists (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 100),
  description text check (char_length(description) <= 1000),
  is_public boolean not null default true,
  is_ranked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lists_user_idx on public.lists (user_id, updated_at desc);
create index lists_public_idx on public.lists (updated_at desc) where is_public;
create trigger lists_touch before update on public.lists
  for each row execute function public.touch_updated_at();
create trigger lists_rate_limit before insert on public.lists
  for each row execute function public.rate_limit('user_id', '1 hour', '20');

create table public.list_items (
  list_id bigint not null references public.lists (id) on delete cascade,
  movie_id bigint not null references public.movies (id) on delete cascade,
  position int not null default 0,
  note text check (char_length(note) <= 280),
  added_at timestamptz not null default now(),
  primary key (list_id, movie_id)
);
create index list_items_order_idx on public.list_items (list_id, position);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);

-- ---------------------------------------------------------------------------
-- Notificaciones (solo las crean disparadores de servidor)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete cascade,
  type text not null check (type in ('follow', 'review_comment', 'review_helpful', 'report_update', 'system')),
  review_id bigint references public.reviews (id) on delete cascade,
  comment_id bigint references public.review_comments (id) on delete cascade,
  message text check (char_length(message) <= 500),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create or replace function public.notify_on_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  author uuid;
begin
  if tg_table_name = 'follows' then
    insert into public.notifications (user_id, actor_id, type)
    values (new.following_id, new.follower_id, 'follow');
  elsif tg_table_name = 'review_comments' then
    select user_id into author from public.reviews where id = new.review_id;
    if author is not null and author <> new.user_id then
      insert into public.notifications (user_id, actor_id, type, review_id, comment_id)
      values (author, new.user_id, 'review_comment', new.review_id, new.id);
    end if;
  elsif tg_table_name = 'review_votes' and new.is_helpful then
    select user_id into author from public.reviews where id = new.review_id;
    if author is not null and author <> new.user_id then
      insert into public.notifications (user_id, actor_id, type, review_id)
      values (author, new.user_id, 'review_helpful', new.review_id);
    end if;
  end if;
  return null;
end;
$$;
create trigger follows_notify after insert on public.follows
  for each row execute function public.notify_on_activity();
create trigger review_comments_notify after insert on public.review_comments
  for each row execute function public.notify_on_activity();
create trigger review_votes_notify after insert on public.review_votes
  for each row execute function public.notify_on_activity();

-- ---------------------------------------------------------------------------
-- Denuncias y moderación
-- ---------------------------------------------------------------------------
create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type public.report_target not null,
  target_id text not null check (char_length(target_id) <= 64),
  reason text not null check (reason in ('spam', 'offensive', 'spoiler', 'harassment', 'incorrect_info', 'manipulation', 'other')),
  details text check (char_length(details) <= 1000),
  status public.report_status not null default 'open',
  resolution_note text check (char_length(resolution_note) <= 1000),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
create index reports_open_idx on public.reports (status, created_at desc);
create trigger reports_rate_limit before insert on public.reports
  for each row execute function public.rate_limit('reporter_id', '1 day', '30');

create table public.moderation_log (
  id bigint generated always as identity primary key,
  moderator_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text not null,
  note text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Premios y nominaciones. Toda fila exige una fuente verificable.
-- ---------------------------------------------------------------------------
create table public.award_bodies (
  id smallint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  short_name text not null,
  country text,
  website text,
  sort int not null default 0
);

create table public.award_categories (
  id bigint generated always as identity primary key,
  body_id smallint not null references public.award_bodies (id) on delete cascade,
  name text not null,
  wikidata_id text unique,
  unique (body_id, name)
);

create table public.award_nominations (
  id bigint generated always as identity primary key,
  body_id smallint not null references public.award_bodies (id) on delete cascade,
  category_id bigint not null references public.award_categories (id) on delete cascade,
  movie_id bigint not null references public.movies (id) on delete cascade,
  year int not null check (year between 1927 and 2100),
  result public.award_result not null,
  nominees text check (char_length(nominees) <= 500),
  source text not null check (source in ('wikidata', 'manual_import')),
  source_url text not null check (source_url ~ '^https://'),
  source_ref text,
  retrieved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (movie_id, category_id, year)
);
create index award_nominations_movie_idx on public.award_nominations (movie_id);
create index award_nominations_category_idx on public.award_nominations (category_id, year);

-- ---------------------------------------------------------------------------
-- Estado de integraciones externas
-- ---------------------------------------------------------------------------
create table public.sync_runs (
  id bigint generated always as identity primary key,
  provider text not null check (provider in ('tmdb', 'wikidata', 'osm', 'manual')),
  job text not null,
  status text not null default 'running' check (status in ('running', 'success', 'partial', 'error')),
  items_processed int not null default 0,
  error_message text,
  details jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index sync_runs_recent_idx on public.sync_runs (provider, job, started_at desc);

-- ---------------------------------------------------------------------
-- 20261130120100_security_rls.sql
-- ---------------------------------------------------------------------

-- Butaca · Row Level Security y permisos por columna
-- Regla general: lectura pública de lo que es público; escritura solo sobre el contenido propio;
-- el catálogo (películas, premios, cines) solo lo modifican el servidor (service_role) o administradores.

alter table public.profiles enable row level security;
alter table public.genres enable row level security;
alter table public.people enable row level security;
alter table public.movies enable row level security;
alter table public.movie_genres enable row level security;
alter table public.movie_credits enable row level security;
alter table public.movie_list_entries enable row level security;
alter table public.rating_categories enable row level security;
alter table public.movie_ratings enable row level security;
alter table public.movie_rating_scores enable row level security;
alter table public.reviews enable row level security;
alter table public.review_votes enable row level security;
alter table public.review_comments enable row level security;
alter table public.cinemas enable row level security;
alter table public.cinema_screens enable row level security;
alter table public.cinema_reviews enable row level security;
alter table public.cinema_review_scores enable row level security;
alter table public.user_movies enable row level security;
alter table public.lists enable row level security;
alter table public.list_items enable row level security;
alter table public.follows enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_log enable row level security;
alter table public.award_bodies enable row level security;
alter table public.award_categories enable row level security;
alter table public.award_nominations enable row level security;
alter table public.sync_runs enable row level security;

-- ---------------------------------------------------------------------------
-- Catálogo: lectura pública, escritura solo administradores
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'genres', 'people', 'movies', 'movie_genres', 'movie_credits', 'movie_list_entries',
    'rating_categories', 'award_bodies', 'award_categories', 'award_nominations'
  ] loop
    execute format('create policy "%1$s: lectura pública" on public.%1$I for select using (true)', t);
    execute format('create policy "%1$s: administración" on public.%1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end;
$$;

create policy "cinemas: lectura pública" on public.cinemas for select using (true);
create policy "cinemas: equipo" on public.cinemas for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "cinema_screens: lectura pública" on public.cinema_screens for select using (true);
create policy "cinema_screens: equipo" on public.cinema_screens for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Perfiles: públicos; cada usuario edita solo sus campos editables
-- ---------------------------------------------------------------------------
create policy "profiles: lectura pública" on public.profiles for select using (true);
create policy "profiles: editar el propio" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (username, display_name, bio, avatar_url, city) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Valoraciones de películas
-- ---------------------------------------------------------------------------
create policy "movie_ratings: lectura pública" on public.movie_ratings for select using (true);
create policy "movie_ratings: crear la propia" on public.movie_ratings for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active_user());
create policy "movie_ratings: editar la propia" on public.movie_ratings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_active_user());
create policy "movie_ratings: borrar la propia" on public.movie_ratings for delete to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update on public.movie_ratings from anon, authenticated;
grant insert (user_id, movie_id, overall, liked, would_recommend, worth_cinema, would_rewatch,
              length_fit, best_aspect, improve_aspect, watched_on) on public.movie_ratings to authenticated;
grant update (overall, liked, would_recommend, worth_cinema, would_rewatch,
              length_fit, best_aspect, improve_aspect, watched_on) on public.movie_ratings to authenticated;

create policy "movie_rating_scores: lectura pública" on public.movie_rating_scores for select using (true);
create policy "movie_rating_scores: gestionar las propias" on public.movie_rating_scores for all to authenticated
  using (exists (select 1 from public.movie_ratings r where r.id = rating_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.movie_ratings r where r.id = rating_id and r.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Críticas
-- ---------------------------------------------------------------------------
create policy "reviews: publicadas, propias o equipo" on public.reviews for select
  using (status = 'published' or user_id = (select auth.uid()) or public.is_staff());
create policy "reviews: crear la propia" on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active_user());
create policy "reviews: editar la propia" on public.reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_active_user());
create policy "reviews: borrar la propia" on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update on public.reviews from anon, authenticated;
grant insert (user_id, movie_id, title, body, has_spoilers) on public.reviews to authenticated;
grant update (title, body, has_spoilers) on public.reviews to authenticated;

create policy "review_votes: lectura pública" on public.review_votes for select using (true);
create policy "review_votes: votar" on public.review_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active_user());
create policy "review_votes: cambiar el voto propio" on public.review_votes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke insert, update on public.review_votes from anon, authenticated;
grant insert (review_id, user_id, is_helpful) on public.review_votes to authenticated;
grant update (is_helpful) on public.review_votes to authenticated;
create policy "review_votes: retirar el voto propio" on public.review_votes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "review_comments: publicados, propios o equipo" on public.review_comments for select
  using (status = 'published' or user_id = (select auth.uid()) or public.is_staff());
create policy "review_comments: comentar" on public.review_comments for insert to authenticated
  with check (
    user_id = (select auth.uid()) and public.is_active_user()
    and exists (select 1 from public.reviews r where r.id = review_id and r.status = 'published')
  );
create policy "review_comments: editar el propio" on public.review_comments for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "review_comments: borrar el propio" on public.review_comments for delete to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update on public.review_comments from anon, authenticated;
grant insert (review_id, user_id, body) on public.review_comments to authenticated;
grant update (body) on public.review_comments to authenticated;

-- ---------------------------------------------------------------------------
-- Reseñas de cines
-- ---------------------------------------------------------------------------
create policy "cinema_reviews: publicadas, propias o equipo" on public.cinema_reviews for select
  using (status = 'published' or user_id = (select auth.uid()) or public.is_staff());
create policy "cinema_reviews: crear la propia" on public.cinema_reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active_user());
create policy "cinema_reviews: editar la propia" on public.cinema_reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_active_user());
create policy "cinema_reviews: borrar la propia" on public.cinema_reviews for delete to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update on public.cinema_reviews from anon, authenticated;
grant insert (user_id, cinema_id, kind, screen_id, visit_date, projection_format, movie_id, overall, title, body)
  on public.cinema_reviews to authenticated;
grant update (screen_id, visit_date, projection_format, movie_id, overall, title, body)
  on public.cinema_reviews to authenticated;

create policy "cinema_review_scores: lectura pública" on public.cinema_review_scores for select using (true);
create policy "cinema_review_scores: gestionar las propias" on public.cinema_review_scores for all to authenticated
  using (exists (select 1 from public.cinema_reviews r where r.id = review_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.cinema_reviews r where r.id = review_id and r.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Diario, listas, seguidores
-- ---------------------------------------------------------------------------
create policy "user_movies: lectura pública" on public.user_movies for select using (true);
create policy "user_movies: gestionar el propio" on public.user_movies for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_active_user());

create policy "lists: públicas o propias" on public.lists for select
  using (is_public or user_id = (select auth.uid()) or public.is_staff());
create policy "lists: crear la propia" on public.lists for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active_user());
create policy "lists: editar la propia" on public.lists for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "lists: borrar la propia o equipo" on public.lists for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_staff());

create policy "list_items: visibles con su lista" on public.list_items for select
  using (exists (
    select 1 from public.lists l where l.id = list_id
      and (l.is_public or l.user_id = (select auth.uid()) or public.is_staff())
  ));
create policy "list_items: gestionar los propios" on public.list_items for all to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())))
  with check (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));

create policy "follows: lectura pública" on public.follows for select using (true);
create policy "follows: seguir" on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and public.is_active_user());
create policy "follows: dejar de seguir" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Notificaciones: privadas
-- ---------------------------------------------------------------------------
create policy "notifications: las propias" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications: marcar las propias" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: borrar las propias" on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- Denuncias: el denunciante ve las suyas; el equipo, todas
-- ---------------------------------------------------------------------------
create policy "reports: propias o equipo" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_staff());
create policy "reports: denunciar" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and public.is_active_user());
revoke insert, update on public.reports from anon, authenticated;
grant insert (target_type, target_id, reason, details) on public.reports to authenticated;

create policy "moderation_log: equipo" on public.moderation_log for select to authenticated
  using (public.is_staff());
revoke insert, update, delete on public.moderation_log from anon, authenticated;

create policy "sync_runs: equipo" on public.sync_runs for select to authenticated
  using (public.is_staff());
revoke insert, update, delete on public.sync_runs from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Almacenamiento: avatares (cada usuario en su carpeta) y fotos de cines (equipo)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('cinema-photos', 'cinema-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "avatars: lectura pública" on storage.objects for select
  using (bucket_id = 'avatars');
create policy "avatars: subir el propio" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: reemplazar el propio" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: borrar el propio" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "cinema-photos: lectura pública" on storage.objects for select
  using (bucket_id = 'cinema-photos');
create policy "cinema-photos: equipo" on storage.objects for all to authenticated
  using (bucket_id = 'cinema-photos' and public.is_staff())
  with check (bucket_id = 'cinema-photos' and public.is_staff());

-- ---------------------------------------------------------------------
-- 20261130120200_stats_rankings.sql
-- ---------------------------------------------------------------------

-- Butaca · estadísticas, rankings, recomendaciones y funciones de moderación

-- ---------------------------------------------------------------------------
-- Estadísticas de películas (excluye valoraciones marcadas y cuentas suspendidas)
-- ---------------------------------------------------------------------------
create view public.movie_rating_stats with (security_invoker = on) as
select
  r.movie_id,
  count(*)::int as ratings_count,
  round(avg(r.overall), 2) as avg_overall,
  count(*) filter (where r.liked)::int as liked_yes,
  count(r.liked)::int as liked_answers,
  count(*) filter (where r.would_recommend)::int as recommend_yes,
  count(r.would_recommend)::int as recommend_answers,
  count(*) filter (where r.worth_cinema)::int as cinema_yes,
  count(r.worth_cinema)::int as cinema_answers,
  count(*) filter (where r.would_rewatch)::int as rewatch_yes,
  count(r.would_rewatch)::int as rewatch_answers,
  count(*) filter (where r.length_fit = 'too_short')::int as length_too_short,
  count(*) filter (where r.length_fit = 'right')::int as length_right,
  count(*) filter (where r.length_fit = 'too_long')::int as length_too_long,
  max(r.updated_at) as last_rated_at
from public.movie_ratings r
join public.profiles p on p.id = r.user_id
where not r.is_flagged and not p.is_suspended
group by r.movie_id;

create view public.movie_category_stats with (security_invoker = on) as
select
  r.movie_id,
  s.category_key,
  count(*)::int as votes,
  round(avg(s.score), 2) as avg_score
from public.movie_rating_scores s
join public.movie_ratings r on r.id = s.rating_id
join public.profiles p on p.id = r.user_id
where not r.is_flagged and not p.is_suspended
group by r.movie_id, s.category_key;

-- Histograma de puntuaciones generales (cubos 0..10)
create or replace function public.movie_score_distribution(p_movie_id bigint)
returns table (bucket int, votes int)
language sql
stable
set search_path = ''
as $$
  select b.bucket, coalesce(count(r.id), 0)::int
  from generate_series(0, 10) as b(bucket)
  left join public.movie_ratings r
    on r.movie_id = p_movie_id and not r.is_flagged and least(floor(r.overall), 10)::int = b.bucket
    and exists (select 1 from public.profiles p where p.id = r.user_id and not p.is_suspended)
  group by b.bucket
  order by b.bucket;
$$;

-- Feed de críticas con autor, puntuación y película.
-- reader_score: límite inferior del intervalo de Wilson (95 %) de votos "útil" sobre el total.
create view public.review_feed with (security_invoker = on) as
select
  rv.id,
  rv.movie_id,
  rv.user_id,
  rv.title,
  rv.body,
  rv.has_spoilers,
  rv.status,
  rv.helpful_count,
  rv.not_helpful_count,
  rv.comment_count,
  rv.created_at,
  rv.updated_at,
  r.overall,
  p.username::text as username,
  p.display_name,
  p.avatar_url,
  m.title as movie_title,
  m.original_title as movie_original_title,
  m.tmdb_id,
  m.poster_path,
  m.backdrop_path,
  m.release_date,
  m.is_demo as movie_is_demo,
  case
    when rv.helpful_count + rv.not_helpful_count = 0 then 0
    else (
      (rv.helpful_count::numeric / (rv.helpful_count + rv.not_helpful_count))
      + 1.9208 / (rv.helpful_count + rv.not_helpful_count)
      - 1.96 * sqrt(
          ((rv.helpful_count::numeric * rv.not_helpful_count) / (rv.helpful_count + rv.not_helpful_count)
            + 0.9604) / (rv.helpful_count + rv.not_helpful_count)
        ) / (rv.helpful_count + rv.not_helpful_count)
    ) / (1 + 3.8416 / (rv.helpful_count + rv.not_helpful_count))
  end::numeric(6, 4) as reader_score
from public.reviews rv
join public.profiles p on p.id = rv.user_id
join public.movies m on m.id = rv.movie_id
left join public.movie_ratings r on r.user_id = rv.user_id and r.movie_id = rv.movie_id
where not p.is_suspended;

-- ---------------------------------------------------------------------------
-- Ranking bayesiano de películas
--   puntuación = (v·R + m·C) / (v + m)
--   v = votos de la película, R = media de la película,
--   C = media global del conjunto filtrado, m = peso de la media global (p_prior_weight).
-- Una película con un solo voto se queda cerca de la media global; con cientos de votos domina su media real.
-- ---------------------------------------------------------------------------
create or replace function public.movie_ranking(
  p_category text default null,
  p_rated_since timestamptz default null,
  p_release_year int default null,
  p_min_votes int default 3,
  p_prior_weight numeric default 10,
  p_worst boolean default false,
  p_limit int default 20,
  p_offset int default 0
)
returns table (movie_id bigint, votes int, mean numeric, score numeric, global_mean numeric, total_count bigint)
language sql
stable
set search_path = ''
as $$
  with vals as (
    select r.movie_id,
           case when p_category is null then r.overall else s.score end as value
    from public.movie_ratings r
    join public.profiles p on p.id = r.user_id and not p.is_suspended
    join public.movies m on m.id = r.movie_id
    left join public.movie_rating_scores s
      on p_category is not null and s.rating_id = r.id and s.category_key = p_category
    where not r.is_flagged
      and (p_rated_since is null or r.updated_at >= p_rated_since)
      and (p_release_year is null
           or extract(year from coalesce(m.release_date_es, m.release_date))::int = p_release_year)
  ),
  scored as (select * from vals where value is not null),
  prior as (select coalesce(avg(value), 5.0) as c from scored),
  agg as (
    select a.movie_id, count(*)::int as v, avg(a.value) as r
    from scored a group by a.movie_id
  ),
  ranked as (
    select agg.movie_id, agg.v, agg.r, prior.c,
           (agg.v * agg.r + p_prior_weight * prior.c) / (agg.v + p_prior_weight) as bayes
    from agg cross join prior
    where agg.v >= greatest(p_min_votes, 1)
  )
  select movie_id, v, round(r, 2), round(bayes, 3), round(c, 2), count(*) over ()
  from ranked
  order by
    case when p_worst then bayes end asc nulls last,
    case when not p_worst then bayes end desc nulls last,
    v desc, movie_id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

-- "Mejores experiencias en sala": proporción de espectadores que dicen que merece la pena verla en el cine,
-- ordenada por el límite inferior de Wilson para no premiar a películas con dos respuestas.
create or replace function public.movie_cinema_worthiness(
  p_min_answers int default 3,
  p_limit int default 20,
  p_offset int default 0
)
returns table (movie_id bigint, answers int, yes int, share numeric, score numeric, total_count bigint)
language sql
stable
set search_path = ''
as $$
  with agg as (
    select r.movie_id,
           count(r.worth_cinema)::int as n,
           count(*) filter (where r.worth_cinema)::int as y
    from public.movie_ratings r
    join public.profiles p on p.id = r.user_id and not p.is_suspended
    where not r.is_flagged and r.worth_cinema is not null
    group by r.movie_id
  ),
  scored as (
    select movie_id, n, y, y::numeric / n as phat,
      ((y::numeric / n) + 1.9208 / n - 1.96 * sqrt(((y::numeric / n) * (1 - y::numeric / n) + 0.9604 / n) / n))
        / (1 + 3.8416 / n) as lb
    from agg where n >= greatest(p_min_answers, 1)
  )
  select movie_id, n, y, round(phat, 3), round(lb, 4), count(*) over ()
  from scored
  order by lb desc, n desc, movie_id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

-- Actividad reciente de la comunidad: valoraciones, críticas y guardados en los últimos p_days días.
create or replace function public.movie_activity(
  p_days int default 30,
  p_kind text default 'all',
  p_limit int default 20,
  p_offset int default 0
)
returns table (movie_id bigint, ratings int, reviews int, saves int, activity int, total_count bigint)
language sql
stable
set search_path = ''
as $$
  with since as (select now() - make_interval(days => greatest(p_days, 1)) as t),
  r as (
    select movie_id, count(*)::int as n from public.movie_ratings, since
    where updated_at >= since.t and not is_flagged group by movie_id
  ),
  rv as (
    select movie_id, count(*)::int as n from public.reviews, since
    where created_at >= since.t and status = 'published' group by movie_id
  ),
  s as (
    select movie_id, count(*)::int as n from public.user_movies, since
    where updated_at >= since.t and (watchlist or watched or favorite) group by movie_id
  ),
  ids as (select movie_id from r union select movie_id from rv union select movie_id from s),
  combined as (
    select ids.movie_id,
           coalesce(r.n, 0) as ratings, coalesce(rv.n, 0) as reviews, coalesce(s.n, 0) as saves
    from ids
    left join r on r.movie_id = ids.movie_id
    left join rv on rv.movie_id = ids.movie_id
    left join s on s.movie_id = ids.movie_id
  ),
  scored as (
    select *, case
      when p_kind = 'reviews' then reviews
      else ratings * 2 + reviews * 3 + saves
    end as activity
    from combined
  )
  select movie_id, ratings, reviews, saves, activity, count(*) over ()
  from scored
  where activity > 0
  order by activity desc, ratings desc, movie_id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

-- ---------------------------------------------------------------------------
-- Estadísticas y ranking de cines
-- ---------------------------------------------------------------------------
create view public.cinema_rating_stats with (security_invoker = on) as
select
  c.id as cinema_id,
  count(cr.id) filter (where cr.kind = 'establishment')::int as establishment_count,
  round(avg(cr.overall) filter (where cr.kind = 'establishment'), 2) as establishment_avg,
  count(cr.id) filter (where cr.kind = 'session')::int as session_count,
  round(avg(cr.overall) filter (where cr.kind = 'session'), 2) as session_avg
from public.cinemas c
left join public.cinema_reviews cr on cr.cinema_id = c.id and cr.status = 'published'
  and exists (select 1 from public.profiles p where p.id = cr.user_id and not p.is_suspended)
group by c.id;

create view public.cinema_category_stats with (security_invoker = on) as
select
  cr.cinema_id,
  cr.kind,
  s.category_key,
  count(*)::int as votes,
  round(avg(s.score), 2) as avg_score
from public.cinema_review_scores s
join public.cinema_reviews cr on cr.id = s.review_id and cr.status = 'published'
join public.profiles p on p.id = cr.user_id and not p.is_suspended
group by cr.cinema_id, cr.kind, s.category_key;

-- Cada sala se valora con sus propias visitas: no se asume que todas las salas del cine son iguales.
create view public.cinema_screen_stats with (security_invoker = on) as
select
  sc.id as screen_id,
  sc.cinema_id,
  count(cr.id)::int as visits,
  round(avg(cr.overall), 2) as avg_overall,
  round(avg(s_img.score), 2) as avg_image,
  round(avg(s_snd.score), 2) as avg_sound,
  round(avg(s_seat.score), 2) as avg_seats
from public.cinema_screens sc
left join public.cinema_reviews cr
  on cr.screen_id = sc.id and cr.kind = 'session' and cr.status = 'published'
  and exists (select 1 from public.profiles p where p.id = cr.user_id and not p.is_suspended)
left join public.cinema_review_scores s_img on s_img.review_id = cr.id and s_img.category_key = 'image_quality'
left join public.cinema_review_scores s_snd on s_snd.review_id = cr.id and s_snd.category_key = 'sound_quality'
left join public.cinema_review_scores s_seat on s_seat.review_id = cr.id and s_seat.category_key = 'seat_comfort'
group by sc.id, sc.cinema_id;

create or replace function public.cinema_ranking(
  p_category text default null,
  p_city text default null,
  p_min_votes int default 2,
  p_prior_weight numeric default 5,
  p_limit int default 20,
  p_offset int default 0
)
returns table (cinema_id bigint, votes int, mean numeric, score numeric, global_mean numeric, total_count bigint)
language sql
stable
set search_path = ''
as $$
  with vals as (
    select cr.cinema_id,
           case when p_category is null then cr.overall else s.score end as value
    from public.cinema_reviews cr
    join public.profiles p on p.id = cr.user_id and not p.is_suspended
    join public.cinemas c on c.id = cr.cinema_id
    left join public.cinema_review_scores s
      on p_category is not null and s.review_id = cr.id and s.category_key = p_category
    where cr.kind = 'establishment' and cr.status = 'published'
      and (p_city is null or public.normalize_text(c.city) = public.normalize_text(p_city))
  ),
  scored as (select * from vals where value is not null),
  prior as (select coalesce(avg(value), 5.0) as c from scored),
  agg as (select cinema_id, count(*)::int as v, avg(value) as r from scored group by cinema_id),
  ranked as (
    select agg.cinema_id, agg.v, agg.r, prior.c,
           (agg.v * agg.r + p_prior_weight * prior.c) / (agg.v + p_prior_weight) as bayes
    from agg cross join prior where agg.v >= greatest(p_min_votes, 1)
  )
  select cinema_id, v, round(r, 2), round(bayes, 3), round(c, 2), count(*) over ()
  from ranked
  order by bayes desc, v desc, cinema_id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

-- ---------------------------------------------------------------------------
-- Similitud entre películas: géneros compartidos (Jaccard), director, reparto principal
-- y espectadores a los que gustaron ambas.
-- ---------------------------------------------------------------------------
create or replace function public.similar_movies(p_movie_id bigint, p_limit int default 12)
returns table (movie_id bigint, score numeric)
language sql
stable
set search_path = ''
as $$
  with g as (select genre_id from public.movie_genres where movie_id = p_movie_id),
  gcount as (select count(*)::numeric as n from g),
  dirs as (select person_id from public.movie_credits where movie_id = p_movie_id and kind = 'crew' and job = 'Director'),
  leads as (select person_id from public.movie_credits where movie_id = p_movie_id and kind = 'cast' and ord < 6),
  fans as (
    select user_id from public.movie_ratings
    where movie_id = p_movie_id and overall >= 7 and not is_flagged
  ),
  genre_score as (
    select mg.movie_id,
           count(*)::numeric / nullif((select n from gcount) + (
             select count(*) from public.movie_genres x where x.movie_id = mg.movie_id
           ) - count(*), 0) as s
    from public.movie_genres mg join g on g.genre_id = mg.genre_id
    where mg.movie_id <> p_movie_id
    group by mg.movie_id
  ),
  director_score as (
    select c.movie_id, 1.5 * count(*) as s
    from public.movie_credits c join dirs d on d.person_id = c.person_id
    where c.kind = 'crew' and c.job = 'Director' and c.movie_id <> p_movie_id
    group by c.movie_id
  ),
  cast_score as (
    select c.movie_id, least(0.4 * count(*), 1.2) as s
    from public.movie_credits c join leads l on l.person_id = c.person_id
    where c.kind = 'cast' and c.ord < 10 and c.movie_id <> p_movie_id
    group by c.movie_id
  ),
  co_score as (
    select r.movie_id, least(0.15 * count(*), 1.5) as s
    from public.movie_ratings r join fans f on f.user_id = r.user_id
    where r.overall >= 7 and not r.is_flagged and r.movie_id <> p_movie_id
    group by r.movie_id
  ),
  allscores as (
    select movie_id, s from genre_score
    union all select movie_id, s from director_score
    union all select movie_id, s from cast_score
    union all select movie_id, s from co_score
  )
  select a.movie_id, round(sum(a.s), 3)
  from allscores a
  join public.movies m on m.id = a.movie_id
  where m.is_demo = (select is_demo from public.movies where id = p_movie_id)
  group by a.movie_id
  having sum(a.s) >= 0.5
  order by sum(a.s) desc, a.movie_id
  limit least(greatest(p_limit, 1), 50);
$$;

-- ---------------------------------------------------------------------------
-- Recomendaciones personales (solo para el usuario autenticado)
-- Mezcla: afinidad por géneros (respecto a la media propia), directores y actores de lo que le gustó,
-- espectadores con gustos parecidos y, con poco peso, la valoración de la comunidad.
-- ---------------------------------------------------------------------------
create or replace function public.recommend_for_me(p_limit int default 12)
returns table (movie_id bigint, score numeric, reason text)
language plpgsql
stable
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return;
  end if;

  return query
  with mine as (
    select r.movie_id, r.overall, r.overall - avg(r.overall) over () as delta
    from public.movie_ratings r where r.user_id = uid
  ),
  favs as (select um.movie_id from public.user_movies um where um.user_id = uid and um.favorite),
  liked as (
    select m.movie_id, greatest(m.delta, 0) + case when m.overall >= 7 then 1 else 0 end as w
    from mine m where m.overall >= 7 or m.delta >= 1
    union
    select f.movie_id, 1.5 from favs f where not exists (select 1 from mine x where x.movie_id = f.movie_id)
  ),
  excluded as (
    select x.movie_id from mine x
    union select um.movie_id from public.user_movies um
      where um.user_id = uid and (um.watched or um.watchlist or um.favorite)
  ),
  genre_aff as (
    select mg.genre_id, sum(m.delta) / sqrt(count(*)) as w
    from mine m join public.movie_genres mg on mg.movie_id = m.movie_id
    group by mg.genre_id
    having sum(m.delta) > 0
  ),
  director_aff as (
    select c.person_id, sum(l.w) as w
    from liked l join public.movie_credits c on c.movie_id = l.movie_id and c.kind = 'crew' and c.job = 'Director'
    group by c.person_id
  ),
  actor_aff as (
    select c.person_id, sum(l.w) as w
    from liked l join public.movie_credits c on c.movie_id = l.movie_id and c.kind = 'cast' and c.ord < 5
    group by c.person_id
  ),
  neighbours as (
    select r.user_id, count(*)::numeric as w
    from public.movie_ratings r join liked l on l.movie_id = r.movie_id
    where r.user_id <> uid and r.overall >= 7 and not r.is_flagged
    group by r.user_id
  ),
  g as (
    select mg.movie_id, sum(ga.w) as s, (array_agg(ga.genre_id order by ga.w desc))[1] as top_genre
    from public.movie_genres mg join genre_aff ga on ga.genre_id = mg.genre_id
    group by mg.movie_id
  ),
  d as (
    select c.movie_id, 1.5 * sum(da.w) as s, (array_agg(c.person_id order by da.w desc))[1] as top_person
    from public.movie_credits c join director_aff da on da.person_id = c.person_id
    where c.kind = 'crew' and c.job = 'Director'
    group by c.movie_id
  ),
  a as (
    select c.movie_id, 0.6 * sum(aa.w) as s, (array_agg(c.person_id order by aa.w desc))[1] as top_person
    from public.movie_credits c join actor_aff aa on aa.person_id = c.person_id
    where c.kind = 'cast' and c.ord < 8
    group by c.movie_id
  ),
  co as (
    select r.movie_id, least(sum(n.w) * 0.25, 3) as s
    from public.movie_ratings r join neighbours n on n.user_id = r.user_id
    where r.overall >= 7 and not r.is_flagged
    group by r.movie_id
  ),
  q as (
    select st.movie_id, (st.avg_overall - 5) * 0.1 * least(st.ratings_count, 20) / 20.0 as s
    from public.movie_rating_stats st
  ),
  total as (
    select mv.id as movie_id,
      coalesce(g.s, 0) as gs, coalesce(d.s, 0) as ds, coalesce(a.s, 0) as as_, coalesce(co.s, 0) as cs,
      coalesce(q.s, 0) as qs,
      g.top_genre, d.top_person as top_director, a.top_person as top_actor
    from public.movies mv
    left join g on g.movie_id = mv.id
    left join d on d.movie_id = mv.id
    left join a on a.movie_id = mv.id
    left join co on co.movie_id = mv.id
    left join q on q.movie_id = mv.id
    where not exists (select 1 from excluded e where e.movie_id = mv.id)
      and (g.s is not null or d.s is not null or a.s is not null or co.s is not null)
  )
  select t.movie_id,
         round((t.gs + t.ds + t.as_ + t.cs + t.qs)::numeric, 3),
         case greatest(t.gs, t.ds, t.as_, t.cs)
           when t.ds then 'Dirigida por ' || (select pe.name from public.people pe where pe.id = t.top_director)
           when t.as_ then 'Con ' || (select pe.name from public.people pe where pe.id = t.top_actor)
           when t.cs then 'Gusta a espectadores con gustos parecidos a los tuyos'
           else 'Porque sueles puntuar alto el género ' || lower((select ge.name from public.genres ge where ge.id = t.top_genre))
         end
  from total t
  order by (t.gs + t.ds + t.as_ + t.cs + t.qs) desc, t.movie_id
  limit least(greatest(p_limit, 1), 50);
end;
$$;

-- ---------------------------------------------------------------------------
-- Estadísticas personales de un perfil (todo es información pública del perfil)
-- ---------------------------------------------------------------------------
create or replace function public.profile_stats(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'ratings', (select count(*) from public.movie_ratings where user_id = p_user),
    'reviews', (select count(*) from public.reviews where user_id = p_user and status = 'published'),
    'watched', (select count(*) from public.user_movies where user_id = p_user and watched),
    'watchlist', (select count(*) from public.user_movies where user_id = p_user and watchlist),
    'favorites', (select count(*) from public.user_movies where user_id = p_user and favorite),
    'cinema_reviews', (select count(*) from public.cinema_reviews where user_id = p_user and status = 'published'),
    'lists', (select count(*) from public.lists where user_id = p_user and is_public),
    'followers', (select count(*) from public.follows where following_id = p_user),
    'following', (select count(*) from public.follows where follower_id = p_user),
    'avg_overall', (select round(avg(overall), 2) from public.movie_ratings where user_id = p_user),
    'minutes_watched', (
      select coalesce(sum(m.runtime), 0) from public.user_movies um
      join public.movies m on m.id = um.movie_id
      where um.user_id = p_user and um.watched
    ),
    'distribution', (
      select coalesce(jsonb_agg(jsonb_build_object('bucket', b.bucket, 'votes', b.n) order by b.bucket), '[]'::jsonb)
      from (
        select s.bucket, count(r.id)::int as n
        from generate_series(0, 10) as s(bucket)
        left join public.movie_ratings r on r.user_id = p_user and least(floor(r.overall), 10)::int = s.bucket
        group by s.bucket
      ) b
    ),
    'top_genres', (
      select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', t.n, 'avg', t.avg) order by t.n desc), '[]'::jsonb)
      from (
        select ge.name, count(*)::int as n, round(avg(r.overall), 1) as avg
        from public.movie_ratings r
        join public.movie_genres mg on mg.movie_id = r.movie_id
        join public.genres ge on ge.id = mg.genre_id
        where r.user_id = p_user
        group by ge.name
        order by count(*) desc
        limit 5
      ) t
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- Moderación y administración (security definer + comprobación explícita de rol)
-- ---------------------------------------------------------------------------
create or replace function public.moderate_content(
  p_target_type public.report_target,
  p_target_id text,
  p_status public.content_status,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  case p_target_type
    when 'review' then
      update public.reviews set status = p_status where id = p_target_id::bigint;
    when 'review_comment' then
      update public.review_comments set status = p_status where id = p_target_id::bigint;
    when 'cinema_review' then
      update public.cinema_reviews set status = p_status where id = p_target_id::bigint;
    when 'list' then
      if p_status <> 'published' then
        update public.lists set is_public = false where id = p_target_id::bigint;
      end if;
    else
      raise exception 'Tipo de contenido no moderable con esta acción' using errcode = '22023';
  end case;

  insert into public.moderation_log (moderator_id, action, target_type, target_id, note)
  values (auth.uid(), 'status:' || p_status, p_target_type::text, p_target_id, p_note);
end;
$$;

create or replace function public.resolve_report(
  p_report_id bigint,
  p_status public.report_status,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rep public.reports;
begin
  if not public.is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  update public.reports
    set status = p_status, resolution_note = p_note, resolved_by = auth.uid(), resolved_at = now()
    where id = p_report_id
    returning * into rep;
  if rep.id is null then
    raise exception 'Denuncia no encontrada' using errcode = 'P0002';
  end if;
  insert into public.notifications (user_id, actor_id, type, message)
  values (rep.reporter_id, null, 'report_update',
          case p_status when 'resolved' then 'Hemos revisado tu denuncia y hemos actuado sobre el contenido.'
                        else 'Hemos revisado tu denuncia y no incumple las normas.' end);
  insert into public.moderation_log (moderator_id, action, target_type, target_id, note)
  values (auth.uid(), 'report:' || p_status, 'report', p_report_id::text, p_note);
end;
$$;

create or replace function public.set_user_suspended(p_user uuid, p_suspended boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'No puedes suspender tu propia cuenta' using errcode = '22023';
  end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') and not public.is_admin() then
    raise exception 'Solo un administrador puede suspender a otro administrador' using errcode = '42501';
  end if;
  update public.profiles set is_suspended = p_suspended where id = p_user;
  insert into public.moderation_log (moderator_id, action, target_type, target_id, note)
  values (auth.uid(), case when p_suspended then 'suspend' else 'unsuspend' end, 'profile', p_user::text, p_note);
end;
$$;

create or replace function public.set_user_role(p_user uuid, p_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_user = auth.uid() and p_role <> 'admin' then
    raise exception 'No puedes quitarte el rol de administrador' using errcode = '22023';
  end if;
  update public.profiles set role = p_role where id = p_user;
  insert into public.moderation_log (moderator_id, action, target_type, target_id, note)
  values (auth.uid(), 'role:' || p_role, 'profile', p_user::text, null);
end;
$$;

create or replace function public.set_rating_flag(p_rating_id bigint, p_flagged boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  update public.movie_ratings set is_flagged = p_flagged where id = p_rating_id;
  insert into public.moderation_log (moderator_id, action, target_type, target_id, note)
  values (auth.uid(), case when p_flagged then 'flag_rating' else 'unflag_rating' end, 'movie_rating', p_rating_id::text, p_note);
end;
$$;

-- Señales de posible manipulación: ráfagas de valoraciones desde cuentas nuevas sobre una misma película,
-- y cuentas con un volumen de valoraciones anómalo en las últimas 24 horas.
create or replace function public.rating_anomalies()
returns table (kind text, movie_id bigint, user_id uuid, detail text, amount int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
  select 'new_accounts_burst'::text, r.movie_id, null::uuid,
         'Valoraciones de cuentas con menos de 3 días en las últimas 48 h'::text, count(*)::int
  from public.movie_ratings r join public.profiles p on p.id = r.user_id
  where r.created_at > now() - interval '48 hours' and p.created_at > now() - interval '3 days'
  group by r.movie_id having count(*) >= 5
  union all
  select 'high_volume_user'::text, null::bigint, r.user_id,
         'Valoraciones en las últimas 24 h'::text, count(*)::int
  from public.movie_ratings r
  where r.created_at > now() - interval '24 hours'
  group by r.user_id having count(*) >= 40
  order by 5 desc;
end;
$$;

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'suspended', (select count(*) from public.profiles where is_suspended),
    'movies', (select count(*) from public.movies),
    'demo_movies', (select count(*) from public.movies where is_demo),
    'ratings', (select count(*) from public.movie_ratings),
    'ratings_7d', (select count(*) from public.movie_ratings where created_at > now() - interval '7 days'),
    'reviews', (select count(*) from public.reviews),
    'reviews_hidden', (select count(*) from public.reviews where status <> 'published'),
    'comments', (select count(*) from public.review_comments),
    'cinemas', (select count(*) from public.cinemas),
    'cinema_reviews', (select count(*) from public.cinema_reviews),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'award_nominations', (select count(*) from public.award_nominations),
    'last_sync', (
      select jsonb_build_object('job', job, 'status', status, 'finished_at', finished_at)
      from public.sync_runs order by started_at desc limit 1
    )
  );
end;
$$;

revoke execute on function public.moderate_content(public.report_target, text, public.content_status, text) from anon;
revoke execute on function public.resolve_report(bigint, public.report_status, text) from anon;
revoke execute on function public.set_user_suspended(uuid, boolean, text) from anon;
revoke execute on function public.set_user_role(uuid, public.user_role) from anon;
revoke execute on function public.set_rating_flag(bigint, boolean, text) from anon;
revoke execute on function public.rating_anomalies() from anon;
revoke execute on function public.admin_overview() from anon;
revoke execute on function public.rate_limit() from anon, authenticated;
revoke execute on function public.handle_new_user() from anon, authenticated;

-- ---------------------------------------------------------------------
-- 20261130120300_reference_data.sql
-- ---------------------------------------------------------------------

-- Butaca · datos de referencia (no son datos de usuarios ni de películas)

insert into public.rating_categories (key, scope, label, description, sort) values
  ('story_script',   'movie', 'Argumento y guion',            'Solidez de la historia, diálogos y estructura.', 10),
  ('acting',         'movie', 'Interpretaciones',             'Trabajo del reparto.', 20),
  ('direction',      'movie', 'Dirección',                    'Puesta en escena y visión de conjunto.', 30),
  ('cinematography', 'movie', 'Fotografía',                   'Encuadre, luz y color.', 40),
  ('music',          'movie', 'Banda sonora',                 'Música original y seleccionada.', 50),
  ('sound',          'movie', 'Calidad del sonido',           'Mezcla, diseño sonoro y diálogos inteligibles.', 60),
  ('visual_effects', 'movie', 'Efectos visuales',             'Integración y calidad de los efectos.', 70),
  ('editing_pacing', 'movie', 'Montaje y ritmo narrativo',    'Si el ritmo y la duración resultan adecuados para la historia.', 80),
  ('originality',    'movie', 'Originalidad',                 'Aporta algo propio.', 90),
  ('characters',     'movie', 'Desarrollo de los personajes', 'Evolución y profundidad de los personajes.', 100),
  ('ending',         'movie', 'Final',                        'Cierre de la historia.', 110),

  ('image_quality',  'cinema', 'Calidad de imagen',           'Brillo, nitidez y estado de la pantalla.', 10),
  ('sound_quality',  'cinema', 'Calidad del sonido',          'Volumen, claridad y equilibrio.', 20),
  ('seat_comfort',   'cinema', 'Comodidad de las butacas',    null, 30),
  ('cleanliness',    'cinema', 'Limpieza',                    null, 40),
  ('climate',        'cinema', 'Temperatura y climatización', null, 50),
  ('legroom',        'cinema', 'Espacio entre filas',         null, 60),
  ('facilities',     'cinema', 'Instalaciones',               'Vestíbulo, aseos, accesos.', 70),
  ('staff',          'cinema', 'Atención del personal',       null, 80),
  ('organization',   'cinema', 'Organización y puntualidad',  'Horarios respetados, colas, publicidad previa.', 90),
  ('value',          'cinema', 'Relación calidad-precio',     null, 100)
on conflict (key) do update set label = excluded.label, description = excluded.description, sort = excluded.sort;

-- Géneros de películas de TMDB (ids oficiales). La sincronización actualiza los nombres desde la API.
insert into public.genres (id, name, slug) values
  (28, 'Acción', 'accion'),
  (12, 'Aventura', 'aventura'),
  (16, 'Animación', 'animacion'),
  (35, 'Comedia', 'comedia'),
  (80, 'Crimen', 'crimen'),
  (99, 'Documental', 'documental'),
  (18, 'Drama', 'drama'),
  (10751, 'Familia', 'familia'),
  (14, 'Fantasía', 'fantasia'),
  (36, 'Historia', 'historia'),
  (27, 'Terror', 'terror'),
  (10402, 'Música', 'musica'),
  (9648, 'Misterio', 'misterio'),
  (10749, 'Romance', 'romance'),
  (878, 'Ciencia ficción', 'ciencia-ficcion'),
  (10770, 'Película de TV', 'pelicula-de-tv'),
  (53, 'Suspense', 'suspense'),
  (10752, 'Bélica', 'belica'),
  (37, 'Western', 'western')
on conflict (id) do nothing;

insert into public.award_bodies (slug, name, short_name, country, website, sort) values
  ('oscar',          'Premios de la Academia (Óscar)', 'Óscar',          'US', 'https://www.oscars.org/', 10),
  ('globos-de-oro',  'Globos de Oro',                  'Globos de Oro',  'US', 'https://goldenglobes.com/', 20),
  ('bafta',          'Premios BAFTA de Cine',          'BAFTA',          'GB', 'https://www.bafta.org/', 30),
  ('goya',           'Premios Goya',                   'Goya',           'ES', 'https://www.premiosgoya.com/', 40),
  ('cannes',         'Festival de Cannes',             'Cannes',         'FR', 'https://www.festival-cannes.com/', 50),
  ('venecia',        'Festival de Venecia',            'Venecia',        'IT', 'https://www.labiennale.org/', 60),
  ('berlinale',      'Festival de Berlín',             'Berlinale',      'DE', 'https://www.berlinale.de/', 70),
  ('san-sebastian',  'Festival de San Sebastián',      'San Sebastián',  'ES', 'https://www.sansebastianfestival.com/', 80)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- 20261130120400_search.sql
-- ---------------------------------------------------------------------

-- Butaca · búsqueda global insensible a mayúsculas y acentos (índices trigram)

create or replace function public.search_movies(p_query text, p_limit int default 20)
returns setof bigint
language sql stable set search_path = ''
as $$
  select m.id from public.movies m
  where public.normalize_text(m.title) like '%' || public.normalize_text(p_query) || '%'
     or public.normalize_text(m.original_title) like '%' || public.normalize_text(p_query) || '%'
  order by (public.normalize_text(m.title) = public.normalize_text(p_query)) desc,
           extensions.similarity(public.normalize_text(m.title), public.normalize_text(p_query)) desc,
           m.tmdb_popularity desc nulls last
  limit least(greatest(p_limit, 1), 50);
$$;

create or replace function public.search_people(p_query text, p_limit int default 20)
returns table (id int, name text, profile_path text, known_for_department text, credits bigint)
language sql stable set search_path = ''
as $$
  select p.id, p.name, p.profile_path, p.known_for_department,
         (select count(*) from public.movie_credits c where c.person_id = p.id)
  from public.people p
  where public.normalize_text(p.name) like '%' || public.normalize_text(p_query) || '%'
  order by extensions.similarity(public.normalize_text(p.name), public.normalize_text(p_query)) desc, 5 desc
  limit least(greatest(p_limit, 1), 50);
$$;

create or replace function public.search_cinemas(p_query text, p_limit int default 20)
returns setof bigint
language sql stable set search_path = ''
as $$
  select c.id from public.cinemas c
  where public.normalize_text(c.name) like '%' || public.normalize_text(p_query) || '%'
     or public.normalize_text(c.city) like '%' || public.normalize_text(p_query) || '%'
  order by extensions.similarity(public.normalize_text(c.name), public.normalize_text(p_query)) desc
  limit least(greatest(p_limit, 1), 50);
$$;

create or replace function public.search_profiles(p_query text, p_limit int default 20)
returns setof uuid
language sql stable set search_path = ''
as $$
  select p.id from public.profiles p
  where not p.is_suspended
    and (public.normalize_text(p.username::text) like '%' || public.normalize_text(p_query) || '%'
         or public.normalize_text(p.display_name) like '%' || public.normalize_text(p_query) || '%')
  order by extensions.similarity(public.normalize_text(p.username::text), public.normalize_text(p_query)) desc
  limit least(greatest(p_limit, 1), 50);
$$;

-- Críticas: respeta RLS (security invoker) y busca en título y texto
create or replace function public.search_reviews(p_query text, p_limit int default 20)
returns setof bigint
language sql stable set search_path = ''
as $$
  select r.id from public.reviews r
  where r.status = 'published'
    and (public.normalize_text(r.title) like '%' || public.normalize_text(p_query) || '%'
         or public.normalize_text(r.body) like '%' || public.normalize_text(p_query) || '%')
  order by r.helpful_count desc, r.created_at desc
  limit least(greatest(p_limit, 1), 50);
$$;
