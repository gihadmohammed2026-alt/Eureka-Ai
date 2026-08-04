/*
# Eureka AI — Core schema

Creates the persistence layer for the Eureka AI orchestrator: conversations,
messages (with full orchestrator traces), and aggregated usage analytics.

This is a single-tenant demo app (no sign-in screen), so policies are scoped to
`anon, authenticated` and the data is intentionally shared/public.

1. New Tables
- `conversations` — a chat thread (title, pinned, folder, timestamps)
- `messages` — individual messages in a conversation, with the full orchestrator
  trace stored as JSONB so the "how Eureka decided" panel can be reconstructed.
- `usage_events` — one row per orchestrated request, for analytics aggregation
  (tokens, cost, savings, provider, cache/skill hits, latency).

2. Security
- RLS enabled on all three tables.
- CRUD open to `anon, authenticated` because this is a no-auth shared demo.

3. Notes
- All timestamps default to `now()`.
- `messages.trace` is JSONB so the trace shape can evolve without migrations.
- Indexes on the hot read paths (conversation_id, created_at).
*/

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'New chat',
  pinned boolean NOT NULL DEFAULT false,
  folder text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_conversations" ON conversations;
CREATE POLICY "anon_select_conversations" ON conversations FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_conversations" ON conversations;
CREATE POLICY "anon_insert_conversations" ON conversations FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_conversations" ON conversations;
CREATE POLICY "anon_update_conversations" ON conversations FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_conversations" ON conversations;
CREATE POLICY "anon_delete_conversations" ON conversations FOR DELETE
  TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant','system')),
  content text NOT NULL DEFAULT '',
  model text,
  provider text,
  tokens integer DEFAULT 0,
  cost numeric(12,6) DEFAULT 0,
  saved numeric(12,6) DEFAULT 0,
  via_skill boolean DEFAULT false,
  via_cache boolean DEFAULT false,
  trace jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_messages" ON messages;
CREATE POLICY "anon_select_messages" ON messages FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_messages" ON messages;
CREATE POLICY "anon_insert_messages" ON messages FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_messages" ON messages;
CREATE POLICY "anon_update_messages" ON messages FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_messages" ON messages;
CREATE POLICY "anon_delete_messages" ON messages FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

CREATE TABLE IF NOT EXISTS usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES conversations(id) ON DELETE SET NULL,
  category text,
  complexity text,
  provider text,
  model text,
  input_tokens integer DEFAULT 0,
  output_tokens integer DEFAULT 0,
  total_tokens integer DEFAULT 0,
  cost numeric(12,6) DEFAULT 0,
  baseline_cost numeric(12,6) DEFAULT 0,
  savings numeric(12,6) DEFAULT 0,
  cache_hit boolean DEFAULT false,
  skill_hit boolean DEFAULT false,
  fallback_triggered boolean DEFAULT false,
  latency_ms integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE usage_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_usage_events" ON usage_events;
CREATE POLICY "anon_select_usage_events" ON usage_events FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_usage_events" ON usage_events;
CREATE POLICY "anon_insert_usage_events" ON usage_events FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_usage_events" ON usage_events;
CREATE POLICY "anon_delete_usage_events" ON usage_events FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_usage_events_created_at ON usage_events(created_at);
CREATE INDEX IF NOT EXISTS idx_usage_events_provider ON usage_events(provider);
