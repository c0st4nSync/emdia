-- =====================================================================
-- Finanças da Casa (Emdia) — esquema do Supabase
-- Rode este arquivo inteiro no painel: SQL Editor > New query > Run.
-- Pode rodar de novo sem perder dados (cria só o que falta).
-- =====================================================================
--
-- PASSO A PASSO (uma vez só)
-- 1. Crie o projeto em supabase.com. Em Project Settings > API copie a
--    "Project URL" e a chave "anon public" e cole no index.html, no lugar
--    de 'COLE_AQUI'. Nunca use a chave "service_role" no site.
-- 2. SQL Editor > New query: cole este arquivo e clique em Run.
--    Ele cria a casa "Nossa casa" com as categorias padrão.
-- 3. Authentication > Sign In / Providers > Email: deixe Email ligado e
--    DESLIGUE "Allow new users to sign up" (cadastro público fechado).
-- 4. Authentication > URL Configuration: em "Site URL" e "Redirect URLs"
--    coloque o endereço do GitHub Pages (ex.: https://SEU-USUARIO.github.io/emdia/).
--    É para onde o link de "Esqueci minha senha" leva.
-- 5. Authentication > Users > Add user > Create new user: cadastre os 4
--    e-mails com senha provisória e marque "Auto Confirm User".
--    Cada um entra na casa como 'member' automaticamente.
-- 6. SQL Editor: promova os 2 administradores e ajuste os nomes:
--      update public.profiles set role = 'admin'
--       where email in ('admin1@exemplo.com', 'admin2@exemplo.com');
--      update public.profiles set nome = 'Ana' where email = 'admin1@exemplo.com';
-- 7. Avise a família: no primeiro acesso, use "Esqueci minha senha" para
--    trocar a senha provisória.
-- =====================================================================

create extension if not exists pgcrypto;
create schema if not exists private;  -- fora da API: só as políticas usam

-- ===== Casa (configurações globais do orçamento) =====
create table if not exists public.households (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null default 'Nossa casa',
  inicio_mes     smallint not null default 1  check (inicio_mes between 1 and 28),
  base_limite    text     not null default 'atual' check (base_limite in ('atual', 'media')),
  meta_economia  smallint not null default 10 check (meta_economia between 0 and 90),
  criado_em      timestamptz not null default now()
);

-- ===== Perfis (1 por usuário do Auth) =====
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  nome          text not null,
  email         text not null,
  role          text not null default 'member' check (role in ('admin', 'member')),
  household_id  uuid references public.households (id) on delete set null,
  preferencias  jsonb not null default '{}'::jsonb,  -- tema, notificações
  criado_em     timestamptz not null default now(),
  unique (household_id, id)
);
create index if not exists profiles_household_idx on public.profiles (household_id);

-- ===== Funções usadas nas políticas =====
-- security definer: leem profiles sem cair na própria RLS (evita recursão).
create or replace function private.my_household()
returns uuid language sql stable security definer set search_path = '' as $$
  select household_id from public.profiles where id = (select auth.uid())
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' from public.profiles where id = (select auth.uid())), false)
$$;

revoke all on function private.my_household(), private.is_admin() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.my_household(), private.is_admin() to authenticated;

-- ===== Categorias =====
create table if not exists public.categories (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  nome          text not null check (length(nome) between 1 and 30),
  icone         text not null default '📦',
  cor           text not null default '#4F6478' check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  arquivada     boolean not null default false,
  criado_em     timestamptz not null default now(),
  unique (household_id, id)
);
create index if not exists categories_household_idx on public.categories (household_id);

-- ===== Receitas =====
-- 'fixa' define o limite do mês; 'bonus' nunca aumenta o limite do mês seguinte.
create table if not exists public.incomes (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households (id) on delete cascade,
  descricao       text not null check (length(descricao) between 1 and 60),
  valor_centavos  bigint not null check (valor_centavos > 0),
  tipo            text not null check (tipo in ('fixa', 'bonus')),
  destino         text check (destino in ('meta', 'saldo_livre')),
  data            date not null,
  criado_por      uuid default auth.uid() references public.profiles (id) on delete set null,
  criado_em       timestamptz not null default now(),
  check ((tipo = 'bonus') = (destino is not null))  -- só bônus tem destino
);
create index if not exists incomes_household_data_idx on public.incomes (household_id, data);

-- ===== Contas (recorrência e status) =====
create table if not exists public.bills (
  id                   uuid primary key default gen_random_uuid(),
  household_id         uuid not null references public.households (id) on delete cascade,
  descricao            text not null check (length(descricao) between 1 and 60),
  valor_centavos       bigint not null check (valor_centavos > 0),
  primeiro_vencimento  date not null,
  category_id          uuid not null,
  recorrencia          text not null default 'mensal' check (recorrencia in ('unica', 'semanal', 'mensal', 'anual')),
  status               text not null default 'ativa' check (status in ('ativa', 'encerrada')),
  valores_ajustados    jsonb not null default '{}'::jsonb,  -- período → centavos daquele vencimento
  pagamentos           jsonb not null default '{}'::jsonb,  -- período → id da despesa que pagou
  criado_por           uuid default auth.uid() references public.profiles (id) on delete set null,
  criado_em            timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, category_id) references public.categories (household_id, id)
);
create index if not exists bills_household_idx on public.bills (household_id);
create index if not exists bills_category_idx on public.bills (category_id);

-- ===== Despesas (parcelamento e vínculo opcional com conta) =====
create table if not exists public.expenses (
  id               uuid primary key default gen_random_uuid(),
  household_id     uuid not null references public.households (id) on delete cascade,
  descricao        text not null default '' check (length(descricao) <= 60),
  valor_centavos   bigint not null check (valor_centavos > 0),
  data             date not null,
  category_id      uuid not null,
  member_id        uuid,
  forma_pagamento  text not null check (forma_pagamento in ('Dinheiro', 'Débito', 'Crédito', 'Pix')),
  parcela_grupo    uuid,
  parcela_n        smallint,
  parcela_total    smallint check (parcela_total between 2 and 24),
  bill_id          uuid,
  bill_periodo     text,
  criado_por       uuid default auth.uid() references public.profiles (id) on delete set null,
  criado_em        timestamptz not null default now(),
  unique (household_id, id),
  check ((parcela_grupo is null) = (parcela_n is null) and (parcela_n is null) = (parcela_total is null)),
  check (parcela_n is null or parcela_n between 1 and parcela_total),
  foreign key (household_id, category_id) references public.categories (household_id, id),
  foreign key (household_id, member_id) references public.profiles (household_id, id) on delete set null (member_id),
  foreign key (household_id, bill_id) references public.bills (household_id, id) on delete set null (bill_id)
);
create index if not exists expenses_household_data_idx on public.expenses (household_id, data);
create index if not exists expenses_category_idx on public.expenses (category_id);
create index if not exists expenses_member_idx on public.expenses (member_id);
create index if not exists expenses_bill_idx on public.expenses (bill_id) where bill_id is not null;

-- ===== Anexos (notinhas no Storage) =====
create table if not exists public.attachments (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  expense_id    uuid not null,
  nome          text not null,
  tipo          text not null check (tipo in ('image/jpeg', 'image/png', 'application/pdf')),
  tamanho       integer not null check (tamanho between 1 and 10485760),
  storage_path  text not null unique,  -- "<household_id>/<id>.jpg" no bucket notinhas
  criado_em     timestamptz not null default now(),
  foreign key (household_id, expense_id) references public.expenses (household_id, id) on delete cascade
);
create index if not exists attachments_household_idx on public.attachments (household_id);
create index if not exists attachments_expense_idx on public.attachments (expense_id);

-- ===== Limites por categoria e mês (só administradores mudam) =====
create table if not exists public.limits (
  household_id    uuid not null references public.households (id) on delete cascade,
  mes             text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),  -- "aaaa-mm"
  category_id     uuid not null,
  valor_centavos  bigint not null check (valor_centavos > 0),
  atualizado_em   timestamptz not null default now(),
  primary key (household_id, mes, category_id),
  foreign key (household_id, category_id) references public.categories (household_id, id) on delete cascade
);
create index if not exists limits_category_idx on public.limits (category_id);

-- ===== Sugestões de limite já respondidas (só administradores) =====
create table if not exists public.suggestions (
  household_id   uuid not null references public.households (id) on delete cascade,
  chave          text not null,  -- "aaaa-mm:tipo:categoria"
  estado         text not null default 'ignorada' check (estado in ('aceita', 'ignorada')),
  respondido_em  timestamptz not null default now(),
  primary key (household_id, chave)
);

-- =====================================================================
-- RLS: cada pessoa só enxerga a própria casa
-- =====================================================================
alter table public.households  enable row level security;
alter table public.profiles    enable row level security;
alter table public.categories  enable row level security;
alter table public.incomes     enable row level security;
alter table public.bills       enable row level security;
alter table public.expenses    enable row level security;
alter table public.attachments enable row level security;
alter table public.limits      enable row level security;
alter table public.suggestions enable row level security;

-- Quem não entrou (anon) não acessa nada.
revoke all on all tables in schema public from anon;

-- Casa: todos leem; só admin muda as configurações globais do orçamento.
revoke insert, update, delete on public.households from authenticated;
grant update (nome, inicio_mes, base_limite, meta_economia) on public.households to authenticated;
drop policy if exists households_select on public.households;
create policy households_select on public.households for select to authenticated
  using (id = (select private.my_household()));
drop policy if exists households_update_admin on public.households;
create policy households_update_admin on public.households for update to authenticated
  using (id = (select private.my_household()) and (select private.is_admin()))
  with check (id = (select private.my_household()));

-- Perfis: a casa se vê; cada um só muda o próprio nome e preferências.
-- (role e household_id só mudam pelo SQL Editor.)
revoke insert, update, delete on public.profiles from authenticated;
grant update (nome, preferencias) on public.profiles to authenticated;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (household_id = (select private.my_household()));
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Dados do dia a dia: os 4 membros da casa leem e escrevem.
do $$
declare t text;
begin
  foreach t in array array['categories', 'incomes', 'bills', 'expenses', 'attachments'] loop
    execute format('drop policy if exists %I on public.%I', t || '_household', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (household_id = (select private.my_household()))
         with check (household_id = (select private.my_household()))',
      t || '_household', t);
  end loop;
end $$;

-- Limites e sugestões: todos leem; só admin faz INSERT, UPDATE e DELETE.
do $$
declare t text;
begin
  foreach t in array array['limits', 'suggestions'] loop
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_admin', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_admin', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_admin', t);
    execute format('create policy %I on public.%I for select to authenticated
      using (household_id = (select private.my_household()))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated
      with check (household_id = (select private.my_household()) and (select private.is_admin()))', t || '_insert_admin', t);
    execute format('create policy %I on public.%I for update to authenticated
      using (household_id = (select private.my_household()) and (select private.is_admin()))
      with check (household_id = (select private.my_household()))', t || '_update_admin', t);
    execute format('create policy %I on public.%I for delete to authenticated
      using (household_id = (select private.my_household()) and (select private.is_admin()))', t || '_delete_admin', t);
  end loop;
end $$;

-- =====================================================================
-- Novo usuário do Auth → perfil 'member' na casa (se houver só uma)
-- =====================================================================
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nome, email, household_id)
  values (
    new.id,
    split_part(new.email, '@', 1),
    new.email,
    (select id from public.households where (select count(*) from public.households) = 1)
  )
  on conflict (id) do nothing;
  return new;
end $$;
revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- =====================================================================
-- Storage: bucket privado "notinhas" (10 MB; JPG, PNG, PDF)
-- Caminho dos arquivos: "<household_id>/<arquivo>". O app mostra por
-- URL assinada temporária (createSignedUrl), nunca por link público.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notinhas', 'notinhas', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists notinhas_select on storage.objects;
create policy notinhas_select on storage.objects for select to authenticated
  using (bucket_id = 'notinhas' and (storage.foldername(name))[1] = (select private.my_household())::text);
drop policy if exists notinhas_insert on storage.objects;
create policy notinhas_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'notinhas' and (storage.foldername(name))[1] = (select private.my_household())::text);
drop policy if exists notinhas_update on storage.objects;
create policy notinhas_update on storage.objects for update to authenticated
  using (bucket_id = 'notinhas' and (storage.foldername(name))[1] = (select private.my_household())::text)
  with check (bucket_id = 'notinhas' and (storage.foldername(name))[1] = (select private.my_household())::text);
drop policy if exists notinhas_delete on storage.objects;
create policy notinhas_delete on storage.objects for delete to authenticated
  using (bucket_id = 'notinhas' and (storage.foldername(name))[1] = (select private.my_household())::text);

-- =====================================================================
-- Dados iniciais: a casa e as categorias padrão (só se ainda não existem)
-- =====================================================================
insert into public.households (nome)
select 'Nossa casa' where not exists (select 1 from public.households);

insert into public.categories (household_id, nome, icone, cor)
select h.id, c.nome, c.icone, c.cor
from public.households h
cross join (values
  ('Moradia', '🏠', '#193347'), ('Mercado', '🛒', '#3A5BB5'), ('Transporte', '🚌', '#334B60'),
  ('Saúde', '💊', '#4F6478'), ('Educação', '📚', '#6C7F91'), ('Lazer', '🎉', '#5C1F2E'),
  ('Contas', '💡', '#91A1B2'), ('Vestuário', '👕', '#B7C7D6'), ('Dívidas', '💳', '#5C1F2E'),
  ('Outros', '📦', '#4F6478')
) as c (nome, icone, cor)
where not exists (select 1 from public.categories x where x.household_id = h.id);

-- =====================================================================
-- Importação de planilhas e extratos (acréscimo; pode rodar de novo)
-- =====================================================================
-- Regras aprendidas: descrição normalizada → categoria.
create table if not exists public.category_rules (
  household_id  uuid not null references public.households (id) on delete cascade,
  padrao        text not null check (length(padrao) between 1 and 80),
  category_id   uuid not null,
  criado_por    uuid default auth.uid() references public.profiles (id) on delete set null,
  criado_em     timestamptz not null default now(),
  primary key (household_id, padrao),  -- única por (household_id, padrao)
  foreign key (household_id, category_id) references public.categories (household_id, id) on delete cascade
);
create index if not exists category_rules_category_idx on public.category_rules (category_id);
create index if not exists category_rules_criado_por_idx on public.category_rules (criado_por);

-- Histórico de importações (só o nome do arquivo e a data; o arquivo nunca sobe).
create table if not exists public.imports (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  arquivo       text not null check (length(arquivo) between 1 and 80),
  criado_por    uuid default auth.uid() references public.profiles (id) on delete set null,
  criado_em     timestamptz not null default now()
);
create index if not exists imports_household_idx on public.imports (household_id);
create index if not exists imports_criado_por_idx on public.imports (criado_por);

-- externo_id impede importar a mesma linha duas vezes (nulo nos lançamentos manuais).
alter table public.expenses add column if not exists origem text not null default 'manual' check (origem in ('manual', 'importado'));
alter table public.expenses add column if not exists externo_id text;
alter table public.expenses add column if not exists importacao_id uuid;
alter table public.incomes  add column if not exists origem text not null default 'manual' check (origem in ('manual', 'importado'));
alter table public.incomes  add column if not exists externo_id text;
alter table public.incomes  add column if not exists importacao_id uuid;
create unique index if not exists expenses_externo_idx on public.expenses (household_id, externo_id);
create unique index if not exists incomes_externo_idx  on public.incomes  (household_id, externo_id);

alter table public.category_rules enable row level security;
alter table public.imports        enable row level security;
revoke all on public.category_rules, public.imports from anon;

-- Mesma regra das outras tabelas da casa: os membros leem e escrevem só a própria casa.
do $$
declare t text;
begin
  foreach t in array array['category_rules', 'imports'] loop
    execute format('drop policy if exists %I on public.%I', t || '_household', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (household_id = (select private.my_household()))
         with check (household_id = (select private.my_household()))',
      t || '_household', t);
  end loop;
end $$;

-- Privilégios de tabela para quem entrou. Projetos novos do Supabase não dão
-- isso por padrão (erro "permission denied for table ..."). As políticas acima
-- continuam filtrando as linhas por casa e por administrador.
grant usage on schema public to authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.categories, public.incomes, public.bills,
  public.expenses, public.attachments, public.limits, public.suggestions,
  public.category_rules, public.imports to authenticated;
