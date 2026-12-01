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
