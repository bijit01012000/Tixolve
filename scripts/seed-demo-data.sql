-- =============================================================================
-- seed-demo-data.sql — realistic demo tickets for interviews/screenshots
--
-- Usage:
--   docker exec -i tixolve-postgres psql -U tixolve -d ticket_db < scripts/seed-demo-data.sql
--
-- The scripts/reseed-demo-data.sh wrapper wipes existing ticket data first
-- (load-test k6 runs leave hundreds of junk rows otherwise).
-- Idempotence: safe to re-run; deletes all rows for the demo tenant first.
-- =============================================================================

DELETE FROM ticket_events WHERE ticket_id IN (SELECT id FROM tickets WHERE tenant_id = 'tenant-default');
DELETE FROM outbox_events;
DELETE FROM tickets WHERE tenant_id = 'tenant-default';

INSERT INTO tickets (tenant_id, creator_id, assignee_id, subject, description, status, priority, created_at, updated_at) VALUES
('tenant-default', '00000000-0000-4000-8000-000000000003', NULL, 'Cannot upload PDF larger than 10MB to knowledge base', 'Upload fails with a generic error when the PDF exceeds ~10MB. Console shows a 413 from the gateway. Need clarity on the documented size limit.', 'OPEN', 'HIGH', now() - interval '2 days', now() - interval '2 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', NULL, 'Citations show wrong page numbers occasionally', 'In AI chat, expanding a citation sometimes shows page 1 while the referenced content is clearly from a later page.', 'OPEN', 'MEDIUM', now() - interval '3 days', now() - interval '3 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', NULL, 'Feature request: export conversation as Markdown', 'Would love to export an AI conversation including citations for archiving.', 'OPEN', 'LOW', now() - interval '5 days', now() - interval '5 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', NULL, 'Escalated: AI cannot answer questions about Q3 pricing', 'The assistant says it does not have enough information about the new Q3 pricing tiers even though the pricing doc was uploaded.', 'ESCALATED', 'HIGH', now() - interval '1 day', now() - interval '6 hours'),
('tenant-default', '00000000-0000-4000-8000-000000000003', NULL, 'Login loop after password change', 'After changing my Keycloak password, the SPA keeps redirecting to login. Cleared cookies, same behavior. Starts after token refresh fails.', 'OPEN', 'URGENT', now() - interval '8 hours', now() - interval '8 hours'),
('tenant-default', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'Search misses exact product code TIX-4400', 'Keyword search for TIX-4400 returns nothing, but the term exists in the uploaded spec sheet.', 'IN_PROGRESS', 'HIGH', now() - interval '4 days', now() - interval '1 day'),
('tenant-default', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'Document list pagination breaks after deleting last item on page', 'Deleting the only document on page 3 leaves an empty page 3 instead of moving back.', 'IN_PROGRESS', 'LOW', now() - interval '6 days', now() - interval '2 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'Notifications arrive twice for one status change', 'Two identical notifications for a single ticket status change. Suspect at-least-once redelivery without dedupe.', 'IN_PROGRESS', 'MEDIUM', now() - interval '7 days', now() - interval '3 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Ingestion stuck in PROCESSING for large scanned PDF', 'A 60-page scanned PDF has been in PROCESSING for 30 minutes. Other documents ingest fine.', 'RESOLVED', 'HIGH', now() - interval '9 days', now() - interval '8 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Dark mode contrast on status badges', 'Escalated badge text is hard to read in dark mode.', 'RESOLVED', 'LOW', now() - interval '10 days', now() - interval '9 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Chat streaming stops mid-answer', 'Token stream froze halfway through a long answer; had to reload. Happened twice today.', 'RESOLVED', 'URGENT', now() - interval '12 days', now() - interval '11 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'Add ability to re-run failed ingestion jobs', 'Failed ingestion jobs cannot be retried without re-uploading the whole file.', 'RESOLVED', 'MEDIUM', now() - interval '14 days', now() - interval '12 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'Clarify retention policy for closed tickets', 'Asked in onboarding: how long are closed tickets kept? Need a written policy.', 'CLOSED', 'LOW', now() - interval '20 days', now() - interval '18 days'),
('tenant-default', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Initial rollout feedback and access questions', 'Collected feedback from the pilot team; resolved via walkthrough.', 'CLOSED', 'MEDIUM', now() - interval '25 days', now() - interval '22 days');

-- Audit timeline matching each ticket's status, so the detail page has history.
INSERT INTO ticket_events (ticket_id, event_type, changed_by, old_value, new_value, occurred_at)
SELECT id, 'CREATED', creator_id, NULL, 'OPEN', created_at
FROM tickets WHERE tenant_id = 'tenant-default'
UNION ALL
SELECT id, 'ASSIGNED', '00000000-0000-4000-8000-000000000001', NULL, assignee_id, created_at + (updated_at - created_at) * 0.3
FROM tickets WHERE tenant_id = 'tenant-default' AND assignee_id IS NOT NULL
UNION ALL
SELECT id, 'STATUS_CHANGED', COALESCE(assignee_id, '00000000-0000-4000-8000-000000000002'), 'OPEN',
       CASE WHEN status = 'ESCALATED' THEN 'ESCALATED' ELSE 'IN_PROGRESS' END,
       created_at + (updated_at - created_at) * 0.4
FROM tickets WHERE tenant_id = 'tenant-default' AND status <> 'OPEN'
UNION ALL
SELECT id, 'STATUS_CHANGED', assignee_id, 'IN_PROGRESS', 'RESOLVED', created_at + (updated_at - created_at) * 0.8
FROM tickets WHERE tenant_id = 'tenant-default' AND status IN ('RESOLVED', 'CLOSED')
UNION ALL
SELECT id, 'STATUS_CHANGED', assignee_id, 'RESOLVED', 'CLOSED', updated_at
FROM tickets WHERE tenant_id = 'tenant-default' AND status = 'CLOSED';
