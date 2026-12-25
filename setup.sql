-- =====================================================================
--  إعداد قاعدة البيانات لنظام الفواتير السحابي (Supabase)
--  شغّل هذا الملف كاملاً مرة واحدة من: Supabase → SQL Editor → New query → Run
--  آمن لإعادة التشغيل.
-- =====================================================================

-- 1) جدول الحسابات (يُنشأ صف تلقائياً لكل مستخدم يسجّل)
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  company     text,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '15 days'),  -- الفترة التجريبية
  is_admin    boolean not null default false,
  disabled    boolean not null default false,
  admin_notes text,
  last_seen   timestamptz
);

-- أعمدة منع التكرار (آمنة لإعادة التشغيل)
alter table public.profiles add column if not exists phone_norm   text;
alter table public.profiles add column if not exists device_id    text;
alter table public.profiles add column if not exists device_fp    text;
alter table public.profiles add column if not exists lock_reason  text;
-- الدولة (تحدد العملة ونسبة الضريبة وشكل الفاتورة). الصيغة مشروحة عند clean_country
alter table public.profiles add column if not exists country      text not null default 'SA';
-- رقم الجوال لا يتكرر بين الحسابات
create unique index if not exists profiles_phone_norm_uq on public.profiles (phone_norm) where phone_norm is not null;

-- آخر 9 أرقام من الجوال (يوحّد 00249 / +249 / 0 / 966 ...)
create or replace function public.norm_phone(t text) returns text
language sql immutable as $$
  select case when length(regexp_replace(coalesce(t,''), '\D', '', 'g')) >= 9
              then right(regexp_replace(t, '\D', '', 'g'), 9) end;
$$;

-- 2) بيانات كل حساب (الشركات، العملاء، الفواتير، المخزون...) مفصولة حسب المستخدم
create table if not exists public.user_data (
  user_id    uuid not null references auth.users(id) on delete cascade,
  key        text not null,
  value      text,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- 3) دوال مساعدة
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_active(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin or (not disabled and expires_at > now())
                   from public.profiles where id = uid), false);
$$;

-- العروض والترحيب والاشتراك (v42)
alter table public.profiles add column if not exists offer_ends_at     timestamptz;             -- نهاية عرض هذا العميل
alter table public.profiles add column if not exists offer_extensions  int not null default 0;  -- كم مرة مُدّد له العرض
alter table public.profiles add column if not exists offer_extended_at timestamptz;             -- آخر تمديد
alter table public.profiles add column if not exists welcomed_at       timestamptz;             -- متى أُرسل له الترحيب
alter table public.profiles add column if not exists subscribed_at     timestamptz;             -- آخر اشتراك مدفوع (فارغ = لم يشترك)
alter table public.profiles add column if not exists plan              text;
alter table public.profiles add column if not exists plan_price        numeric;
alter table public.profiles add column if not exists last_msg_kind     text;
alter table public.profiles add column if not exists last_msg_at       timestamptz;
alter table public.profiles add column if not exists max_companies     int check (max_companies >= 0);  -- حد خاص بهذا العميل (فارغ = الحد العام، 0 = بدون حد)

-- الأسعار وإعدادات العرض: صف واحد يعدّله المدير من لوحة المدير
create table if not exists public.app_settings (
  id   int primary key default 1 check (id = 1),
  data jsonb not null
);
-- p6/p12 سعر العرض، r6/r12 السعر الأساسي بعد انتهاء العرض
insert into public.app_settings (id, data) values
  (1, '{"on":true,"days":30,"extend_days":15,"extensions":1,"p6":300,"r6":700,"p12":400,"r12":1000,"max_companies":3}')
on conflict (id) do nothing;
update public.app_settings set data = data || '{"max_companies":3}' where not data ? 'max_companies';
alter table public.app_settings enable row level security;
drop policy if exists "settings read"  on public.app_settings;
drop policy if exists "settings admin" on public.app_settings;
create policy "settings read"  on public.app_settings for select to authenticated using (true);
create policy "settings admin" on public.app_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, update on public.app_settings to authenticated;

-- حالة الحساب الحالي (الوقت من الخادم، لا يمكن التلاعب به من جهاز المستخدم)
create or replace function public.my_status() returns json
language plpgsql security definer set search_path = public as $$
declare p public.profiles; s jsonb;
begin
  update public.profiles set last_seen = now() where id = auth.uid() returning * into p;
  if p.id is null then return json_build_object('ok', false); end if;
  select data into s from public.app_settings where id = 1;
  -- انتهى عرض عميل لم يشترك: يُمدَّد له فعلياً ويُسجَّل التمديد، بعدد المرات المحدد في الإعدادات فقط. بعدها يسري السعر الأساسي
  if not p.is_admin and p.subscribed_at is null and coalesce((s->>'on')::boolean, false)
     and p.offer_ends_at <= now() and p.offer_extensions < coalesce((s->>'extensions')::int, 0) then
    update public.profiles
       set offer_ends_at = now() + make_interval(days => coalesce((s->>'extend_days')::int, 15)),
           offer_extensions = offer_extensions + 1, offer_extended_at = now()
     where id = p.id returning * into p;
  end if;
  return json_build_object(
    'ok', true, 'email', p.email, 'full_name', p.full_name,
    'expires_at', p.expires_at, 'is_admin', p.is_admin, 'disabled', p.disabled,
    'active', public.is_active(p.id), 'lock_reason', p.lock_reason, 'country', p.country, 'now', now(),
    'offer_ends_at', p.offer_ends_at, 'offer_extensions', p.offer_extensions, 'offer_extended_at', p.offer_extended_at,
    'subscribed_at', p.subscribed_at, 'settings', s,
    'max_companies', coalesce(p.max_companies, (s->>'max_companies')::int, 0));
end $$;

-- الدولة: رمز دولة جاهزة، أو JO|JOD|16 (دولة|عملة|ضريبة)، أو X|USD|0|الاسم|المفتاح للإدخال اليدوي
create or replace function public.clean_country(t text) returns text
language sql immutable as $$
  select case
    when t in ('SA','AE','BH','OM','QA','KW','EG','SD') then t
    when t ~ '^[A-Z]{2}[|][A-Z]{3}[|][0-9]{1,2}([.][0-9]{1,2})?$' then t
    when t ~ '^X[|][A-Z]{3}[|][0-9]{1,2}([.][0-9]{1,2})?[|][^|<>&"''`\\]{2,40}[|][0-9]{1,4}$' then t
    else 'SA' end;
$$;

-- 4) إنشاء ملف الحساب تلقائياً عند التسجيل
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ph  text := public.norm_phone(new.raw_user_meta_data->>'phone');
  dev text := nullif(new.raw_user_meta_data->>'device_id', '');
  fp  text := nullif(new.raw_user_meta_data->>'device_fp', '');
  reused boolean;
begin
  if ph is null then raise exception 'PHONE_REQUIRED'; end if;
  if exists (select 1 from public.profiles where phone_norm = ph) then raise exception 'PHONE_TAKEN'; end if;
  -- نفس الجهاز سجّل حساباً من قبل: يُنشأ الحساب بدون فترة تجريبية
  reused := dev is not null and exists (select 1 from public.profiles where device_id = dev and not is_admin);
  insert into public.profiles (id, email, full_name, phone, company, phone_norm, device_id, device_fp, expires_at, lock_reason, country, offer_ends_at)
  values (new.id, new.email,
          new.raw_user_meta_data->>'full_name',
          new.raw_user_meta_data->>'phone',
          new.raw_user_meta_data->>'company',
          ph, dev, fp,
          case when reused then now() else now() + interval '15 days' end,
          case when reused then 'device' end,
          public.clean_country(new.raw_user_meta_data->>'country'),
          now() + make_interval(days => coalesce((select (data->>'days')::int from public.app_settings where id = 1), 30)))
  on conflict (id) do nothing;
  return new;
end $$;

-- فحص قبل التسجيل لإظهار رسالة واضحة للمستخدم
create or replace function public.check_signup(p_phone text, p_device text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'phone_ok',    public.norm_phone(p_phone) is not null,
    'phone_taken', exists (select 1 from public.profiles where phone_norm = public.norm_phone(p_phone)),
    'device_used', coalesce(nullif(p_device,''), '-') in (select device_id from public.profiles where device_id is not null and not is_admin));
$$;
grant execute on function public.check_signup(text, text) to anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5) صلاحيات الوصول (Row Level Security)
alter table public.profiles  enable row level security;
alter table public.user_data enable row level security;

drop policy if exists "profiles read"   on public.profiles;
drop policy if exists "profiles admin"  on public.profiles;
create policy "profiles read"  on public.profiles for select using (id = auth.uid() or public.is_admin());
-- المستخدم العادي لا يستطيع تعديل تاريخ انتهائه؛ فقط المدير
create policy "profiles admin" on public.profiles for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "data read"   on public.user_data;
drop policy if exists "data insert" on public.user_data;
drop policy if exists "data update" on public.user_data;
drop policy if exists "data delete" on public.user_data;
create policy "data read"   on public.user_data for select using (user_id = auth.uid() or public.is_admin());
-- الكتابة مسموحة فقط إذا كان الحساب فعّالاً (لم تنتهِ مدته)
create policy "data insert" on public.user_data for insert with check (user_id = auth.uid() and public.is_active(auth.uid()));
create policy "data update" on public.user_data for update using (user_id = auth.uid() and public.is_active(auth.uid()))
                                                          with check (user_id = auth.uid() and public.is_active(auth.uid()));
create policy "data delete" on public.user_data for delete using (user_id = auth.uid() and public.is_active(auth.uid()));

-- 6) ملخص كل الحسابات للمدير (عدد المستندات والفواتير وإجمالي المبيعات)
drop function if exists public.admin_accounts();
create or replace function public.admin_accounts() returns table (
  id uuid, email text, full_name text, phone text, company text,
  created_at timestamptz, expires_at timestamptz, last_seen timestamptz,
  is_admin boolean, disabled boolean, admin_notes text,
  docs_count int, invoices_count int, invoices_total numeric, companies_count int, customers_count int,
  data_updated timestamptz, lock_reason text, same_device int, country text,
  offer_ends_at timestamptz, offer_extensions int, offer_extended_at timestamptz, welcomed_at timestamptz,
  subscribed_at timestamptz, plan text, plan_price numeric, last_msg_kind text, last_msg_at timestamptz, max_companies int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return query
  select p.id, p.email, p.full_name, p.phone, p.company, p.created_at, p.expires_at, p.last_seen,
         p.is_admin, p.disabled, p.admin_notes,
         coalesce(d.n, 0), coalesce(d.ni, 0), coalesce(d.tot, 0),
         coalesce((select public.safe_len(u.value) from public.user_data u where u.user_id = p.id and u.key = 'inv2_co'), 0),
         coalesce((select public.safe_len(u.value) from public.user_data u where u.user_id = p.id and u.key = 'inv2_cu'), 0),
         (select max(u.updated_at) from public.user_data u where u.user_id = p.id),
         p.lock_reason,
         (select count(*)::int from public.profiles o where o.id <> p.id and not o.is_admin and not p.is_admin
            and ((p.device_id is not null and o.device_id = p.device_id) or (p.device_fp is not null and o.device_fp = p.device_fp))),
         p.country,
         p.offer_ends_at, p.offer_extensions, p.offer_extended_at, p.welcomed_at,
         p.subscribed_at, p.plan, p.plan_price, p.last_msg_kind, p.last_msg_at, p.max_companies
  from public.profiles p
  left join lateral (
    select count(*)::int as n,
           count(*) filter (where e->>'type' = 'invoice')::int as ni,
           sum(case when e->>'type' = 'invoice'
                    then nullif(regexp_replace(coalesce(e->>'grand',''), '[^0-9.\-]', '', 'g'), '')::numeric end) as tot
    from public.user_data u, jsonb_array_elements(public.safe_json(u.value)) e
    where u.user_id = p.id and u.key = 'inv2_doc'
  ) d on true
  order by p.created_at desc;
end $$;

create or replace function public.safe_json(t text) returns jsonb
language plpgsql immutable as $$
begin
  return case when jsonb_typeof(t::jsonb) = 'array' then t::jsonb else '[]'::jsonb end;
exception when others then return '[]'::jsonb;
end $$;

create or replace function public.safe_len(t text) returns int
language sql immutable as $$ select jsonb_array_length(public.safe_json(t)); $$;

grant execute on function public.my_status()      to authenticated;
grant execute on function public.admin_accounts() to authenticated;

-- =====================================================================
-- 7) اجعل حسابك أنت مديراً (بعد أن تسجّل في البرنامج مرة واحدة):
--    غيّر الإيميل ثم شغّل هذا السطر وحده:
--
--   update public.profiles set is_admin = true where email = 'YOUR_EMAIL@example.com';
-- =====================================================================

-- 8) حذف حساب نهائياً مع كل بياناته (للمدير فقط، ولا يحذف مديراً)
create or replace function public.admin_delete_user(uid uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  if exists (select 1 from public.profiles where id = uid and is_admin) then raise exception 'cannot delete admin'; end if;
  delete from auth.users where id = uid;
end $$;
revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;


-- =====================================================================
--  v45: أكثر من مستخدم في الحساب الواحد بصلاحيات، وحفظ كل سجل لوحده
--  شغّله مرة واحدة بعد setup.sql (أو update-v42-offers.sql). آمن لإعادة التشغيل، ولا يحذف بيانات.
--
--  org = حساب المالك (نفس رقم المستخدم). بيانات user_data القديمة تبقى كما هي نسخةً احتياطية.
--  الجداول الجديدة لا يصل إليها المتصفح مباشرة؛ كل قراءة وكتابة تمر عبر الدوال هنا وفيها فحص الصلاحية.
-- =====================================================================

create table if not exists public.orgs (
  org        uuid primary key references auth.users(id) on delete cascade,
  rev        bigint not null default 0,   -- يزيد مع كل حفظ، ومنه يعرف كل جهاز ما الجديد
  n          bigint not null default 0,   -- ترتيب إنشاء السجلات
  created_at timestamptz not null default now()
);
create table if not exists public.org_members (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  org        uuid not null references auth.users(id) on delete cascade,
  role       text not null check (role in ('manager','accountant','sales')),
  cos        text[],                      -- شركات محددة (فارغ = كل الشركات)
  disabled   boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists org_members_org on public.org_members (org);
create table if not exists public.org_invites (
  id         uuid primary key default gen_random_uuid(),
  org        uuid not null references auth.users(id) on delete cascade,
  email      text not null,
  name       text not null,
  role       text not null check (role in ('manager','accountant','sales')),
  cos        text[],
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  unique (org, email)
);
create table if not exists public.org_data (
  org        uuid not null references auth.users(id) on delete cascade,
  k          text not null,
  id         text not null,
  co         text not null default '',
  d          jsonb not null,
  ver        int not null default 1,
  rev        bigint not null,
  n          bigint not null,
  deleted    boolean not null default false,
  sess       text,
  created_by uuid,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (org, k, id)
);
create index if not exists org_data_rev on public.org_data (org, rev);
create table if not exists public.org_log (
  org   uuid not null references auth.users(id) on delete cascade,
  oid   text not null,                    -- رقم العملية: إعادة إرسالها لا تطبقها مرتين
  at    timestamptz not null default now(),
  uid   uuid,
  who   text,
  act   text,
  k     text,
  id    text,
  co    text,
  label text,
  ver   int,
  primary key (org, oid)
);
create index if not exists org_log_at on public.org_log (org, at desc);

alter table public.orgs        enable row level security;
alter table public.org_members enable row level security;
alter table public.org_invites enable row level security;
alter table public.org_data    enable row level security;
alter table public.org_log     enable row level security;
revoke all on public.orgs, public.org_members, public.org_invites, public.org_data, public.org_log from anon, authenticated;

alter table public.profiles add column if not exists max_users int check (max_users >= 0);  -- فارغ = الحد العام، 0 = بدون حد
update public.app_settings set data = data || '{"max_users":3}' where not data ? 'max_users';

-- ---------- دوال داخلية ----------
create or replace function public.is_active(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select p.is_admin or (not p.disabled and p.expires_at > now())
      from public.profiles p
      left join public.org_members m on m.user_id = uid
     where p.id = coalesce(m.org, uid) and not coalesce(m.disabled, false)), false);
$$;

create or replace function public.shared_key(k text) returns boolean
language sql immutable set search_path = public as $$
  select k in ('inv2_co','inv2_cu','inv2_doc','inv2_stock','inv2_exp','inv2_support',
               'inv2_seq','inv2_custom','inv2_qterms','inv2_seeded','inv2_custsync')
      or k ~ '^inv2_gl[a-z]{2,8}$';  -- كل قوائم المحاسبة
$$;
-- صفحة قديمة ما زالت مفتوحة لا تكتب على المكان القديم بعد نقل الحساب
create or replace function public.legacy_closed(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.orgs where org = uid) or exists (select 1 from public.org_members where user_id = uid);
$$;
drop policy if exists "data insert" on public.user_data;
drop policy if exists "data update" on public.user_data;
drop policy if exists "data delete" on public.user_data;
create policy "data insert" on public.user_data for insert with check (user_id = auth.uid() and public.is_active(auth.uid()) and not (public.shared_key(key) and public.legacy_closed(auth.uid())));
create policy "data update" on public.user_data for update using (user_id = auth.uid() and public.is_active(auth.uid()) and not (public.shared_key(key) and public.legacy_closed(auth.uid())))
                                                          with check (user_id = auth.uid() and public.is_active(auth.uid()) and not (public.shared_key(key) and public.legacy_closed(auth.uid())));
create policy "data delete" on public.user_data for delete using (user_id = auth.uid() and public.is_active(auth.uid()) and not (public.shared_key(key) and public.legacy_closed(auth.uid())));

-- المستخدم الحالي: حسابه، دوره، وأسماء شركاته المسموحة (names فارغ = الكل)
drop type if exists public.org_me cascade;
create type public.org_me as (uid uuid, org uuid, role text, cos text[], names text[], who text);
create or replace function public.org_whoami() returns public.org_me
language plpgsql stable security definer set search_path = public as $$
declare m public.org_me; x public.org_members;
begin
  m.uid := auth.uid();
  if m.uid is null or not public.is_active(m.uid) then raise exception 'INACTIVE' using errcode = '42501'; end if;
  select * into x from public.org_members where user_id = m.uid;
  m.org := coalesce(x.org, m.uid); m.role := coalesce(x.role, 'owner'); m.cos := x.cos;
  select coalesce(nullif(full_name, ''), email) into m.who from public.profiles where id = m.uid;
  if m.cos is not null then
    select coalesce(array_agg(distinct s.nm), '{}') into m.names from (
      select d->>'nameAr' as nm from public.org_data where org = m.org and k = 'inv2_co' and id = any(m.cos)
      union all
      select jsonb_array_elements_text(case when jsonb_typeof(g.d->'names') = 'array' then g.d->'names' else '[]' end)
        from public.org_data g join public.org_data c on c.org = g.org and c.k = 'inv2_co' and c.id = any(m.cos) and c.d->>'nameAr' = g.co
       where g.org = m.org and g.k = 'inv2_glset' and not g.deleted
    ) s where s.nm is not null;
  end if;
  return m;
end $$;

create or replace function public.org_co(p_k text, p_id text, d jsonb) returns text
language sql immutable set search_path = public as $$
  select coalesce(case p_k
    when 'inv2_doc'     then d->>'coName'
    when 'inv2_support' then d->'base'->>'coName'
    when 'inv2_co'      then d->>'nameAr'
    when 'inv2_custom'  then p_id
    when 'inv2_seq'     then substr(p_id, strpos(p_id, '|') + 1)
    when 'inv2_cu'      then ''
    else case when jsonb_typeof(d) = 'object' then d->>'co' end end, '');
$$;

create or replace function public.org_sees(m public.org_me, p_k text, p_id text, p_co text) returns boolean
language sql immutable set search_path = public as $$
  select (m.role <> 'sales' or p_k in ('inv2_co','inv2_cu','inv2_doc','inv2_stock','inv2_seq','inv2_custom','inv2_qterms','inv2_glset','inv2_seeded','inv2_custsync'))
     and (m.names is null
          or p_k in ('inv2_cu','inv2_qterms','inv2_seeded','inv2_custsync')
          or (p_k = 'inv2_co' and p_id = any(m.cos))
          or (p_k <> 'inv2_co' and p_co = any(m.names)));
$$;

-- ما يراه المبيعات من السجل: بدون تكلفة، ومن إعدادات المحاسبة قفل الفترة فقط
create or replace function public.org_view(m public.org_me, p_k text, d jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select case when m.role <> 'sales' then d
    when p_k = 'inv2_stock' then d - 'cost'
    when p_k = 'inv2_glset' then jsonb_strip_nulls(jsonb_build_object('id', d->'id', 'co', d->'co', 'lock', d->'lock', 'names', d->'names'))
    when p_k = 'inv2_doc' and jsonb_typeof(d->'items') = 'array' then
      jsonb_set(d, '{items}', coalesce((select jsonb_agg(case when jsonb_typeof(e) = 'object' then e - 'cost' else e end order by o) from jsonb_array_elements(d->'items') with ordinality x(e, o)), '[]'))
    else d end;
$$;

-- نص يكتبه موظف يظهر في شاشة المالك: نمنع أن يحمل كود HTML
create or replace function public.org_clean(d jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
begin
  return case jsonb_typeof(d)
    when 'string' then to_jsonb(regexp_replace(replace(d #>> '{}', '<', '‹'), '\m(on[a-z]{3,}\s*)=', '\1＝', 'gi'))
    when 'array'  then coalesce((select jsonb_agg(public.org_clean(e) order by o) from jsonb_array_elements(d) with ordinality x(e, o)), '[]')
    when 'object' then coalesce((select jsonb_object_agg(regexp_replace(key, '[<>"''=]', '', 'g'), public.org_clean(value)) from jsonb_each(d)), '{}')
    else d end;
end $$;

-- تكلفة البضاعة في فاتورة كتبها موظف المبيعات (هو لا يراها): من الفاتورة قبل التعديل، أو من المخزون
create or replace function public.org_cost(p_org uuid, d jsonb, old jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare it jsonb; res jsonb := '[]'; c jsonb;
begin
  if jsonb_typeof(d->'items') is distinct from 'array' then return d; end if;
  for it in select e from jsonb_array_elements(d->'items') with ordinality x(e, o) order by o loop
    if jsonb_typeof(it) = 'object' then
      it := it - 'cost'; c := null;
      if jsonb_typeof(old->'items') = 'array' then
        select e->'cost' into c from jsonb_array_elements(old->'items') e where e->>'desc' = it->>'desc' and e ? 'cost' limit 1;
      end if;
      if c is null and d->>'type' in ('invoice','credit') and not coalesce((d->>'draft')::boolean, false) then
        select s.d->'cost' into c from public.org_data s
         where s.org = p_org and s.k = 'inv2_stock' and not s.deleted and s.co = org_cost.d->>'coName'
           and btrim(s.d->>'name') = btrim(it->>'desc') and coalesce(nullif(s.d->>'cost', ''), '0')::numeric <> 0 limit 1;
      end if;
      if c is not null then it := it || jsonb_build_object('cost', c); end if;
    end if;
    res := res || jsonb_build_array(it);
  end loop;
  return jsonb_set(d, '{items}', res);
end $$;

-- هل يسمح الدور بهذه العملية؟ act: i إضافة، u تعديل، d حذف. od/nd السجل قبل وبعد
create or replace function public.org_can(m public.org_me, act text, p_k text, p_id text, od jsonb, nd jsonb, maker uuid) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  if m.role = 'owner' then return true; end if;
  if od is not null and not public.org_sees(m, p_k, p_id, public.org_co(p_k, p_id, od)) then return false; end if;
  if nd is not null and p_k <> 'inv2_co' and not public.org_sees(m, p_k, p_id, public.org_co(p_k, p_id, nd)) then return false; end if;
  if p_k = 'inv2_co' then return m.role = 'manager' and act <> 'd' and (act = 'u' or m.cos is null); end if;
  if m.role = 'manager' then return true; end if;
  if m.role = 'accountant' then
    return p_k not in ('inv2_custom','inv2_seeded','inv2_custsync') and not (act = 'd' and p_k in ('inv2_doc','inv2_cu','inv2_support'));
  end if;
  -- المبيعات
  if act = 'd' then return false; end if;
  if p_k = 'inv2_cu' or p_k = 'inv2_seq' then return true; end if;
  if p_k = 'inv2_stock' then return act = 'u'; end if;  -- الكمية فقط، انظر org_save
  if p_k = 'inv2_doc' then
    return nd->>'type' in ('invoice','quotation','receipt','delivery','contract','fault')
       and (act = 'i' or maker = m.uid or (od - 'qstatus') = (nd - 'qstatus'));
  end if;
  return false;
end $$;

-- ---------- الحفظ: كل سجل لوحده ----------
-- ops: [{oid,k,id,d,v,dq,f}]  d فارغ = حذف. v النسخة التي عدّل عليها المستخدم (رقم، أو oid عملية سابقة لم يصل ردها)
-- dq فرق الكمية في المخزون، f الحقول المتغيرة (المخزون وإعدادات المحاسبة تُدمج ولا تتعارض)
create or replace function public.org_save(p_ops jsonb, p_since bigint, p_sess text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.org_me := public.org_whoami(); o public.orgs; op jsonb; out jsonb := '[]'; r jsonb;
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
  if random() < 0.01 then delete from public.org_log where org = m.org and at < now() - interval '180 days'; end if;
  return jsonb_build_object('res', out);
end $$;

create or replace function public.org_save1(m public.org_me, op jsonb, p_since bigint, p_sess text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  p_k text := op->>'k'; p_id text := op->>'id'; o_id text := op->>'oid';
  cur public.org_data; nd jsonb := nullif(op->'d', 'null'::jsonb); sent jsonb; act text; v int; live boolean; c text;
  fld text; pre text; dig text; mx numeric; num text; rv bigint; nn bigint; lab text; no boolean := false;
begin
  if not public.shared_key(p_k) or p_id is null or length(p_id) > 300 or coalesce(length(o_id), 0) not between 8 and 80 then return '{"s":"denied"}'; end if;
  select l.ver into v from public.org_log l where l.org = m.org and l.oid = o_id;
  select * into cur from public.org_data where org = m.org and k = p_k and id = p_id;
  live := cur.org is not null and not cur.deleted;
  if v is not null then  -- وصلت من قبل
    return jsonb_build_object('s', 'ok', 'ver', v) || case when live and cur.ver = v and nd is not null then jsonb_build_object('d', public.org_view(m, p_k, cur.d)) else '{}' end;
  end if;
  if jsonb_typeof(op->'v') = 'number' then v := (op->>'v')::int;
  elsif op->>'v' is not null then select l.ver into v from public.org_log l where l.org = m.org and l.oid = op->>'v'; end if;
  v := coalesce(v, 0);

  sent := nd;
  if nd is not null then
    if jsonb_typeof(nd) = 'object' and nd ? 'id' and nd->>'id' <> p_id then return '{"s":"denied"}'; end if;
    if p_k not in ('inv2_seq','inv2_custom') and p_id !~ '^[A-Za-z0-9_.-]+$' then return '{"s":"denied"}'; end if;
    if m.role <> 'owner' then nd := public.org_clean(nd); end if;
  end if;
  act := case when nd is null then 'd' when live then 'u' else 'i' end;
  if act = 'd' and not live then return jsonb_build_object('s', 'ok', 'ver', coalesce(cur.ver, 0)); end if;

  -- الشركة غيّر زميل اسمها قبل أن يصل الاسم الجديد لهذا الجهاز: السجل الجديد يتبع الاسم الجديد
  if act = 'i' and p_k <> 'inv2_glset' and jsonb_typeof(nd) = 'object' and nd->>'co' <> ''
     and not exists (select 1 from public.org_data x where x.org = m.org and x.k = 'inv2_co' and not x.deleted and x.d->>'nameAr' = nd->>'co') then
    select x.co into c from public.org_data x where x.org = m.org and x.k = 'inv2_glset' and not x.deleted and x.d->'names' ? (nd->>'co')
       and exists (select 1 from public.org_data y where y.org = m.org and y.k = 'inv2_co' and not y.deleted and y.d->>'nameAr' = x.co) limit 1;
    if c is not null then nd := nd || jsonb_build_object('co', c); end if;
  end if;

  -- الدمج بدون تعارض
  if act = 'u' and p_k = 'inv2_stock' and op ? 'dq' then
    nd := cur.d || case when m.role = 'sales' then '{}' else coalesce(public.org_clean(op->'f'), '{}') - 'qty' - 'id' end;
    nd := nd || jsonb_build_object('qty', round(coalesce(nullif(cur.d->>'qty', ''), '0')::numeric + (op->>'dq')::numeric, 6));
    v := cur.ver;
  elsif act = 'u' and p_k = 'inv2_stock' and m.role = 'sales' then no := true;  -- الكمية بالفرق فقط
  elsif act = 'u' and p_k = 'inv2_glset' and op ? 'f' then
    nd := cur.d || ((case when m.role = 'owner' then op->'f' else public.org_clean(op->'f') end) - 'seq' - 'id') || jsonb_build_object('seq', coalesce((
      select jsonb_object_agg(key, val) from (select key, max(value::text::numeric) as val from (
        select * from jsonb_each(coalesce(cur.d->'seq', '{}')) union all select * from jsonb_each(coalesce(nd->'seq', '{}'))) s group by key) t), '{}'));
    v := cur.ver;
  elsif p_k = 'inv2_seq' then
    if jsonb_typeof(nd) is distinct from 'number' then return '{"s":"denied"}'; end if;
    if live then nd := to_jsonb(greatest((cur.d #>> '{}')::numeric, (nd #>> '{}')::numeric)); v := cur.ver; end if;
  elsif p_id = '_' then v := coalesce(cur.ver, 0);
  end if;

  if m.role = 'sales' and p_k = 'inv2_doc' then nd := public.org_cost(m.org, nd, case when live then cur.d end); end if;
  if no or not public.org_can(m, act, p_k, p_id, case when live then cur.d end, nd, cur.created_by) then
    return jsonb_build_object('s', 'denied') || case when live and public.org_sees(m, p_k, p_id, cur.co) then jsonb_build_object('ver', cur.ver, 'd', public.org_view(m, p_k, cur.d)) else '{}' end;
  end if;

  if live and v <> cur.ver then
    if cur.d = nd then return jsonb_build_object('s', 'ok', 'ver', cur.ver); end if;
    return jsonb_build_object('s', 'conflict', 'ver', cur.ver, 'd', public.org_view(m, p_k, cur.d),
      'by', (select coalesce(nullif(full_name, ''), email) from public.profiles where id = cur.updated_by), 'at', cur.updated_at);
  elsif not live and v > 0 and nd is not null then
    return jsonb_build_object('s', 'conflict', 'ver', coalesce(cur.ver, 0), 'gone', true,
      'by', (select coalesce(nullif(full_name, ''), email) from public.profiles where id = cur.updated_by), 'at', cur.updated_at);
  end if;

  c := case when nd is null then cur.co else public.org_co(p_k, p_id, nd) end;
  fld := case when p_k = 'inv2_doc' then 'num' when p_k in ('inv2_glje','inv2_glbill','inv2_glpay') then 'no' end;

  -- رقم أخذه زميل قبل أن يصل لهذا الجهاز: نعطي المستند الجديد الرقم التالي
  if act = 'i' and fld is not null and not (p_k = 'inv2_doc' and coalesce((nd->>'draft')::boolean, false)) and nd->>fld ~ '[0-9]{1,15}$'
     and exists (select 1 from public.org_data x where x.org = m.org and x.k = p_k and not x.deleted and x.co = c and x.d->>fld = nd->>fld
                    and x.d->>'type' is not distinct from nd->>'type' and x.rev > p_since and x.sess is distinct from p_sess) then
    dig := substring(nd->>fld from '[0-9]{1,15}$'); pre := left(nd->>fld, length(nd->>fld) - length(dig));
    select max(substr(x.d->>fld, length(pre) + 1)::numeric) into mx from public.org_data x
     where x.org = m.org and x.k = p_k and not x.deleted and x.co = c and left(x.d->>fld, length(pre)) = pre and substr(x.d->>fld, length(pre) + 1) ~ '^[0-9]{1,15}$';
    num := (greatest(mx, dig::numeric) + 1)::text; num := pre || lpad(num, greatest(length(num), length(dig)), '0');
    nd := nd || jsonb_build_object(fld, num);
    if p_k <> 'inv2_doc' then  -- عدّاد القيود محفوظ في إعدادات الشركة
      update public.orgs set rev = rev + 1 where org = m.org returning rev into rv;
      update public.org_data x set d = jsonb_set(x.d, '{seq}', coalesce(x.d->'seq', '{}') || jsonb_build_object(rtrim(pre, '-'), greatest(coalesce((x.d->'seq'->>rtrim(pre, '-'))::numeric, 0), mx + 1))),
             ver = x.ver + 1, rev = rv, updated_at = now()
       where x.org = m.org and x.k = 'inv2_glset' and x.co = c and not x.deleted;
    end if;
  end if;

  update public.orgs set rev = rev + 1, n = n + 1 where org = m.org returning rev, n into rv, nn;
  if cur.org is null then
    insert into public.org_data (org, k, id, co, d, ver, rev, n, sess, created_by, updated_by) values (m.org, p_k, p_id, c, nd, 1, rv, nn, p_sess, m.uid, m.uid);
    v := 1;
  else
    v := cur.ver + 1;
    update public.org_data x set co = c, d = coalesce(nd, x.d), deleted = (nd is null), ver = v, rev = rv, sess = p_sess, updated_by = m.uid, updated_at = now(),
           n = case when act = 'i' then nn else x.n end, created_by = case when act = 'i' then m.uid else x.created_by end
     where x.org = m.org and x.k = p_k and x.id = p_id;
  end if;
  lab := left(coalesce(nd, cur.d)->>coalesce(fld, case p_k when 'inv2_co' then 'nameAr' when 'inv2_exp' then 'cat' else 'name' end), 80);
  insert into public.org_log (org, oid, uid, who, act, k, id, co, label, ver) values (m.org, o_id, m.uid, m.who, act, p_k, p_id, c, lab, v);
  return jsonb_build_object('s', 'ok', 'ver', v)
      || case when nd is not null and public.org_view(m, p_k, nd) is distinct from sent then jsonb_build_object('d', public.org_view(m, p_k, nd)) else '{}' end
      || case when num is not null then jsonb_build_object('num', num) else '{}' end;
end $$;

-- الجديد منذ آخر مرة (0 = كل شيء)
create or replace function public.org_pull(p_since bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m public.org_me := public.org_whoami(); o public.orgs; rows jsonb;
begin
  select * into o from public.orgs where org = m.org;
  if o.org is null then return jsonb_build_object('new', true); end if;
  select coalesce(jsonb_agg(jsonb_build_object('k', x.k, 'id', x.id, 'v', x.ver) || case when x.deleted then '{"x":1}' else jsonb_build_object('d', public.org_view(m, x.k, x.d)) end || case when m.role = 'sales' and x.k = 'inv2_doc' and x.created_by = m.uid then '{"me":1}'::jsonb else '{}' end order by x.n), '[]') into rows
    from public.org_data x
   where x.org = m.org and x.rev > p_since and x.rev <= o.rev and (p_since > 0 or not x.deleted) and public.org_sees(m, x.k, x.id, x.co);
  return jsonb_build_object('rev', o.rev, 'rows', rows, 'sig', m.role || '|' || coalesce(array_to_string(m.cos, ','), '*'),
    'team', exists (select 1 from public.org_members where org = m.org));
end $$;

-- نقل حساب قديم من user_data دفعة واحدة. p_seen: آخر تعديل رآه الجهاز، حتى لا يضيع حفظ وصل من جهاز آخر في نفس اللحظة
create or replace function public.org_migrate(p_rows jsonb, p_count int, p_seen timestamptz) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c int; t timestamptz; total bigint;
begin
  if me is null or not public.is_active(me) then raise exception 'INACTIVE' using errcode = '42501'; end if;
  if exists (select 1 from public.org_members where user_id = me) then raise exception 'MEMBER'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 45));
  if exists (select 1 from public.orgs where org = me) then return 'already'; end if;
  select count(*), max(updated_at) into c, t from public.user_data where user_id = me and public.shared_key(key);
  if c <> p_count or t is distinct from p_seen then return 'retry'; end if;
  delete from public.org_data where org = me;
  insert into public.org_data (org, k, id, co, d, rev, n, created_by, updated_by)
    select me, e->>'k', e->>'id', public.org_co(e->>'k', e->>'id', e->'d'), e->'d', i, i, me, me
      from jsonb_array_elements(p_rows) with ordinality x(e, i) where public.shared_key(e->>'k');
  get diagnostics total = row_count;
  if total <> jsonb_array_length(p_rows) then raise exception 'COUNT'; end if;
  insert into public.orgs (org, rev, n) values (me, total + 1, total + 1);
  return 'ok';
end $$;

-- ---------- إدارة الموظفين (المالك فقط) ----------
create or replace function public.org_owner() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_active(auth.uid()) or exists (select 1 from public.org_members where user_id = auth.uid()) then
    raise exception 'OWNER_ONLY' using errcode = '42501'; end if;
  return auth.uid();
end $$;

create or replace function public.org_user_limit(p_org uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when p.is_admin then 0 else coalesce(p.max_users, (select (data->>'max_users')::int from public.app_settings where id = 1), 3) end
    from public.profiles p where p.id = p_org;
$$;

create or replace function public.team_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.org_owner();
begin
  return jsonb_build_object('limit', public.org_user_limit(me),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'name', p.full_name, 'email', p.email, 'role', m.role, 'cos', m.cos, 'disabled', m.disabled, 'seen', p.last_seen) order by m.created_at), '[]')
                  from public.org_members m join public.profiles p on p.id = m.user_id where m.org = me),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'email', email, 'role', role, 'cos', cos, 'expires_at', expires_at, 'expired', expires_at <= now()) order by created_at), '[]')
                  from public.org_invites where org = me));
end $$;

create or replace function public.team_invite(p_email text, p_name text, p_role text, p_cos text[]) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := public.org_owner(); em text := lower(btrim(p_email)); lim int; tok text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if em !~ '^[^@\s<>"'']+@[^@\s<>"'']+\.[^@\s<>"'']+$' or length(em) > 200 then raise exception 'BAD_EMAIL'; end if;
  if length(btrim(coalesce(p_name, ''))) not between 2 and 60 or p_name ~ '[<>"]' then raise exception 'BAD_NAME'; end if;
  if p_role not in ('manager','accountant','sales') or (p_cos is not null and cardinality(p_cos) = 0) then raise exception 'BAD_ROLE'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 46));
  if exists (select 1 from auth.users where lower(email) = em) then raise exception 'EMAIL_USED'; end if;
  delete from public.org_invites where org = me and (email = em or expires_at <= now());
  lim := public.org_user_limit(me);
  if lim > 0 and (select count(*) from public.org_members where org = me) + (select count(*) from public.org_invites where org = me) >= lim then raise exception 'USER_LIMIT'; end if;
  insert into public.org_invites (org, email, name, role, cos, token_hash) values (me, em, btrim(p_name), p_role, p_cos, encode(sha256(tok::bytea), 'hex'));
  return tok;
end $$;

create or replace function public.team_cancel(p_id uuid) returns void
language sql security definer set search_path = public as $$ delete from public.org_invites where id = p_id and org = public.org_owner(); $$;

create or replace function public.team_update(p_user uuid, p_role text, p_cos text[], p_disabled boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.org_owner();
begin
  if p_cos is not null and cardinality(p_cos) = 0 then raise exception 'BAD_ROLE'; end if;
  update public.org_members set role = p_role, cos = p_cos, disabled = p_disabled where user_id = p_user and org = me;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create or replace function public.team_remove(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := public.org_owner();
begin
  if not exists (select 1 from public.org_members where user_id = p_user and org = me) then raise exception 'NOT_FOUND'; end if;
  delete from auth.users where id = p_user;  -- شغله محفوظ في حساب المالك
end $$;

create or replace function public.team_log(p_before timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m public.org_me := public.org_whoami();
begin
  if m.role not in ('owner','manager') then raise exception 'OWNER_ONLY' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (
    select at, who, act, k, label, co from public.org_log
     where org = m.org and at < coalesce(p_before, 'infinity') and k not in ('inv2_seq','inv2_glset','inv2_seeded','inv2_custsync') and (m.names is null or co = any(m.names) or co = '')
     order by at desc limit 100) q);
end $$;

-- شاشة الدعوة قبل إنشاء الحساب
create or replace function public.invite_info(p_token text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('email', i.email, 'name', i.name, 'role', i.role, 'company', coalesce(nullif(p.company, ''), p.full_name))
    from public.org_invites i join public.profiles p on p.id = i.org
   where i.token_hash = encode(sha256(p_token::bytea), 'hex') and i.expires_at > now() and public.is_active(i.org);
$$;

-- ---------- التسجيل ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ph  text := public.norm_phone(new.raw_user_meta_data->>'phone');
  dev text := nullif(new.raw_user_meta_data->>'device_id', '');
  fp  text := nullif(new.raw_user_meta_data->>'device_fp', '');
  tok text := nullif(new.raw_user_meta_data->>'invite', '');
  inv public.org_invites;
  reused boolean;
begin
  if tok is not null then  -- موظف مدعو: بدون جوال ولا فترة تجريبية، واشتراكه من اشتراك صاحب الحساب
    delete from public.org_invites where token_hash = encode(sha256(tok::bytea), 'hex') and expires_at > now() and email = lower(new.email) returning * into inv;
    if inv.id is null or not public.is_active(inv.org) then raise exception 'INVITE_INVALID'; end if;
    insert into public.profiles (id, email, full_name, expires_at, lock_reason) values (new.id, new.email, inv.name, now(), 'member');
    insert into public.org_members (user_id, org, role, cos) values (new.id, inv.org, inv.role, inv.cos);
    return new;
  end if;
  if ph is null then raise exception 'PHONE_REQUIRED'; end if;
  if exists (select 1 from public.profiles where phone_norm = ph) then raise exception 'PHONE_TAKEN'; end if;
  -- نفس الجهاز سجّل حساباً من قبل: يُنشأ الحساب بدون فترة تجريبية
  reused := dev is not null and exists (select 1 from public.profiles where device_id = dev and not is_admin);
  insert into public.profiles (id, email, full_name, phone, company, phone_norm, device_id, device_fp, expires_at, lock_reason, country, offer_ends_at)
  values (new.id, new.email,
          new.raw_user_meta_data->>'full_name',
          new.raw_user_meta_data->>'phone',
          new.raw_user_meta_data->>'company',
          ph, dev, fp,
          case when reused then now() else now() + interval '15 days' end,
          case when reused then 'device' end,
          public.clean_country(new.raw_user_meta_data->>'country'),
          now() + make_interval(days => coalesce((select (data->>'days')::int from public.app_settings where id = 1), 30)))
  on conflict (id) do nothing;
  return new;
end $$;

create or replace function public.my_status() returns json
language plpgsql security definer set search_path = public as $$
declare p public.profiles; s jsonb; m public.org_members; w public.profiles;
begin
  update public.profiles set last_seen = now() where id = auth.uid() returning * into p;
  if p.id is null then return json_build_object('ok', false); end if;
  select data into s from public.app_settings where id = 1;
  select * into m from public.org_members where user_id = p.id;
  if m.user_id is not null then
    select * into w from public.profiles where id = m.org;
    return json_build_object('ok', true, 'email', p.email, 'full_name', p.full_name, 'is_admin', false,
      'expires_at', case when w.is_admin then now() + interval '10 years' else w.expires_at end,
      'disabled', m.disabled, 'active', public.is_active(p.id), 'country', w.country, 'now', now(),
      'role', m.role, 'cos', m.cos, 'org_name', coalesce(nullif(w.company, ''), w.full_name),
      'max_companies', case when w.is_admin then 0 else coalesce(w.max_companies, (s->>'max_companies')::int, 0) end);
  end if;
  -- انتهى عرض عميل لم يشترك: يُمدَّد له فعلياً ويُسجَّل التمديد، بعدد المرات المحدد في الإعدادات فقط. بعدها يسري السعر الأساسي
  if not p.is_admin and p.subscribed_at is null and coalesce((s->>'on')::boolean, false)
     and p.offer_ends_at <= now() and p.offer_extensions < coalesce((s->>'extensions')::int, 0) then
    update public.profiles
       set offer_ends_at = now() + make_interval(days => coalesce((s->>'extend_days')::int, 15)),
           offer_extensions = offer_extensions + 1, offer_extended_at = now()
     where id = p.id returning * into p;
  end if;
  return json_build_object(
    'ok', true, 'email', p.email, 'full_name', p.full_name, 'role', 'owner',
    'expires_at', p.expires_at, 'is_admin', p.is_admin, 'disabled', p.disabled,
    'active', public.is_active(p.id), 'lock_reason', p.lock_reason, 'country', p.country, 'now', now(),
    'offer_ends_at', p.offer_ends_at, 'offer_extensions', p.offer_extensions, 'offer_extended_at', p.offer_extended_at,
    'subscribed_at', p.subscribed_at, 'settings', s,
    'max_companies', coalesce(p.max_companies, (s->>'max_companies')::int, 0));
end $$;

-- ---------- لوحة المدير ----------
-- بيانات حساب بالشكل القديم (مفتاح وقيمة)، للعرض والنسخة الاحتياطية وللرجوع إلى نسخة سابقة من البرنامج
create or replace function public.org_rows(p_org uuid) returns table (key text, value text)
language sql stable security definer set search_path = public as $$
  select u.key, u.value from public.user_data u where u.user_id = p_org and not (public.shared_key(u.key) and exists (select 1 from public.orgs o where o.org = p_org))
  union all
  select k, case
      when k in ('inv2_seq','inv2_custom') then jsonb_object_agg(id, d)::text
      when k in ('inv2_qterms','inv2_seeded','inv2_custsync') then (array_agg(d))[1] #>> '{}'
      when k in ('inv2_doc','inv2_support') then jsonb_agg(d order by n desc)::text
      else jsonb_agg(d order by n)::text end
    from public.org_data where org = p_org and not deleted and exists (select 1 from public.orgs o where o.org = p_org) group by k;
$$;
create or replace function public.admin_org_rows(p_org uuid) returns table (key text, value text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return query select * from public.org_rows(p_org);
end $$;

-- للطوارئ فقط (من SQL Editor): يعيد حساباً إلى طريقة الحفظ القديمة بآخر بياناته
create or replace function public.org_rollback(p_org uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  create temp table _r on commit drop as select * from public.org_rows(p_org);
  delete from public.orgs where org = p_org;
  delete from public.user_data where user_id = p_org and public.shared_key(key);
  insert into public.user_data (user_id, key, value) select p_org, key, value from _r where public.shared_key(key);
  drop table _r;
end $$;

drop function if exists public.admin_accounts();
create or replace function public.admin_accounts() returns table (
  id uuid, email text, full_name text, phone text, company text,
  created_at timestamptz, expires_at timestamptz, last_seen timestamptz,
  is_admin boolean, disabled boolean, admin_notes text,
  docs_count int, invoices_count int, invoices_total numeric, companies_count int, customers_count int,
  data_updated timestamptz, lock_reason text, same_device int, country text,
  offer_ends_at timestamptz, offer_extensions int, offer_extended_at timestamptz, welcomed_at timestamptz,
  subscribed_at timestamptz, plan text, plan_price numeric, last_msg_kind text, last_msg_at timestamptz, max_companies int,
  max_users int, users_count int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return query
  select p.id, p.email, p.full_name, p.phone, p.company, p.created_at, p.expires_at, p.last_seen,
         p.is_admin, p.disabled, p.admin_notes,
         coalesce(d.n, 0), coalesce(d.ni, 0), coalesce(d.tot, 0),
         coalesce(case when g.org is null then (select public.safe_len(u.value) from public.user_data u where u.user_id = p.id and u.key = 'inv2_co')
                       else (select count(*)::int from public.org_data x where x.org = p.id and x.k = 'inv2_co' and not x.deleted) end, 0),
         coalesce(case when g.org is null then (select public.safe_len(u.value) from public.user_data u where u.user_id = p.id and u.key = 'inv2_cu')
                       else (select count(*)::int from public.org_data x where x.org = p.id and x.k = 'inv2_cu' and not x.deleted) end, 0),
         greatest((select max(u.updated_at) from public.user_data u where u.user_id = p.id), (select max(x.updated_at) from public.org_data x where x.org = p.id)),
         p.lock_reason,
         (select count(*)::int from public.profiles o where o.id <> p.id and not o.is_admin and not p.is_admin
            and ((p.device_id is not null and o.device_id = p.device_id) or (p.device_fp is not null and o.device_fp = p.device_fp))),
         p.country,
         p.offer_ends_at, p.offer_extensions, p.offer_extended_at, p.welcomed_at,
         p.subscribed_at, p.plan, p.plan_price, p.last_msg_kind, p.last_msg_at, p.max_companies,
         p.max_users, (select count(*)::int from public.org_members q where q.org = p.id)
  from public.profiles p
  left join public.orgs g on g.org = p.id
  left join lateral (
    select count(*)::int as n,
           count(*) filter (where e->>'type' = 'invoice')::int as ni,
           sum(case when e->>'type' = 'invoice'
                    then nullif(regexp_replace(coalesce(e->>'grand',''), '[^0-9.\-]', '', 'g'), '')::numeric end) as tot
    from (select x.d as e from public.org_data x where g.org is not null and x.org = p.id and x.k = 'inv2_doc' and not x.deleted
          union all
          select y.e from public.user_data u, jsonb_array_elements(public.safe_json(u.value)) y(e) where g.org is null and u.user_id = p.id and u.key = 'inv2_doc') z
  ) d on true
  where not exists (select 1 from public.org_members q where q.user_id = p.id)
  order by p.created_at desc;
end $$;

create or replace function public.admin_delete_user(uid uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  if exists (select 1 from public.profiles where id = uid and is_admin) then raise exception 'cannot delete admin'; end if;
  delete from auth.users where id in (select user_id from public.org_members where org = uid);
  delete from auth.users where id = uid;
end $$;

-- ---------- من ينفّذ ماذا ----------
revoke execute on function
  public.org_whoami(), public.org_co(text, text, jsonb), public.org_sees(public.org_me, text, text, text), public.org_view(public.org_me, text, jsonb),
  public.org_clean(jsonb), public.org_cost(uuid, jsonb, jsonb), public.org_can(public.org_me, text, text, text, jsonb, jsonb, uuid),
  public.org_save(jsonb, bigint, text), public.org_save1(public.org_me, jsonb, bigint, text), public.org_pull(bigint), public.org_migrate(jsonb, int, timestamptz),
  public.org_owner(), public.org_user_limit(uuid), public.team_list(), public.team_invite(text, text, text, text[]), public.team_cancel(uuid),
  public.team_update(uuid, text, text[], boolean), public.team_remove(uuid), public.team_log(timestamptz), public.invite_info(text),
  public.org_rows(uuid), public.admin_org_rows(uuid), public.org_rollback(uuid), public.admin_accounts(), public.admin_delete_user(uuid), public.my_status(), public.handle_new_user()
  from public, anon, authenticated;
grant execute on function
  public.org_save(jsonb, bigint, text), public.org_pull(bigint), public.org_migrate(jsonb, int, timestamptz),
  public.team_list(), public.team_invite(text, text, text, text[]), public.team_cancel(uuid), public.team_update(uuid, text, text[], boolean), public.team_remove(uuid),
  public.team_log(timestamptz), public.admin_org_rows(uuid), public.admin_accounts(), public.admin_delete_user(uuid), public.my_status() to authenticated;
grant execute on function public.invite_info(text) to anon, authenticated;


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
