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
