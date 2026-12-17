import axios, { type InternalAxiosRequestConfig } from 'axios'
import { env } from '@/app/env'

export interface ApiAuthAccess {
  getToken: () => string | null
  refreshSession?: () => Promise<string | null>
  expire: () => void
}

interface RetryableAxiosRequestConfig extends InternalAxiosRequestConfig {
  _authRetried?: boolean
}

let authAccess: ApiAuthAccess | undefined

export const configureApiAuthAccess = (access: ApiAuthAccess) => {
  authAccess = access
}

export const apiClient = axios.create({
  baseURL: env.VITE_API_URL || 'http://localhost:3000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  // Only send cookies automatically if using the cookie strategy
  withCredentials: env.VITE_AUTH_STRATEGY === 'cookie',
})

// Conditionally inject the token if we are using the JWT strategy
apiClient.interceptors.request.use((config) => {
  if (env.VITE_AUTH_STRATEGY === 'jwt') {
    const token = authAccess?.getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

function toRejectionError(error: unknown): Error {
  if (error instanceof Error) {
    return error
  }
  return new Error(
    typeof error === 'string' && error ? error : 'Request failed',
    { cause: error },
  )
}

apiClient.interceptors.response.use(
  (response) => {
    return response.data
  },
  async (error) => {
    const requestConfig = error.config as
      RetryableAxiosRequestConfig | undefined

    if (
      error.response?.status === 401 &&
      env.VITE_AUTH_STRATEGY === 'jwt' &&
      authAccess?.refreshSession &&
      requestConfig &&
      !requestConfig._authRetried
    ) {
      requestConfig._authRetried = true
      const nextToken = await authAccess.refreshSession()
      if (nextToken) {
        requestConfig.headers.Authorization = `Bearer ${nextToken}`
        return apiClient.request(requestConfig)
      }
      throw toRejectionError(error)
    }

    if (error.response?.status === 401) {
      authAccess?.expire()
    }
    throw toRejectionError(error)
  },
)
