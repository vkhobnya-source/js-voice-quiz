#!/usr/bin/env sh
# Создаёт роли БД (для API, входа и доступа) при первом старте Postgres.
# Запускается автоматически при пустом томе; переменные окружения подставляются.

set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  -- Роли, которые ожидают PostgREST и GoTrue (как в Supabase).
  do \$\$ begin
    if not exists (select from pg_roles where rolname = 'anon') then
      create role anon nologin noinherit;
    end if;
    if not exists (select from pg_roles where rolname = 'authenticated') then
      create role authenticated nologin noinherit;
    end if;
    if not exists (select from pg_roles where rolname = 'service_role') then
      create role service_role nologin noinherit bypassrls;
    end if;
    if not exists (select from pg_roles where rolname = 'authenticator') then
      create role authenticator login password '${POSTGRES_PASSWORD}';
    end if;
    if not exists (select from pg_roles where rolname = 'supabase_auth_admin') then
      create role supabase_auth_admin login password '${POSTGRES_PASSWORD}' createrole createdb;
    end if;
  end \$\$;

  grant anon, authenticated, service_role to authenticator;
  grant all on schema public to postgres, anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to postgres, anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to postgres, anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to postgres, anon, authenticated, service_role;
EOSQL
