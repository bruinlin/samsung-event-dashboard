-- Production conflict-retry fix applied on 2026-12-10 (version 20261210054409).
-- SQLSTATE 40001 is a serialization failure; PostgREST can retry the
-- transaction. An application-level stale version is instead HTTP 409.
-- Preserve all function logic, signatures, owners, privileges and data.
-- Portable equivalent of the live hash-guarded repair; safe to rerun.
DO $cpu_fix$
DECLARE
  signature text;
  target oid;
  definition text;
  old_statement constant text := 'raise exception ''COLLAB_CONFLICT'' using errcode = ''40001'';';
  new_statement constant text := 'raise exception ''COLLAB_CONFLICT'' using errcode = ''PT409'';';
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  FOREACH signature IN ARRAY ARRAY[
    'public.update_stage_overlay(text,text,text,bigint,text,date,text,boolean,boolean,boolean)',
    'public.update_workstream_overlay(text,text,bigint,text,date,text,integer,text,text,boolean,boolean,boolean,boolean,boolean,boolean)'
  ]
  LOOP
    target := to_regprocedure(signature);
    IF target IS NULL THEN
      RAISE EXCEPTION 'Missing collaboration RPC: %; apply migrations 001-006 first', signature;
    END IF;
    definition := pg_get_functiondef(target);
    IF position(old_statement IN definition) > 0 THEN
      IF (length(definition) - length(replace(definition, old_statement, ''))) <> length(old_statement) THEN
        RAISE EXCEPTION 'Unexpected repeated conflict statement in %', signature;
      END IF;
      EXECUTE replace(definition, old_statement, new_statement);
    ELSIF position(new_statement IN definition) = 0 THEN
      RAISE EXCEPTION 'Unexpected conflict statement in %', signature;
    END IF;
  END LOOP;
END;
$cpu_fix$;
