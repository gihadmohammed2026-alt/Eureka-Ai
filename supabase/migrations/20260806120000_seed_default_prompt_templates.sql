-- Seeds the default prompt templates that used to live in the static
-- WORKSPACE_SKILLS list, now that templates are the single place for
-- reusable prompt starters.
INSERT INTO prompt_templates (id, title, body, category)
VALUES
  ('a1a10001-0000-4000-8000-000000000001', 'Research brief', E'Research this topic and create an executive brief with current evidence, key findings, risks, limitations, and recommended next steps:\n\n', 'Research'),
  ('a1a10001-0000-4000-8000-000000000002', 'Product comparison', E'Compare these products using capabilities, pricing, implementation effort, risks, and best-fit use cases. End with a recommendation:\n\n', 'Strategy'),
  ('a1a10001-0000-4000-8000-000000000003', 'Code review', E'Review the following code. Prioritize correctness bugs, security risks, regressions, performance issues, and missing tests. Include concrete fixes:\n\n', 'Engineering'),
  ('a1a10001-0000-4000-8000-000000000004', 'Data analysis', E'Analyze the attached data. Explain data quality, important patterns, anomalies, metrics, and actionable conclusions. Use tables where useful.\n\n', 'Analysis'),
  ('a1a10001-0000-4000-8000-000000000005', 'Professional report', E'Turn the following material into a professional report with an executive summary, findings, analysis, recommendations, and next steps:\n\n', 'Writing'),
  ('a1a10001-0000-4000-8000-000000000006', 'Smart summary', E'Summarize the following content. Separate key points, decisions, supporting evidence, risks, open questions, and action items:\n\n', 'Productivity')
ON CONFLICT (id) DO NOTHING;
