-- Require an explicit retention window in whole 24-hour periods.
DELETE FROM public.audit_event
WHERE :'retention_days'::integer > 0
  AND created_at < CURRENT_TIMESTAMP - :'retention_days'::integer * INTERVAL '24 hours';

DELETE FROM public.security_event
WHERE :'retention_days'::integer > 0
  AND created_at < CURRENT_TIMESTAMP - :'retention_days'::integer * INTERVAL '24 hours';
