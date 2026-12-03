CREATE TABLE IF NOT EXISTS rider_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  access_token_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  city TEXT NOT NULL,
  delivery_platform TEXT,
  driving_licence_path TEXT NOT NULL,
  pan_card_path TEXT,
  address_proof_path TEXT,
  rental_plan_id UUID REFERENCES rental_plans(id) ON DELETE SET NULL,
  privacy_consent_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    status IN ('pending_review', 'under_review', 'needs_update', 'approved', 'declined')
  ),
  review_note TEXT,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rider_applications_status
  ON rider_applications(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_rider_applications_phone
  ON rider_applications(phone);

ALTER TABLE rider_applications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    EXECUTE 'DROP POLICY IF EXISTS rider_applications_staff_all ON rider_applications';
    EXECUTE 'CREATE POLICY rider_applications_staff_all ON rider_applications FOR ALL USING (is_aurum_staff(auth.uid())) WITH CHECK (is_aurum_staff(auth.uid()))';
  END IF;
END $$;
