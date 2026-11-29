begin;

alter table public.bag_name_master
  add column if not exists available_for_production boolean not null default true;

update public.bag_name_master
set available_for_production = false
where lower(btrim(coalesce(factory, ''))) <> 'demo factory'
  and lower(btrim(bag_name)) in ('am jumbo', '50kg s bag', 'n jumbo')
  and available_for_production;

commit;
