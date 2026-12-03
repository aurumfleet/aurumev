-- Email OTP Service (integrated from github.com/sauravhathi/otp-service)

CREATE TABLE IF NOT EXISTS email_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  otp_type TEXT NOT NULL DEFAULT 'numeric' CHECK (
    otp_type IN ('numeric', 'alphanumeric', 'alphabet')
  ),
  generation_attempts INTEGER NOT NULL DEFAULT 1,
  verify_attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_otps_email_created
  ON email_otps(email, created_at DESC);

CREATE TABLE IF NOT EXISTS otp_blocklist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT,
  ip_address TEXT,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_blocklist_email
  ON otp_blocklist(email);

CREATE INDEX IF NOT EXISTS idx_otp_blocklist_ip
  ON otp_blocklist(ip_address);

CREATE TABLE IF NOT EXISTS email_otp_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  proof_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE rider_applications
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

ALTER TABLE email_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_blocklist ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_otp_verifications ENABLE ROW LEVEL SECURITY;
