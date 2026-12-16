DROP TABLE IF EXISTS public.api_calls_v1;

DO $$
BEGIN
    IF to_regclass('public.task_definitions') IS NOT NULL THEN
        DELETE FROM public.task_definitions WHERE task = 'scan_recent';
    END IF;
END $$;