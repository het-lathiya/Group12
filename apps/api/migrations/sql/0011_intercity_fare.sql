-- RUN-146: the intercity fare a traveller chose on the costs page (Yaanmitra, no key).
-- Additive and nullable. The amount is in INR for the whole group, one way; the fare label is
-- Yaanmitra's: listed (as the travel site lists it for that date) or estimated. Neither is a quote.
alter table public.budget_settings
  add column intercity_origin text,
  add column intercity_amount numeric(12,2),
  add column intercity_fare text,
  add column intercity_summary text,
  add column intercity_read_at timestamptz;

alter table public.budget_settings
  add constraint budget_settings_intercity_origin_check check (intercity_origin is null or intercity_origin ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  add constraint budget_settings_intercity_amount_check check (intercity_amount is null or intercity_amount >= 0),
  add constraint budget_settings_intercity_fare_check check (intercity_fare is null or intercity_fare in ('listed', 'estimated')),
  add constraint budget_settings_intercity_complete_check check (
    (intercity_amount is null) = (intercity_fare is null)
    and (intercity_amount is null) = (intercity_summary is null)
    and (intercity_amount is null) = (intercity_origin is null)
  );
