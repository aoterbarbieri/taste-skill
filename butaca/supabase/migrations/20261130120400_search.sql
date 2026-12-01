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
