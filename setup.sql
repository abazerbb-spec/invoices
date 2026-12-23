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
