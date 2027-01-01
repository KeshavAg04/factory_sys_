-- NULL means no separate LR transporter was recorded.
alter table public.dispatch_entries
  add column if not exists lr_transport text;
