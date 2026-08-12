-- Role-based access for the app's signed-email sessions.
-- Viewer is intentionally omitted: every active user is at least a Member.

CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  team_id uuid REFERENCES teams(id) ON DELETE SET NULL,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'manager', 'member')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_organization_members_email
  ON organization_members (lower(email));
CREATE INDEX IF NOT EXISTS idx_organization_members_team ON organization_members(team_id);

ALTER TABLE usage_events ADD COLUMN IF NOT EXISTS actor_email text;
ALTER TABLE usage_events ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES organizations(id) ON DELETE SET NULL;
ALTER TABLE usage_events ADD COLUMN IF NOT EXISTS team_id uuid REFERENCES teams(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_usage_events_actor_email ON usage_events(lower(actor_email));
CREATE INDEX IF NOT EXISTS idx_usage_events_organization ON usage_events(organization_id, created_at);
CREATE INDEX IF NOT EXISTS idx_usage_events_team ON usage_events(team_id, created_at);

-- Analytics is now read and written only by the server-side service client.
DROP POLICY IF EXISTS "anon_select_usage_events" ON usage_events;
DROP POLICY IF EXISTS "anon_insert_usage_events" ON usage_events;
DROP POLICY IF EXISTS "anon_delete_usage_events" ON usage_events;

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
