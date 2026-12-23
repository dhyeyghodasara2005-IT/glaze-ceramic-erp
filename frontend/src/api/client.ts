import axios from 'axios'

// Small wrapper around localStorage. Reads/writes can fail (private mode, blocked storage),
// so every access is in try/catch and the app keeps working without it.
function storage(key: string) {
  return {
    get(): string | null {
      try {
        return localStorage.getItem(key)
      } catch {
        return null
      }
    },
    set(value: string | null) {
      try {
        if (value === null) localStorage.removeItem(key)
        else localStorage.setItem(key, value)
      } catch {
        /* ignore */
      }
    },
  }
}

export const tokenStore = storage('erp.token')
export const plantStore = storage('erp.plantId')
export const languageStore = storage('erp.language')
export const sidenavStore = storage('erp.sidenav')

/**
 * The one HTTP client the whole app uses.
 * baseURL '/api' -> in development Vite forwards it to Spring Boot on :8080 (see vite.config.ts).
 */
export const api = axios.create({ baseURL: '/api' })

// Before every request: attach the login token.
api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// After every response: if the server says 401 (token expired / user deactivated), log out.
let onUnauthorized: () => void = () => {}
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginCall = error.config?.url?.endsWith('/auth/login')
    if (error.response?.status === 401 && !isLoginCall) onUnauthorized()
    return Promise.reject(error)
  },
)

// ---- the requests nearly every screen makes ----

export async function getJson<T>(url: string, params?: object | null): Promise<T> {
  return (await api.get<T>(url, params ? { params } : undefined)).data
}

/** Saves a form: PUT to change the record with this id, POST to make a new one. */
export async function saveRecord<T>(path: string, { id, body }: { id?: number; body: unknown }): Promise<T> {
  return (id ? await api.put<T>(`${path}/${id}`, body) : await api.post<T>(path, body)).data
}

/** Cancels a record that counts, with the reason. It stays for the record. */
export async function cancelRecord<T>(path: string, { id, reason }: { id: number; reason: string }): Promise<T> {
  return (await api.post<T>(`${path}/${id}/cancel`, { reason })).data
}
