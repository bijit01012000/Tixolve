-- Profiles for the three demo accounts (IDs match keycloak/realm-export.json).
-- auth-service normally creates these on first login; seeding them lets agents
-- see names and assign tickets before everyone has signed in once.
INSERT INTO users (keycloak_id, tenant_id, email, display_name) VALUES
('00000000-0000-4000-8000-000000000001', 'tenant-default', 'admin@tixolve.local', 'Admin User'),
('00000000-0000-4000-8000-000000000002', 'tenant-default', 'agent@tixolve.local', 'Support Agent'),
('00000000-0000-4000-8000-000000000003', 'tenant-default', 'user@tixolve.local',  'Test User')
ON CONFLICT DO NOTHING;
