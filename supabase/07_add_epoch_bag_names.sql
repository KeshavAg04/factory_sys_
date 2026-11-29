begin;

alter table public.bag_name_master
  add column if not exists bag_weight_kg integer;

insert into public.bag_name_master (bag_name, factory, bag_weight_kg)
select new_bag.bag_name, null, 50
from (values
  ('Epoch (Green[Na10])'),
  ('Epoch (Blue[K10])')
) as new_bag(bag_name)
where not exists (
  select 1
  from public.bag_name_master as existing
  where existing.bag_name = new_bag.bag_name
    and existing.factory is null
);

update public.bag_name_master
set bag_weight_kg = 50
where factory is null
  and bag_name in ('Epoch (Green[Na10])', 'Epoch (Blue[K10])')
  and bag_weight_kg is distinct from 50;

commit;
