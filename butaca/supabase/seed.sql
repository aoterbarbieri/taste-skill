-- Butaca · DATOS DE DEMOSTRACIÓN (solo desarrollo local)
-- Se cargan con `supabase db reset`. No se aplican con `supabase db push` en producción.
-- Todas las películas y cines son ficticios y llevan is_demo = true; la interfaz los marca como
-- «Demostración». Los usuarios demo_* existen solo en local. Contraseña de todos: butaca-demo-2026

select setseed(0.42);

-- Usuarios de demostración ---------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000',
  ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  'authenticated', 'authenticated',
  'demo' || n || '@butaca.local',
  extensions.crypt('butaca-demo-2026', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('username', u.username, 'display_name', u.display_name),
  now() - (n * interval '20 days'), now(),
  '', '', '', ''
from (values
  (1, 'demo_admin', 'Admin de demostración'),
  (2, 'demo_lucia', 'Lucía (demo)'),
  (3, 'demo_marcos', 'Marcos (demo)'),
  (4, 'demo_ines', 'Inés (demo)'),
  (5, 'demo_pablo', 'Pablo (demo)'),
  (6, 'demo_sara', 'Sara (demo)'),
  (7, 'demo_tomas', 'Tomás (demo)'),
  (8, 'demo_nuria', 'Nuria (demo)')
) as u(n, username, display_name);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
from auth.users where email like 'demo%@butaca.local';

update public.profiles set role = 'admin', bio = 'Cuenta de administración de demostración.'
  where username = 'demo_admin';
update public.profiles set bio = 'Perfil de demostración. Sus valoraciones son ficticias.', city = 'Madrid'
  where username like 'demo\_%' and username <> 'demo_admin';

-- Personas ficticias (ids negativos para no chocar nunca con ids de TMDB) --------
insert into public.people (id, name, known_for_department) values
  (-1, 'Irene Valcárcel', 'Directing'), (-2, 'Óscar Medina Ruiz', 'Directing'),
  (-3, 'Hana Sato', 'Directing'), (-4, 'Teo Alvarado', 'Directing'),
  (-5, 'Marta Quiroga', 'Writing'), (-6, 'Daniel Ferrán', 'Writing'),
  (-11, 'Alba Recio', 'Acting'), (-12, 'Nicolás Brea', 'Acting'), (-13, 'Carmen Lozoya', 'Acting'),
  (-14, 'Bruno Esteve', 'Acting'), (-15, 'Yaiza Molina', 'Acting'), (-16, 'Hugo Ferrer', 'Acting'),
  (-17, 'Lena Hartmann', 'Acting'), (-18, 'Samuel Okafor', 'Acting');

-- Películas ficticias ----------------------------------------------------------
insert into public.movies (title, original_title, overview, tagline, release_date, release_date_es, runtime,
                           original_language, origin_countries, certification_es, source, is_demo, details_synced_at)
values
  ('La última sesión', 'La última sesión', 'Un proyeccionista jubilado vuelve a abrir durante una noche el cine de su pueblo para despedir la sala con la película que nunca llegó a proyectar.', 'Una noche, una bobina, un pueblo entero.', current_date - 21, current_date - 21, 104, 'es', '{ES}', '7', 'demo', true, now()),
  ('Mareas de ceniza', 'Mareas de ceniza', 'Tras una erupción volcánica, dos hermanas enfrentadas deben evacuar la granja familiar en menos de un día.', null, current_date - 14, current_date - 14, 131, 'es', '{ES}', '12', 'demo', true, now()),
  ('Órbita baja', 'Low Orbit', 'Una ingeniera de mantenimiento queda atrapada en una estación orbital en desuso con un sistema que se niega a apagarse.', 'El silencio también tiene órbita.', current_date - 30, current_date - 7, 118, 'en', '{US,GB}', '12', 'demo', true, now()),
  ('El jardín de invierno', 'El jardín de invierno', 'Una botánica viuda y un adolescente expulsado del instituto restauran un invernadero abandonado.', null, current_date - 45, current_date - 40, 96, 'es', '{ES,AR}', 'TP', 'demo', true, now()),
  ('Ruido blanco en Lavapiés', 'Ruido blanco en Lavapiés', 'Comedia coral sobre los vecinos de un edificio que intentan grabar un disco en el sótano sin que se entere la comunidad.', null, current_date - 10, current_date - 10, 92, 'es', '{ES}', '7', 'demo', true, now()),
  ('Sombras sobre Kioto', 'Kyōto no kage', 'Un detective retirado investiga la desaparición de un restaurador de máscaras de teatro nō.', null, current_date - 60, current_date - 28, 142, 'ja', '{JP}', '16', 'demo', true, now()),
  ('Fuera de campo', 'Fuera de campo', 'Documental sobre las personas que trabajan detrás de la pantalla en un festival de cine de provincias.', null, current_date - 90, current_date - 85, 78, 'es', '{ES}', 'TP', 'demo', true, now()),
  ('La casa sin puertas', 'La casa sin puertas', 'Una familia se muda a una casa cuyas habitaciones cambian de sitio cada noche.', 'Nadie sale igual que entra.', current_date - 5, current_date - 5, 99, 'es', '{ES,MX}', '16', 'demo', true, now()),
  ('Partitura para un faro', 'Partitura para un faro', 'Un compositor sordo de un oído acepta componer la banda sonora de una película rodada en un faro gallego.', null, current_date + 12, current_date + 12, 110, 'es', '{ES}', null, 'demo', true, now()),
  ('Velocidad terminal', 'Terminal Velocity', 'Una piloto de pruebas descubre que el prototipo que debe certificar ha sido saboteado desde dentro.', null, current_date + 26, current_date + 26, 127, 'en', '{US}', null, 'demo', true, now()),
  ('Los años de la radio', 'Los años de la radio', 'Retrato de una emisora pirata en la Barcelona de 1977 y de la locutora que la mantuvo en antena.', null, current_date + 40, current_date + 40, 115, 'es', '{ES}', null, 'demo', true, now()),
  ('Kilómetro cero', 'Kilómetro cero', 'Un repartidor y una opositora coinciden cada madrugada en la Puerta del Sol durante un invierno.', null, current_date - 200, current_date - 190, 101, 'es', '{ES}', '7', 'demo', true, now());

-- Géneros
insert into public.movie_genres (movie_id, genre_id)
select m.id, g.genre_id
from public.movies m
join (values
  ('La última sesión', 18), ('La última sesión', 35),
  ('Mareas de ceniza', 18), ('Mareas de ceniza', 53),
  ('Órbita baja', 878), ('Órbita baja', 53),
  ('El jardín de invierno', 18), ('El jardín de invierno', 10751),
  ('Ruido blanco en Lavapiés', 35), ('Ruido blanco en Lavapiés', 10402),
  ('Sombras sobre Kioto', 80), ('Sombras sobre Kioto', 9648),
  ('Fuera de campo', 99),
  ('La casa sin puertas', 27), ('La casa sin puertas', 9648),
  ('Partitura para un faro', 18), ('Partitura para un faro', 10402),
  ('Velocidad terminal', 28), ('Velocidad terminal', 53),
  ('Los años de la radio', 18), ('Los años de la radio', 36),
  ('Kilómetro cero', 10749), ('Kilómetro cero', 35)
) as g(title, genre_id) on g.title = m.title
where m.is_demo;

-- Créditos
insert into public.movie_credits (movie_id, person_id, kind, character, job, department, ord)
select m.id, c.person_id, c.kind::public.credit_kind, c.character, c.job, c.department, c.ord
from public.movies m
join (values
  ('La última sesión', -1, 'crew', null, 'Director', 'Directing', 0),
  ('La última sesión', -5, 'crew', null, 'Screenplay', 'Writing', 1),
  ('La última sesión', -12, 'cast', 'Anselmo', '', null, 0),
  ('La última sesión', -11, 'cast', 'Rocío', '', null, 1),
  ('Mareas de ceniza', -1, 'crew', null, 'Director', 'Directing', 0),
  ('Mareas de ceniza', -6, 'crew', null, 'Screenplay', 'Writing', 1),
  ('Mareas de ceniza', -13, 'cast', 'Elena', '', null, 0),
  ('Mareas de ceniza', -15, 'cast', 'Pilar', '', null, 1),
  ('Órbita baja', -4, 'crew', null, 'Director', 'Directing', 0),
  ('Órbita baja', -17, 'cast', 'Dr. Ada Lindqvist', '', null, 0),
  ('Órbita baja', -18, 'cast', 'Control', '', null, 1),
  ('El jardín de invierno', -2, 'crew', null, 'Director', 'Directing', 0),
  ('El jardín de invierno', -13, 'cast', 'Amparo', '', null, 0),
  ('El jardín de invierno', -16, 'cast', 'Iker', '', null, 1),
  ('Ruido blanco en Lavapiés', -2, 'crew', null, 'Director', 'Directing', 0),
  ('Ruido blanco en Lavapiés', -14, 'cast', 'Fermín', '', null, 0),
  ('Ruido blanco en Lavapiés', -11, 'cast', 'Nadia', '', null, 1),
  ('Sombras sobre Kioto', -3, 'crew', null, 'Director', 'Directing', 0),
  ('Fuera de campo', -1, 'crew', null, 'Director', 'Directing', 0),
  ('La casa sin puertas', -4, 'crew', null, 'Director', 'Directing', 0),
  ('La casa sin puertas', -15, 'cast', 'Clara', '', null, 0),
  ('La casa sin puertas', -12, 'cast', 'Andrés', '', null, 1),
  ('Partitura para un faro', -2, 'crew', null, 'Director', 'Directing', 0),
  ('Partitura para un faro', -14, 'cast', 'Xoán', '', null, 0),
  ('Velocidad terminal', -4, 'crew', null, 'Director', 'Directing', 0),
  ('Velocidad terminal', -17, 'cast', 'Cpt. Rhea Moss', '', null, 0),
  ('Los años de la radio', -1, 'crew', null, 'Director', 'Directing', 0),
  ('Los años de la radio', -11, 'cast', 'Montse', '', null, 0),
  ('Kilómetro cero', -2, 'crew', null, 'Director', 'Directing', 0),
  ('Kilómetro cero', -16, 'cast', 'Dani', '', null, 0),
  ('Kilómetro cero', -15, 'cast', 'Lucía', '', null, 1)
) as c(title, person_id, kind, character, job, department, ord) on c.title = m.title
where m.is_demo;

-- Listados: cartelera y próximos estrenos (demo)
insert into public.movie_list_entries (kind, region, movie_id, position)
select 'now_playing', 'ES', id, row_number() over (order by release_date_es desc)
from public.movies where is_demo and release_date_es between current_date - 60 and current_date;
insert into public.movie_list_entries (kind, region, movie_id, position)
select 'upcoming', 'ES', id, row_number() over (order by release_date_es)
from public.movies where is_demo and release_date_es > current_date;

-- Valoraciones ficticias -----------------------------------------------------
-- Cada película tiene una "calidad base" distinta y un número distinto de votos para que el ranking bayesiano
-- se pueda comprobar (p. ej. 'Kilómetro cero' tiene un único 10 y no debe encabezar el ranking).
with base(title, quality, voters) as (values
  ('La última sesión', 8.4, 7), ('Mareas de ceniza', 7.6, 6), ('Órbita baja', 7.0, 7),
  ('El jardín de invierno', 6.8, 4), ('Ruido blanco en Lavapiés', 6.1, 5), ('Sombras sobre Kioto', 8.0, 5),
  ('Fuera de campo', 7.2, 3), ('La casa sin puertas', 5.2, 6), ('Kilómetro cero', 10, 1)
),
voters as (
  select b.title, b.quality, p.id as user_id, row_number() over (partition by b.title order by p.username) as rn, b.voters
  from base b cross join public.profiles p where p.username like 'demo\_%' and p.username <> 'demo_admin'
)
insert into public.movie_ratings (user_id, movie_id, overall, liked, would_recommend, worth_cinema, would_rewatch, length_fit, best_aspect, created_at, updated_at)
select v.user_id, m.id,
       greatest(0, least(10, round((v.quality + (random() - 0.5) * 2.4) * 2) / 2)),
       null, null, null, null, null, null,
       now() - (random() * interval '20 days'), now() - (random() * interval '20 days')
from voters v join public.movies m on m.title = v.title and m.is_demo
where v.rn <= v.voters;

update public.movie_ratings set
  liked = overall >= 6,
  would_recommend = overall >= 6.5,
  worth_cinema = overall >= 7 or random() < 0.2,
  would_rewatch = overall >= 7.5,
  length_fit = case when random() < 0.7 then 'right' when random() < 0.5 then 'too_long' else 'too_short' end
where user_id in (select id from public.profiles where username like 'demo\_%');

insert into public.movie_rating_scores (rating_id, category_key, score)
select r.id, c.key, greatest(0, least(10, round((r.overall + (random() - 0.5) * 3) * 2) / 2))
from public.movie_ratings r
cross join public.rating_categories c
where c.scope = 'movie' and random() < 0.85;

-- Críticas ficticias
insert into public.reviews (user_id, movie_id, title, body, has_spoilers, created_at, updated_at)
select r.user_id, r.movie_id, t.title, t.body, t.spoiler, d.t, d.t
from public.movie_ratings r
join public.profiles p on p.id = r.user_id
join public.movies m on m.id = r.movie_id
join (values
  ('demo_lucia', 'La última sesión', 'Una carta de amor a las salas de pueblo', 'Texto de demostración. La película dedica su mejor tramo a la cabina de proyección y consigue que el sonido del proyector funcione como un personaje más. El último acto se alarga un poco, pero la emoción llega.', false),
  ('demo_marcos', 'La última sesión', 'Bonita pero previsible', 'Texto de demostración. Se ve con gusto y las interpretaciones sostienen la historia, aunque el guion no se arriesga en ningún momento y se intuye cada giro con media hora de antelación.', false),
  ('demo_ines', 'Órbita baja', 'El final lo cambia todo', 'Texto de demostración con spoilers: el sistema que no se apaga resulta ser la propia protagonista, una copia de su conciencia cargada años antes. La revelación está bien sembrada desde el primer plano.', true),
  ('demo_pablo', 'Sombras sobre Kioto', 'Cine negro con paciencia', 'Texto de demostración. Ritmo pausado y fotografía nocturna magnífica. Pide atención, pero recompensa: cada máscara que aparece en pantalla es una pista.', false),
  ('demo_sara', 'La casa sin puertas', 'Buena idea, desarrollo flojo', 'Texto de demostración. La premisa da para mucho más de lo que ofrece. El diseño de sonido asusta más que el guion y los personajes apenas cambian de principio a fin.', false),
  ('demo_tomas', 'Mareas de ceniza', 'Dos actrices enormes', 'Texto de demostración. La tensión entre las hermanas se sostiene en miradas más que en diálogos. La secuencia de la evacuación nocturna justifica verla en una sala grande.', false)
) as t(username, movie_title, title, body, spoiler) on t.username = p.username and t.movie_title = m.title
cross join lateral (select now() - (random() * interval '10 days') as t) d;

insert into public.review_votes (review_id, user_id, is_helpful)
select rv.id, p.id, random() < 0.8
from public.reviews rv cross join public.profiles p
where p.username like 'demo\_%' and p.id <> rv.user_id and random() < 0.55;

insert into public.review_comments (review_id, user_id, body)
select rv.id, p.id, 'Comentario de demostración: coincido en lo del sonido.'
from public.reviews rv join public.profiles p on p.username = 'demo_nuria'
where rv.user_id <> p.id
limit 3;

-- Diario y listas
insert into public.user_movies (user_id, movie_id, watched, watched_at, favorite)
select r.user_id, r.movie_id, true, current_date - (random() * 20)::int, r.overall >= 9
from public.movie_ratings r;
insert into public.user_movies (user_id, movie_id, watchlist)
select p.id, m.id, true from public.profiles p cross join public.movies m
where p.username in ('demo_lucia', 'demo_marcos') and m.is_demo and m.release_date_es > current_date;

insert into public.lists (user_id, title, description, is_public, is_ranked)
select id, 'Para ver en pantalla grande (demo)', 'Lista de demostración.', true, true from public.profiles where username = 'demo_lucia';
insert into public.list_items (list_id, movie_id, position)
select l.id, m.id, row_number() over (order by m.title)
from public.lists l cross join public.movies m
where l.title = 'Para ver en pantalla grande (demo)' and m.title in ('Órbita baja', 'Mareas de ceniza', 'Sombras sobre Kioto');

insert into public.follows (follower_id, following_id)
select a.id, b.id from public.profiles a cross join public.profiles b
where a.username like 'demo\_%' and b.username in ('demo_lucia', 'demo_pablo') and a.id <> b.id;

-- Cines ficticios ----------------------------------------------------------------
insert into public.cinemas (slug, name, chain, address, city, province, postal_code, screens_count,
                            accessibility, services, technologies, source, is_demo)
values
  ('demo-cines-alameda', 'Cines Alameda (demo)', null, 'Calle Ficticia 12', 'Madrid', 'Madrid', '28000', 3,
   '{"Acceso sin escalones","Espacios para silla de ruedas","Bucle magnético en sala 1"}',
   '{"Venta en taquilla","Cafetería","Aparcamiento de bicicletas"}', '{"Láser 4K","Dolby Atmos"}', 'demo', true),
  ('demo-sala-faro', 'Sala Faro (demo)', null, 'Rúa Imaxinaria 3', 'A Coruña', 'A Coruña', '15000', 1,
   '{"Rampa de acceso"}', '{"Versión original subtitulada","Cineclub"}', '{"Digital 2K","35 mm"}', 'demo', true),
  ('demo-multicines-puerto', 'Multicines Puerto (demo)', 'Cadena Demo', 'Avenida Inventada 40', 'Valencia', 'Valencia', '46000', 2,
   '{"Ascensor","Aseo adaptado"}', '{"Venta online","Palomitas","Parking"}', '{"IMAX con láser","Dolby Atmos","Digital 2K"}', 'demo', true);

insert into public.cinema_screens (cinema_id, name, seats, technologies)
select c.id, s.name, s.seats, s.tech
from public.cinemas c
join (values
  ('demo-cines-alameda', 'Sala 1', 220, '{"Láser 4K","Dolby Atmos"}'::text[]),
  ('demo-cines-alameda', 'Sala 2', 140, '{"Digital 2K"}'::text[]),
  ('demo-cines-alameda', 'Sala 3', 80, '{"Digital 2K"}'::text[]),
  ('demo-sala-faro', 'Sala única', 160, '{"Digital 2K","35 mm"}'::text[]),
  ('demo-multicines-puerto', 'Sala IMAX', 320, '{"IMAX con láser"}'::text[]),
  ('demo-multicines-puerto', 'Sala 2', 120, '{"Digital 2K"}'::text[])
) as s(slug, name, seats, tech) on s.slug = c.slug;

-- Reseñas del establecimiento
insert into public.cinema_reviews (user_id, cinema_id, kind, overall, title, body)
select p.id, c.id, 'establishment',
       greatest(0, least(10, round((q.base + (random() - 0.5) * 2) * 2) / 2)),
       'Reseña de demostración', 'Texto de demostración sobre el establecimiento.'
from public.profiles p
cross join public.cinemas c
join (values ('demo-cines-alameda', 7.8), ('demo-sala-faro', 8.6), ('demo-multicines-puerto', 6.4)) as q(slug, base) on q.slug = c.slug
where p.username like 'demo\_%' and p.username <> 'demo_admin' and random() < 0.75;

-- Visitas concretas: la sala IMAX y la sala 2 del mismo cine reciben valoraciones muy distintas.
insert into public.cinema_reviews (user_id, cinema_id, kind, screen_id, visit_date, projection_format, overall, body)
select p.id, sc.cinema_id, 'session', sc.id, current_date - (random() * 30)::int - 1,
       sc.technologies[1],
       case when sc.name = 'Sala IMAX' then 9 when sc.name = 'Sala 2' then 5 else 7.5 end,
       'Visita de demostración.'
from public.profiles p
join public.cinema_screens sc on true
where p.username in ('demo_lucia', 'demo_pablo', 'demo_sara');

insert into public.cinema_review_scores (review_id, category_key, score)
select cr.id, c.key, greatest(0, least(10, round((cr.overall + (random() - 0.5) * 2.5) * 2) / 2))
from public.cinema_reviews cr cross join public.rating_categories c
where c.scope = 'cinema';
