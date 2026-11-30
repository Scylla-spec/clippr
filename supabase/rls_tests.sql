-- =============================================================================
-- rls_tests.sql — Prove RLS policies work correctly
--
-- Run this AFTER seeding: pnpm supabase db reset
-- Then execute these queries in Supabase Studio SQL editor or psql.
--
-- Each test prints PASS or FAIL and the reason.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_test_id uuid := gen_random_uuid();
  v_test_email text := 'role-metadata-test-' || v_test_id::text || '@example.invalid';
  v_role public.user_role;
BEGIN
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_user_meta_data,
    raw_app_meta_data, is_super_admin, confirmation_token, recovery_token,
    email_change_token_new, email_change
  ) VALUES (
    v_test_id, '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', v_test_email, '',
    now(), now(), now(), '{"full_name":"Metadata Test","role":"admin"}'::jsonb,
    '{"provider":"email","providers":["email"]}'::jsonb,
    false, '', '', '', ''
  );

  SELECT role INTO v_role FROM public.profiles WHERE id = v_test_id;
  IF v_role IS DISTINCT FROM 'barber' THEN
    RAISE EXCEPTION 'User-controlled role metadata must not grant admin access';
  END IF;

  DELETE FROM auth.users WHERE id = v_test_id;
  RAISE NOTICE 'TEST 0 — Signup metadata cannot grant admin role: PASS';
END $$;

DO $$
BEGIN
  IF has_function_privilege('authenticated', 'public.create_barber(text,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'The legacy create_barber RPC must not be executable by authenticated users';
  END IF;

  IF has_function_privilege('anon', 'public.auth_role()', 'EXECUTE') THEN
    RAISE EXCEPTION 'The auth_role helper must not be executable by anonymous users';
  END IF;

  RAISE NOTICE 'TEST 10 — Privileged RPCs are not executable by client roles: PASS';
END $$;

DO $$
DECLARE
  v_start_time timestamptz :=
    date_trunc('day', now() AT TIME ZONE 'Africa/Harare') AT TIME ZONE 'Africa/Harare'
    + INTERVAL '1 hour';
BEGIN
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_user_meta_data,
    raw_app_meta_data, is_super_admin, confirmation_token, recovery_token,
    email_change_token_new, email_change
  ) VALUES
    (
      '00000000-0000-0000-0000-000000000002',
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated', 'rls-barber-one@example.invalid', '',
      now(), now(), now(), '{"full_name":"RLS Barber One","role":"barber"}'::jsonb,
      '{"provider":"email","providers":["email"]}'::jsonb,
      false, '', '', '', ''
    ),
    (
      '00000000-0000-0000-0000-000000000003',
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated', 'rls-barber-two@example.invalid', '',
      now(), now(), now(), '{"full_name":"RLS Barber Two","role":"barber"}'::jsonb,
      '{"provider":"email","providers":["email"]}'::jsonb,
      false, '', '', '', ''
    );

  INSERT INTO public.clients (id, full_name, phone) VALUES
    ('20000000-0000-0000-0000-000000000001', 'RLS Client One', '+263771000001'),
    ('20000000-0000-0000-0000-000000000002', 'RLS Client Two', '+263771000002'),
    ('20000000-0000-0000-0000-000000000003', 'RLS Client Three', '+263771000003'),
    ('20000000-0000-0000-0000-000000000004', 'RLS Client Four', '+263771000004');

  INSERT INTO public.bookings (
    client_id, barber_id, service_id, start_time, end_time, status, source, created_by
  )
  SELECT
    fixtures.client_id,
    fixtures.barber_id,
    '10000000-0000-0000-0000-000000000001',
    v_start_time + fixtures.start_offset,
    v_start_time + fixtures.start_offset + INTERVAL '30 minutes',
    fixtures.status,
    'appointment',
    '00000000-0000-0000-0000-000000000001'
  FROM (VALUES
    ('20000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000002'::uuid, INTERVAL '0 hours', 'booked'::public.booking_status),
    ('20000000-0000-0000-0000-000000000002'::uuid, '00000000-0000-0000-0000-000000000002'::uuid, INTERVAL '1 hour', 'in_service'::public.booking_status),
    ('20000000-0000-0000-0000-000000000003'::uuid, '00000000-0000-0000-0000-000000000002'::uuid, INTERVAL '2 hours', 'booked'::public.booking_status),
    ('20000000-0000-0000-0000-000000000004'::uuid, '00000000-0000-0000-0000-000000000003'::uuid, INTERVAL '0 hours', 'booked'::public.booking_status)
  ) AS fixtures(client_id, barber_id, start_offset, status);
END $$;

-- ── Setup: local variables ───────────────────────────────────────────────────
DO $$
DECLARE
  v_admin_id uuid := '00000000-0000-0000-0000-000000000001';
  v_barber1  uuid := '00000000-0000-0000-0000-000000000002';
  v_barber2  uuid := '00000000-0000-0000-0000-000000000003';
  v_count    integer;
  v_ok       boolean;
BEGIN

  RAISE NOTICE '=== RLS TEST SUITE ===';

  -- ── TEST 1: Barber can read own bookings ─────────────────────────────────
  -- Simulate barber1 session
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_barber1, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);

  SELECT count(*) INTO v_count
  FROM public.bookings
  WHERE barber_id = v_barber1;

  v_ok := v_count = 3;
  IF NOT v_ok THEN
    RAISE EXCEPTION 'TEST 1 FAIL: expected 3 own bookings, got %', v_count;
  END IF;
  RAISE NOTICE 'TEST 1 — Barber reads own bookings: % (count=%)', CASE WHEN v_ok THEN 'PASS' ELSE 'FAIL' END, v_count;

  -- ── TEST 2: Barber CANNOT read other barber's bookings ───────────────────
  SELECT count(*) INTO v_count
  FROM public.bookings
  WHERE barber_id = v_barber2; -- barber1 session, querying barber2's rows

  v_ok := v_count = 0;
  IF NOT v_ok THEN
    RAISE EXCEPTION 'TEST 2 FAIL: barber can read % bookings belonging to another barber', v_count;
  END IF;
  RAISE NOTICE 'TEST 2 — Barber cannot read other barber bookings: % (count=%)', CASE WHEN v_ok THEN 'PASS' ELSE 'FAIL' END, v_count;

  -- ── TEST 3: Admin can read all bookings ───────────────────────────────────
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.bookings;

  v_ok := v_count = 4;
  IF NOT v_ok THEN
    RAISE EXCEPTION 'TEST 3 FAIL: expected admin to read 4 bookings, got %', v_count;
  END IF;
  RAISE NOTICE 'TEST 3 — Admin reads all bookings: % (count=%)', CASE WHEN v_ok THEN 'PASS' ELSE 'FAIL' END, v_count;

  -- ── TEST 4: Barber cannot INSERT a booking ────────────────────────────────
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_barber1, 'role', 'authenticated')::text, true);

  v_ok := false;
  BEGIN
    INSERT INTO public.bookings (client_id, barber_id, service_id, start_time, end_time, source, created_by)
    VALUES (
      '20000000-0000-0000-0000-000000000001',
      v_barber1,
      '10000000-0000-0000-0000-000000000001',
      now() + INTERVAL '2 hours',
      now() + INTERVAL '2 hours 30 minutes',
      'walk_in',
      v_barber1
    );
    v_ok := true;
  EXCEPTION WHEN OTHERS THEN
    v_ok := false;
  END;
  IF v_ok THEN
    RAISE EXCEPTION 'TEST 4 FAIL: barber INSERT unexpectedly succeeded';
  END IF;
  RAISE NOTICE 'TEST 4 — Barber cannot INSERT booking: PASS';

  -- ── TEST 5: Status transition — booked → done is ILLEGAL ─────────────────
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);

  v_ok := false;
  BEGIN
    UPDATE public.bookings
    SET status = 'done'
    WHERE id = (
      SELECT id FROM public.bookings
      WHERE barber_id = v_barber1 AND status = 'booked'
      LIMIT 1
    ); -- Try skipping straight to done
    v_ok := true;
  EXCEPTION WHEN OTHERS THEN
    v_ok := false;
  END;
  IF v_ok THEN
    RAISE EXCEPTION 'TEST 5 FAIL: illegal booked-to-done transition succeeded';
  END IF;
  RAISE NOTICE 'TEST 5 — Illegal transition booked→done blocked: PASS';

  -- ── TEST 6: Status transition — in_service → done is LEGAL ───────────────
  BEGIN
    UPDATE public.bookings
    SET status = 'done'
    WHERE barber_id = v_barber1 AND status = 'in_service';

    GET DIAGNOSTICS v_count = ROW_COUNT;
    v_ok := v_count = 1;
  EXCEPTION WHEN OTHERS THEN
    v_ok := false;
  END;
  IF NOT v_ok THEN
    RAISE EXCEPTION 'TEST 6 FAIL: expected one legal in_service-to-done transition';
  END IF;
  RAISE NOTICE 'TEST 6 — Legal transition in_service→done: PASS';

  -- ── TEST 7: Barber can only update status (not start_time) ───────────────
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_barber1, 'role', 'authenticated')::text, true);

  v_ok := false;
  BEGIN
    UPDATE public.bookings
    SET start_time = start_time + INTERVAL '1 hour'
    WHERE id = (
      SELECT id FROM public.bookings WHERE barber_id = v_barber1 LIMIT 1
    );
    v_ok := true;
  EXCEPTION WHEN OTHERS THEN
    v_ok := false;
  END;
  IF v_ok THEN
    RAISE EXCEPTION 'TEST 7 FAIL: barber changed a protected start_time';
  END IF;
  RAISE NOTICE 'TEST 7 — Barber cannot update start_time: PASS';

  -- ── TEST 8: Duplicate phone on clients is rejected ────────────────────────
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);

  v_ok := false;
  BEGIN
    INSERT INTO public.clients (full_name, phone)
    VALUES ('Duplicate Person', '+263771000001'); -- same phone as client1
    v_ok := true;
  EXCEPTION WHEN unique_violation THEN
    v_ok := false;
  END;
  IF v_ok THEN
    RAISE EXCEPTION 'TEST 8 FAIL: duplicate phone insert succeeded';
  END IF;
  RAISE NOTICE 'TEST 8 — Duplicate phone rejected: PASS';

  -- ── TEST 9: Terminal status cannot transition ─────────────────────────────
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);

  -- First mark a booking as cancelled
  UPDATE public.bookings SET status = 'cancelled'
  WHERE barber_id = v_barber2 AND status = 'booked';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST 9 setup failed: expected one barber-two booking, got %', v_count;
  END IF;

  v_ok := false;
  BEGIN
    UPDATE public.bookings SET status = 'booked'
    WHERE barber_id = v_barber2 AND status = 'cancelled';
    v_ok := true;
  EXCEPTION WHEN OTHERS THEN
    v_ok := false;
  END;
  IF v_ok THEN
    RAISE EXCEPTION 'TEST 9 FAIL: terminal status transitioned';
  END IF;
  RAISE NOTICE 'TEST 9 — Terminal status cannot transition: PASS';

  -- ── TEST 11: Initial admin setup is service-role only ────────────────────
  IF has_function_privilege('anon', 'public.claim_initial_admin(uuid)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.claim_initial_admin(uuid)', 'EXECUTE')
    OR has_table_privilege('anon', 'public.initial_admin_setup', 'SELECT')
    OR has_table_privilege('authenticated', 'public.initial_admin_setup', 'SELECT')
  THEN
    RAISE EXCEPTION 'TEST 11 FAIL: client roles can access initial admin setup';
  END IF;
  RAISE NOTICE 'TEST 11 — Initial admin setup is service-role only: PASS';

  RAISE NOTICE '=== END OF RLS TESTS ===';
END $$;

ROLLBACK;
