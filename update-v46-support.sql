-- =====================================================================
--  v46: دخول الدعم لحساب العميل مع حفظ التعديلات، وكلمة مرور جديدة من لوحة المدير
--  شغّله مرة واحدة بعد update-v45-users.sql. آمن لإعادة التشغيل، ولا يغيّر ولا يحذف بيانات.
--
--  كلها للمدير فقط (is_admin). التعديل يمر من org_save1 نفسها، فيُحفظ سجلاً بسجل برقم نسخة،
--  ولا يمسح شغل العميل إذا كان فاتحاً حسابه في نفس اللحظة، ويظهر في سجل النشاط عنده باسم "الدعم الفني".
-- =====================================================================

create or replace function public.support_me(p_org uuid) returns public.org_me
language plpgsql stable security definer set search_path = public as $$
declare m public.org_me;
begin
  if not public.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  m.uid := auth.uid(); m.org := p_org; m.role := 'owner'; m.who := 'الدعم الفني';
  return m;
end $$;

create or replace function public.support_pull(p_org uuid, p_since bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m public.org_me := public.support_me(p_org); o public.orgs; rows jsonb;
begin
  select * into o from public.orgs where org = m.org;
  if o.org is null then return jsonb_build_object('new', true); end if;
  select coalesce(jsonb_agg(jsonb_build_object('k', x.k, 'id', x.id, 'v', x.ver) || case when x.deleted then '{"x":1}' else jsonb_build_object('d', x.d) end order by x.n), '[]') into rows
    from public.org_data x where x.org = m.org and x.rev > p_since and x.rev <= o.rev and (p_since > 0 or not x.deleted);
  return jsonb_build_object('rev', o.rev, 'rows', rows, 'sig', 'owner|*', 'team', true);  -- team: يسأل عن الجديد كل 15 ثانية
end $$;

create or replace function public.support_save(p_org uuid, p_ops jsonb, p_since bigint, p_sess text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.org_me := public.support_me(p_org); o public.orgs; op jsonb; out jsonb := '[]'; r jsonb;
begin
  select * into o from public.orgs where org = m.org for update;
  if o.org is null then raise exception 'NOT_MIGRATED'; end if;
  for op in select e from jsonb_array_elements(p_ops) with ordinality x(e, i) order by i loop
    begin
      r := public.org_save1(m, op, p_since, p_sess);
    exception when others then
      r := jsonb_build_object('s', 'error', 'm', sqlerrm);
    end;
    out := out || jsonb_build_array(r || jsonb_build_object('oid', op->'oid'));
  end loop;
  return jsonb_build_object('res', out);
end $$;

-- صفحة "الضبط": محفوظة لكل مستخدم في user_data
create or replace function public.support_pref(p_org uuid, p_key text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.support_me(p_org);
  if p_key is distinct from 'inv2_prefs' then raise exception 'BAD_KEY'; end if;
  insert into public.user_data (user_id, key, value, updated_at) values (p_org, p_key, p_value, now())
    on conflict (user_id, key) do update set value = excluded.value, updated_at = now();
end $$;

-- كلمات المرور مشفّرة ولا يمكن قراءتها؛ المدير يضع كلمة جديدة ويرسلها للعميل
create or replace function public.admin_set_password(p_user uuid, p_pass text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = p_user and is_admin) then raise exception 'cannot change admin'; end if;
  if length(coalesce(p_pass, '')) < 8 or octet_length(p_pass) > 72 then raise exception 'BAD_PASSWORD'; end if;
  update auth.users set encrypted_password = crypt(p_pass, gen_salt('bf', 10)), updated_at = now() where id = p_user;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

revoke execute on function public.support_me(uuid), public.support_pull(uuid, bigint), public.support_save(uuid, jsonb, bigint, text),
  public.support_pref(uuid, text, text), public.admin_set_password(uuid, text) from public, anon, authenticated;
grant execute on function public.support_pull(uuid, bigint), public.support_save(uuid, jsonb, bigint, text),
  public.support_pref(uuid, text, text), public.admin_set_password(uuid, text) to authenticated;
