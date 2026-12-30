DELETE FROM public.invitation WHERE expires_at <= CURRENT_TIMESTAMP;
