import http from 'k6/http';
import { check } from 'k6';

// Resource Owner Password Credentials grant against Keycloak — dev-only
// shortcut, matches directAccessGrantsEnabled: true on the tixolve-spa
// client (see keycloak/realm-export.json and docs/BUILD_LOG.md Phase 1).
// A real client (the SPA) uses Authorization Code + PKCE instead; k6 has no
// browser to run that flow, so ROPC is the pragmatic choice here.
export function getAccessToken() {
  const keycloakUrl = __ENV.KEYCLOAK_URL || 'http://localhost:8180';
  const realm = __ENV.KEYCLOAK_REALM || 'tixolve';
  const clientId = __ENV.KEYCLOAK_CLIENT || 'tixolve-spa';
  const username = __ENV.TEST_USERNAME || 'user@tixolve.local';
  const password = __ENV.TEST_PASSWORD || 'User@123';

  const res = http.post(
    `${keycloakUrl}/realms/${realm}/protocol/openid-connect/token`,
    {
      grant_type: 'password',
      client_id: clientId,
      username,
      password,
    },
    { tags: { name: 'keycloak_token' } },
  );

  check(res, { 'obtained access token': (r) => r.status === 200 && r.json('access_token') });

  if (res.status !== 200) {
    throw new Error(`Keycloak token request failed: ${res.status} ${res.body}`);
  }

  return res.json('access_token');
}

export function authHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}
