-- Stores reusable prompt templates that users can insert into the chat input.
CREATE TABLE IF NOT EXISTS prompt_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE prompt_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_prompt_templates" ON prompt_templates;
CREATE POLICY "anon_select_prompt_templates" ON prompt_templates FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_prompt_templates" ON prompt_templates;
CREATE POLICY "anon_insert_prompt_templates" ON prompt_templates FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_prompt_templates" ON prompt_templates;
CREATE POLICY "anon_update_prompt_templates" ON prompt_templates FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_prompt_templates" ON prompt_templates;
CREATE POLICY "anon_delete_prompt_templates" ON prompt_templates FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_prompt_templates_category ON prompt_templates(category);
