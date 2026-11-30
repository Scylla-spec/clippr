CREATE TABLE public.initial_admin_setup (
  singleton    boolean     PRIMARY KEY DEFAULT true CHECK (singleton),
  completed_at timestamptz
);

INSERT INTO public.initial_admin_setup (singleton, completed_at)
VALUES (true, NULL);

ALTER TABLE public.initial_admin_setup ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.initial_admin_setup FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.initial_admin_setup TO service_role;

CREATE OR REPLACE FUNCTION public.claim_initial_admin(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_completed_at timestamptz;
  v_updated_rows integer;
BEGIN
  SELECT completed_at
  INTO v_completed_at
  FROM public.initial_admin_setup
  WHERE singleton = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Initial admin setup state is missing';
  END IF;

  IF v_completed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Initial admin setup has already been completed';
  END IF;

  UPDATE public.profiles
  SET role = 'admin', is_active = true
  WHERE id = p_user_id;

  GET DIAGNOSTICS v_updated_rows = ROW_COUNT;
  IF v_updated_rows <> 1 THEN
    RAISE EXCEPTION 'Profile for initial admin was not found';
  END IF;

  UPDATE public.initial_admin_setup
  SET completed_at = pg_catalog.now()
  WHERE singleton = true;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_initial_admin(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_initial_admin(uuid) TO service_role;
