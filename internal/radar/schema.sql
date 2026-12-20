-- Run only in a dedicated internal PostgreSQL database, never in the customer database.
-- No real market data, credentials, integrations or sending functionality.
BEGIN;
CREATE SCHEMA radar;
REVOKE ALL ON SCHEMA radar FROM PUBLIC;

CREATE TABLE radar.sources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 label text NOT NULL,
 reference text NOT NULL,
 review_state text NOT NULL DEFAULT 'pending' CHECK (review_state IN ('pending','approved','rejected','revoked')),
 allowed_purposes text[] NOT NULL DEFAULT '{}',
 reviewed_at timestamptz,
 expires_at timestamptz,
 CHECK (review_state <> 'approved' OR (reviewed_at IS NOT NULL AND expires_at IS NOT NULL AND expires_at > reviewed_at))
);
CREATE TABLE radar.accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 display_name text NOT NULL,
 account_kind text NOT NULL CHECK (account_kind IN ('firm','legal_department','public_body','other')),
 region text,
 size_band text CHECK (size_band IN ('1','2-5','6-15','16-50','51-100','101+','unknown')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE radar.observations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES radar.accounts(id),
 source_id uuid NOT NULL REFERENCES radar.sources(id),
 attribute text NOT NULL CHECK (attribute IN ('practice_area','size_band','region','technology','business_event')),
 value text NOT NULL,
 evidence_state text NOT NULL CHECK (evidence_state IN ('verified','reported','historical','unverified')),
 observed_at timestamptz NOT NULL DEFAULT now(),
 valid_from timestamptz,
 valid_until timestamptz,
 CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until > valid_from)
);
CREATE INDEX observations_account_idx ON radar.observations(account_id, attribute, observed_at DESC);

-- Opaque references to independently secured business contact records.
-- Never place contact details in logs, exports or public repositories.
CREATE TABLE radar.contact_permissions (
 account_id uuid NOT NULL REFERENCES radar.accounts(id),
 contact_ref uuid NOT NULL,
 channel text NOT NULL CHECK (channel IN ('email','phone','sms')),
 purpose text NOT NULL,
 status text NOT NULL CHECK (status IN ('granted','unknown','revoked')),
 evidence_ref text,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz,
 PRIMARY KEY (account_id,contact_ref,channel,purpose),
 CHECK (status <> 'granted' OR (evidence_ref IS NOT NULL AND expires_at IS NOT NULL AND expires_at > recorded_at))
);
CREATE TABLE radar.suppressions (
 contact_ref uuid NOT NULL,
 channel text NOT NULL CHECK (channel IN ('all','email','phone','sms')),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (contact_ref,channel)
);
CREATE TABLE radar.opportunities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES radar.accounts(id),
 fit integer NOT NULL DEFAULT 0 CHECK (fit BETWEEN 0 AND 40),
 timing integer NOT NULL DEFAULT 0 CHECK (timing BETWEEN 0 AND 25),
 revenue_potential integer NOT NULL DEFAULT 0 CHECK (revenue_potential BETWEEN 0 AND 20),
 expressed_interest integer NOT NULL DEFAULT 0 CHECK (expressed_interest BETWEEN 0 AND 15),
 score integer GENERATED ALWAYS AS (fit+timing+revenue_potential+expressed_interest) STORED,
 stage text NOT NULL DEFAULT 'research' CHECK (stage IN ('research','qualified','discovery','trial','won','lost')),
 updated_at timestamptz NOT NULL DEFAULT now()
);

-- Preliminary gate only: does not authorize sending, substitute for legal review,
-- or implement statutory exceptions. Exact recipient/purpose/channel required.
CREATE FUNCTION radar.has_active_permission(p_account uuid, p_contact uuid, p_channel text, p_purpose text)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, radar AS $$
 SELECT EXISTS (
  SELECT 1 FROM radar.contact_permissions p
  WHERE p.account_id=p_account AND p.contact_ref=p_contact
    AND p.channel=p_channel AND p.purpose=p_purpose
    AND p.status='granted' AND p.recorded_at <= now() AND p.expires_at > now()
 ) AND NOT EXISTS (
  SELECT 1 FROM radar.suppressions s
  WHERE s.contact_ref=p_contact AND s.channel IN ('all',p_channel)
 );
$$;
REVOKE ALL ON ALL TABLES IN SCHEMA radar FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA radar FROM PUBLIC;

-- Deny access through RLS unless explicitly provisioned in a separate deployment.
ALTER TABLE radar.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar.observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar.contact_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar.suppressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar.opportunities ENABLE ROW LEVEL SECURITY;
COMMIT;
