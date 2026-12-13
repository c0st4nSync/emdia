-- ===================================================================
-- Etapa 6: meta de economia e exclusão da própria conta.
-- Rode no SQL Editor do Supabase. Só acrescenta; pode rodar de novo.
-- ===================================================================

-- Meta de economia da casa (nome e valor-alvo, em centavos).
alter table public.households add column if not exists meta_nome text;
alter table public.households add column if not exists meta_valor_centavos bigint not null default 0
  check (meta_valor_centavos >= 0);

-- Exclui o acesso de quem chama. Os dados da casa ficam para os outros membros.
-- Apagar o usuário do Auth derruba o perfil em cascata (profiles → auth.users).
create or replace function public.excluir_minha_conta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'sem sessão';
  end if;
  delete from auth.users where id = auth.uid();
end
$$;

revoke all on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;
