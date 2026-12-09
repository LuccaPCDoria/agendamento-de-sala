-- Compatibilidade para o PostgreSQL isolado de desenvolvimento.
-- O Supabase real mantém o próprio esquema auth.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  instance_id uuid,
  aud text,
  role text,
  email text not null,
  encrypted_password text not null,
  email_confirmed_at timestamptz,
  raw_app_meta_data jsonb,
  raw_user_meta_data jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmation_token text,
  recovery_token text,
  email_change_token_new text,
  email_change text,
  banned_until timestamptz
);
create unique index if not exists usuarios_locais_email_unico on auth.users (lower(email));

create table if not exists auth.identities (
  provider_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  identity_data jsonb not null,
  provider text not null,
  last_sign_in_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  primary key (provider, provider_id)
);

create table if not exists auth.sessoes_locais (
  token_hash text primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  expira_em timestamptz not null default (now() + interval '8 hours')
);
create index if not exists sessoes_locais_usuario_idx on auth.sessoes_locais (usuario_id);

alter table auth.users enable row level security;
alter table auth.identities enable row level security;
alter table auth.sessoes_locais enable row level security;
