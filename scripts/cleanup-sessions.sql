-- Drizzle stores these timestamps in UTC without a time zone.
DELETE FROM public.session WHERE expires_at <= CURRENT_TIMESTAMP AT TIME ZONE 'UTC';
