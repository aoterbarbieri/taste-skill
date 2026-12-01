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
