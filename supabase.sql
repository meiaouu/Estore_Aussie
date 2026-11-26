-- Run once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists kv(key text primary key, value jsonb not null, updated_at timestamptz default now());
create table if not exists orders(id text primary key, status text, data jsonb not null, created_at timestamptz default now());
create table if not exists staff(email text primary key);
alter table kv enable row level security;
alter table orders enable row level security;
alter table staff enable row level security;

create or replace function public.is_staff() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from staff where lower(email)=lower(auth.jwt()->>'email')) $$;

-- Products and landing page: everyone reads, only staff write.
create policy kv_read on kv for select to anon, authenticated using (true);
create policy kv_write on kv for all to authenticated using (is_staff()) with check (is_staff());
-- Orders: shoppers can only place new Pending orders; staff manage all.
create policy orders_new on orders for insert to anon, authenticated with check (status='Pending');
create policy orders_staff on orders for all to authenticated using (is_staff()) with check (is_staff());

-- Customers can look up status/tracking of their own order ids, and cancel while Pending.
create or replace function public.order_status(ids text[]) returns table(id text,status text,note text,history jsonb)
language sql security definer set search_path=public as
$$ select o.id,o.status,o.data->>'trackingNote',o.data->'history' from orders o where o.id=any(ids) limit 50 $$;
create or replace function public.cancel_order(oid text) returns void language sql security definer set search_path=public as
$$ update orders set status='Cancelled', data=jsonb_set(data,'{status}','"Cancelled"') where id=oid and status='Pending' $$;
grant execute on function public.order_status(text[]) to anon, authenticated;
grant execute on function public.cancel_order(text) to anon, authenticated;

-- Public image bucket; only staff can upload.
insert into storage.buckets(id,name,public) values('site','site',true) on conflict do nothing;
create policy site_up on storage.objects for insert to authenticated with check (bucket_id='site' and public.is_staff());
create policy site_upd on storage.objects for update to authenticated using (bucket_id='site' and public.is_staff());
create policy site_del on storage.objects for delete to authenticated using (bucket_id='site' and public.is_staff());

-- Make yourself staff (use the SAME email you use at /admin.html):
-- insert into staff(email) values ('you@example.com');
