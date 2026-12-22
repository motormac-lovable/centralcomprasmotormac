DO $m$
DECLARE def text; novo text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO def
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'contract_director_action';
  IF def IS NULL THEN RAISE EXCEPTION 'contract_director_action não encontrada'; END IF;
  novo := replace(def,
    'c.buyer_name := coalesce(nullif(c.buyer_name, ''''), author);',
    'c.buyer_name := coalesce(nullif(btrim(author), ''''), c.buyer_name);');
  novo := replace(novo,
    'c.assigned_to := coalesce(c.assigned_to, actor);',
    'c.assigned_to := actor;');
  IF novo <> def THEN EXECUTE novo; END IF;
END
$m$;