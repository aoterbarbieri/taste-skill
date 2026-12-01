-- Pruebas de seguridad de la base de datos (RLS, permisos por columna, restricciones).
-- Requiere los datos de demostración (supabase db reset). Se ejecuta en una transacción que se deshace.
-- Uso: psql "$DB_URL" -v ON_ERROR_STOP=1 -f tests/db/security.sql
begin;

create temp table results (name text, ok boolean, detail text);
grant all on results to authenticated, anon;

create or replace function pg_temp.act_as(username text) returns void language plpgsql as $$
declare uid uuid;
begin
  select id into uid from public.profiles where profiles.username = act_as.username;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function pg_temp.expect_error(name text, stmt text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
    insert into results values (name, false, 'no se produjo error');
  exception when others then
    insert into results values (name, true, sqlerrm);
  end;
end $$;

create or replace function pg_temp.expect_rows(name text, stmt text, expected int) returns void language plpgsql as $$
declare n int;
begin
  execute stmt into n;
  insert into results values (name, n = expected, format('esperado %s, obtenido %s', expected, n));
end $$;

-- 1. Un usuario no puede modificar la valoración de otro (RLS: 0 filas afectadas)
select pg_temp.act_as('demo_marcos');
select pg_temp.expect_rows('no editar valoraciones ajenas',
  $q$ with u as (update public.movie_ratings set overall = 0
       where user_id = (select id from public.profiles where username = 'demo_lucia') returning 1)
     select count(*)::int from u $q$, 0);

-- 2. No puede auto-promocionarse a administrador ni des-suspenderse
select pg_temp.expect_error('no cambiar el propio rol', $q$ update public.profiles set role = 'admin' where id = auth.uid() $q$);
select pg_temp.expect_error('no cambiar is_suspended', $q$ update public.profiles set is_suspended = false where id = auth.uid() $q$);

-- 3. No puede marcar valoraciones como excluidas (columna reservada al equipo)
select pg_temp.expect_error('no tocar is_flagged', $q$ update public.movie_ratings set is_flagged = true where user_id = auth.uid() $q$);

-- 4. Una sola valoración por película
select pg_temp.expect_error('valoración duplicada',
  $q$ insert into public.movie_ratings (user_id, movie_id, overall)
      select auth.uid(), movie_id, 5 from public.movie_ratings where user_id = auth.uid() limit 1 $q$);

-- 5. Puntuaciones fuera de rango o con decimales no válidos
select pg_temp.expect_error('puntuación > 10', $q$ update public.movie_ratings set overall = 11 where user_id = auth.uid() $q$);
select pg_temp.expect_error('puntuación 7,3', $q$ update public.movie_ratings set overall = 7.3 where user_id = auth.uid() $q$);

-- 6. No se puede publicar una crítica sin puntuar la película
select pg_temp.expect_error('crítica sin valoración',
  $q$ insert into public.reviews (user_id, movie_id, title, body)
      select auth.uid(), m.id, 'Título', repeat('texto ', 10) from public.movies m
      where not exists (select 1 from public.movie_ratings r where r.movie_id = m.id and r.user_id = auth.uid()) limit 1 $q$);

-- 7. No se puede votar como útil la propia crítica
select pg_temp.expect_error('voto a la propia crítica',
  $q$ insert into public.review_votes (review_id, user_id) select id, auth.uid() from public.reviews where user_id = auth.uid() limit 1 $q$);

-- 8. No se puede suplantar a otro usuario al insertar
select pg_temp.expect_error('suplantar al insertar',
  $q$ insert into public.follows (follower_id, following_id)
      select (select id from public.profiles where username = 'demo_ines'), (select id from public.profiles where username = 'demo_sara') $q$);

-- 9. Funciones de administración vetadas a usuarios normales
select pg_temp.expect_error('admin_overview vetado', $q$ select public.admin_overview() $q$);
select pg_temp.expect_error('set_user_role vetado', $q$ select public.set_user_role(auth.uid(), 'admin') $q$);

-- 10. Listas privadas y notificaciones solo visibles para su dueño
reset role;
insert into public.lists (user_id, title, is_public)
  select id, 'Lista privada de prueba', false from public.profiles where username = 'demo_lucia';
select pg_temp.act_as('demo_marcos');
select pg_temp.expect_rows('lista privada invisible', $q$ select count(*)::int from public.lists where title = 'Lista privada de prueba' $q$, 0);
select pg_temp.expect_rows('notificaciones ajenas invisibles',
  $q$ select count(*)::int from public.notifications where user_id <> auth.uid() $q$, 0);
select pg_temp.expect_rows('no ve el registro de sincronización', $q$ select count(*)::int from public.sync_runs $q$, 0);
select pg_temp.act_as('demo_lucia');
select pg_temp.expect_rows('la dueña sí ve su lista privada', $q$ select count(*)::int from public.lists where title = 'Lista privada de prueba' $q$, 1);

-- 11. Anónimos: lectura pública sí, escritura no
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select pg_temp.expect_error('anónimo no valora',
  $q$ insert into public.movie_ratings (user_id, movie_id, overall) values ('00000000-0000-4000-8000-000000000002', 1, 5) $q$);
select pg_temp.expect_rows('anónimo lee críticas publicadas',
  $q$ select least(count(*), 1)::int from public.review_feed $q$, 1);

-- 12. Límite de frecuencia: más de 10 críticas en una hora
reset role;
select pg_temp.act_as('demo_tomas');
do $$
declare i int; m record; failed boolean := false;
begin
  for m in select id from public.movies where is_demo and id not in (select movie_id from public.movie_ratings where user_id = auth.uid()) limit 12 loop
    insert into public.movie_ratings (user_id, movie_id, overall) values (auth.uid(), m.id, 6);
  end loop;
  for m in select r.movie_id from public.movie_ratings r where r.user_id = auth.uid()
             and not exists (select 1 from public.reviews v where v.user_id = r.user_id and v.movie_id = r.movie_id) loop
    begin
      insert into public.reviews (user_id, movie_id, title, body) values (auth.uid(), m.movie_id, 'Prueba', repeat('texto ', 10));
    exception when others then
      if sqlstate = 'P0429' then failed := true; exit; end if;
      raise;
    end;
  end loop;
  insert into results values ('límite de 10 críticas por hora', failed, case when failed then 'bloqueado' else 'no se bloqueó' end);
end $$;

-- 13. Moderador sí puede usar funciones de moderación
reset role;
select pg_temp.act_as('demo_admin');
select pg_temp.expect_rows('admin ve el resumen', $q$ select (case when public.admin_overview() ? 'users' then 1 else 0 end) $q$, 1);

reset role;
select name, case when ok then 'OK' else 'FALLO' end as resultado, detail from results;
select case when bool_and(ok) then 'TODAS LAS PRUEBAS SUPERADAS' else 'HAY FALLOS' end as resumen, count(*) from results;
rollback;
