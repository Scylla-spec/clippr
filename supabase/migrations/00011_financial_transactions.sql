-- =============================================================================
-- Migration 00011: Lightweight income and expense ledger
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.financial_transactions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type             text NOT NULL CHECK (type IN ('income', 'expense')),
  amount           numeric(10,2) NOT NULL CHECK (amount >= 0),
  category         text NOT NULL CHECK (char_length(category) BETWEEN 1 AND 100),
  transaction_date date NOT NULL,
  payment_method   text NOT NULL CHECK (
    payment_method IN ('Cash', 'Bank Transfer', 'EcoCash', 'Card', 'Other')
  ),
  description      text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  receipt_url      text,
  booking_id       uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  recorded_by      uuid NOT NULL REFERENCES public.profiles(id),
  created_at       timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.financial_transactions IS
  'Simple cash ledger for income and expenses. booking_id prevents duplicate income for a completed booking.';

CREATE UNIQUE INDEX IF NOT EXISTS financial_transactions_one_booking_income
  ON public.financial_transactions (booking_id)
  WHERE booking_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS financial_transactions_date_idx
  ON public.financial_transactions (transaction_date DESC);

CREATE INDEX IF NOT EXISTS financial_transactions_type_date_idx
  ON public.financial_transactions (type, transaction_date DESC);

CREATE INDEX IF NOT EXISTS financial_transactions_recorded_by_idx
  ON public.financial_transactions (recorded_by);

ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin: all on financial transactions" ON public.financial_transactions;
CREATE POLICY "admin: all on financial transactions"
  ON public.financial_transactions FOR ALL
  USING (public.auth_role() = 'admin')
  WITH CHECK (
    public.auth_role() = 'admin'
    AND recorded_by = auth.uid()
  );

-- Private receipt storage. Only active administrators can upload and read receipts.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'finance-receipts',
  'finance-receipts',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "admin: upload finance receipts" ON storage.objects;
CREATE POLICY "admin: upload finance receipts"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'finance-receipts'
    AND public.auth_role() = 'admin'
  );

DROP POLICY IF EXISTS "admin: read finance receipts" ON storage.objects;
CREATE POLICY "admin: read finance receipts"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'finance-receipts'
    AND public.auth_role() = 'admin'
  );

DROP POLICY IF EXISTS "admin: delete finance receipts" ON storage.objects;
CREATE POLICY "admin: delete finance receipts"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'finance-receipts'
    AND public.auth_role() = 'admin'
  );

-- Record income for a completed booking exactly once.
CREATE OR REPLACE FUNCTION public.record_booking_income(
  p_booking_id uuid,
  p_payment_method text DEFAULT 'Cash',
  p_description text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_income_id uuid;
  v_status public.booking_status;
  v_source public.booking_source;
  v_service_name text;
  v_amount numeric(10,2);
BEGIN
  IF public.auth_role() <> 'admin' THEN
    RAISE EXCEPTION 'Only administrators can record financial transactions'
      USING ERRCODE = '42501';
  END IF;

  IF p_payment_method NOT IN ('Cash', 'Bank Transfer', 'EcoCash', 'Card', 'Other') THEN
    RAISE EXCEPTION 'Invalid payment method'
      USING ERRCODE = '22023';
  END IF;

  SELECT b.status, b.source, s.name, s.price
    INTO v_status, v_source, v_service_name, v_amount
  FROM public.bookings b
  JOIN public.services s ON s.id = b.service_id
  WHERE b.id = p_booking_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Booking not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_status <> 'done' THEN
    RAISE EXCEPTION 'Income can only be recorded after a booking is completed'
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.financial_transactions (
    type,
    amount,
    category,
    transaction_date,
    payment_method,
    description,
    booking_id,
    recorded_by
  )
  VALUES (
    'income',
    v_amount,
    v_service_name,
    (now() AT TIME ZONE 'Africa/Harare')::date,
    p_payment_method,
    CASE
      WHEN char_length(trim(p_description)) > 0 THEN trim(p_description)
      ELSE CASE WHEN v_source = 'walk_in' THEN 'Walk-in payment' ELSE 'Appointment payment' END
    END,
    p_booking_id,
    auth.uid()
  )
  ON CONFLICT (booking_id) WHERE booking_id IS NOT NULL DO NOTHING
  RETURNING id INTO v_income_id;

  IF v_income_id IS NULL THEN
    SELECT id INTO v_income_id
    FROM public.financial_transactions
    WHERE booking_id = p_booking_id;
  END IF;

  RETURN v_income_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_booking_income(uuid, text, text) TO authenticated;
