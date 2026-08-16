import axios from 'axios'
import keycloak from './keycloak'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8080',
  timeout: 15_000,
})

api.interceptors.request.use(async (config) => {
  if (keycloak.authenticated) {
    // Refresh token if it expires in the next 30 seconds
    await keycloak.updateToken(30).catch(() => keycloak.login())
    config.headers.Authorization = `Bearer ${keycloak.token}`
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) keycloak.login()
    return Promise.reject(err)
  },
)

export default api
