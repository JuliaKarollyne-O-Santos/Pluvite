-- IDADE MÍNIMA DE 18 ANOS PARA PUBLICAR E COMENTAR.
-- Idempotente: cole inteiro no SQL Editor do Supabase e rode. Pode repetir sem risco.
-- Rode DEPOIS de 20261123120000_ocorrencias_rls.sql (usa a função pluvite_cidadao_id).
--
-- POR QUÊ: o Feed é público e as postagens têm foto, endereço e comentários. Por segurança,
-- só maiores de 18 anos publicam e comentam. Site e app já conferem antes de enviar, mas a
-- chave pública (sb_publishable) permite falar direto com o banco, então a regra mora aqui.
--
-- O QUE MUDA
--   cadastro por e-mail       → a data de nascimento vem nos metadados e é gravada no cidadão;
--                               menor de 18 tem o cadastro recusado
--   cidadao.data_nascimento   → não aceita data de menor de 18 nem data no futuro
--   publicar / comentar       → só com data de nascimento salva e 18 anos ou mais
--                               (quem entrou com Google/Facebook preenche no perfil antes)
--   ler, curtir, alertas      → sem mudança: continuam liberados para todos
--   service_role / SQL Editor → não passam pelas regras de RLS (rotas /api/admin, scripts)

-- ───── 1. FUNÇÃO: QUEM ESTÁ LOGADO TEM 18 ANOS OU MAIS? ─────
-- security definer: lê cidadao mesmo com RLS. Sem data de nascimento → false.
create or replace function public.pluvite_maior_de_idade()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.cidadao c
     where c.auth_id = auth.uid()
       and c.data_nascimento is not null
       and c.data_nascimento <= (current_date - interval '18 years')::date
  );
$$;

revoke all on function public.pluvite_maior_de_idade() from public;
grant execute on function public.pluvite_maior_de_idade() to anon, authenticated;

-- ───── 2. TRAVA NA DATA DE NASCIMENTO ─────
-- Vale para o perfil do site e do app (insert/upsert/update). Linhas antigas com data de
-- menor continuam como estão, mas não publicam (regra 4) e não podem ser trocadas por outra
-- data de menor.
create or replace function public.cidadao_valida_nascimento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.data_nascimento is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.data_nascimento is not distinct from old.data_nascimento then
    return new;
  end if;
  if new.data_nascimento > current_date then
    raise exception 'A data de nascimento não pode ser no futuro.' using errcode = '23514';
  end if;
  if new.data_nascimento > (current_date - interval '18 years')::date then
    raise exception 'O Pluvite é permitido apenas para maiores de 18 anos.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists cidadao_valida_nascimento on public.cidadao;
create trigger cidadao_valida_nascimento
  before insert or update of data_nascimento on public.cidadao
  for each row execute function public.cidadao_valida_nascimento();

-- ───── 3. CADASTRO: GRAVA A DATA E RECUSA MENORES ─────
-- Mesma função de 20260924120000_cidadao_automatico.sql, com a data de nascimento.
-- A conferência de idade fica FORA do bloco que engole erros: um menor de 18 tem o
-- cadastro inteiro recusado (o Supabase devolve erro ao signUp). Login social não manda
-- data de nascimento, então passa e a data é pedida no perfil antes de publicar.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nascimento date;
begin
  -- Contas de prefeitura/Defesa Civil vêm de POST /api/criar-servidor com tipo = 'servidor'
  -- no metadata; elas moram em public.servidor e não viram cidadão.
  if coalesce(new.raw_user_meta_data ->> 'tipo', '') = 'servidor' then
    return new;
  end if;

  begin
    v_nascimento := nullif(new.raw_user_meta_data ->> 'data_nascimento', '')::date;
  exception
    when others then v_nascimento := null; -- formato estranho: trata como não informada
  end;

  if v_nascimento is not null and v_nascimento > (current_date - interval '18 years')::date then
    raise exception 'O Pluvite é permitido apenas para maiores de 18 anos.' using errcode = '23514';
  end if;

  begin
    insert into public.cidadao (auth_id, nome_completo, email, avatar_url, data_nascimento)
    values (
      new.id,
      coalesce(
        nullif(new.raw_user_meta_data ->> 'nome_completo', ''),
        nullif(new.raw_user_meta_data ->> 'full_name', ''),
        nullif(new.raw_user_meta_data ->> 'name', ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'Usuário'
      ),
      coalesce(new.email, ''),
      nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
      v_nascimento
    )
    on conflict do nothing;
  exception
    when others then
      -- Nada além da idade pode derrubar o cadastro: o perfil cria a linha depois (upsert)
      raise warning 'handle_new_user falhou para %: %', new.id, sqlerrm;
  end;

  return new;
end;
$$;

-- ───── 4. PUBLICAR E COMENTAR SÓ COM 18+ ─────
-- Políticas RESTRICTIVE se somam por "E" às que já existem (as PERMISSIVE continuam
-- decidindo quem publica em nome de quem). Assim esta migration não reescreve as regras
-- antigas de ocorrencias nem de comentarios.
drop policy if exists "somente maiores de 18 publicam" on public.ocorrencias;
create policy "somente maiores de 18 publicam" on public.ocorrencias
  as restrictive
  for insert to authenticated
  with check (public.pluvite_maior_de_idade());

drop policy if exists "somente maiores de 18 comentam" on public.comentarios;
create policy "somente maiores de 18 comentam" on public.comentarios
  as restrictive
  for insert to authenticated
  with check (public.pluvite_maior_de_idade());

-- Visitante (anon) nunca publica nem comenta, mesmo que alguma política antiga de
-- comentarios libere tudo
drop policy if exists "visitante nao comenta" on public.comentarios;
create policy "visitante nao comenta" on public.comentarios
  as restrictive
  for insert to anon
  with check (false);

-- ───── CONFERÊNCIA ─────
-- Roda junto e mostra o resultado. O esperado é 'ok' em todas as linhas.
-- Se "RLS ligado em comentarios" der FALTOU, as políticas de comentarios não valem até
-- alguém ligar o RLS dessa tabela COM as políticas permissivas de leitura/escrita.
select 'função pluvite_maior_de_idade' as item,
       case when exists (select 1 from pg_proc where proname = 'pluvite_maior_de_idade')
            then 'ok' else 'FALTOU' end as resultado
union all
select 'trava da data de nascimento',
       case when exists (select 1 from pg_trigger where tgname = 'cidadao_valida_nascimento')
            then 'ok' else 'FALTOU' end
union all
select 'regra 18+ em ocorrencias',
       case when exists (select 1 from pg_policies
                          where tablename = 'ocorrencias' and policyname = 'somente maiores de 18 publicam')
            then 'ok' else 'FALTOU' end
union all
select 'regra 18+ em comentarios',
       case when exists (select 1 from pg_policies
                          where tablename = 'comentarios' and policyname = 'somente maiores de 18 comentam')
            then 'ok' else 'FALTOU' end
union all
select 'RLS ligado em comentarios',
       case when (select relrowsecurity from pg_class where oid = 'public.comentarios'::regclass)
            then 'ok' else 'FALTOU' end;

-- ───── SE PRECISAR DESFAZER (EMERGÊNCIA) ─────
-- Tire os "--" e rode. Depois rode de novo 20260924120000_cidadao_automatico.sql para
-- voltar o handle_new_user antigo.
--
-- drop policy if exists "somente maiores de 18 publicam" on public.ocorrencias;
-- drop policy if exists "somente maiores de 18 comentam" on public.comentarios;
-- drop policy if exists "visitante nao comenta" on public.comentarios;
-- drop trigger if exists cidadao_valida_nascimento on public.cidadao;
