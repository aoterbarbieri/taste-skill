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
