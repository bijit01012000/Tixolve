import Keycloak from 'keycloak-js'

const keycloak = new Keycloak({
  url:      import.meta.env.VITE_KEYCLOAK_URL  ?? 'http://localhost:8180',
  realm:    import.meta.env.VITE_KEYCLOAK_REALM ?? 'tixolve',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT ?? 'tixolve-frontend',
})

export default keycloak
