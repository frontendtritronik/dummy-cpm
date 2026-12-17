import axios from 'axios'
import { env } from '@/app/env'

// Login, send, and verify are public endpoints. Keep them isolated from the
// protected client so they never inherit a stale session or challenge token.
export const publicAuthClient = axios.create({
  baseURL: env.VITE_API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: false,
})
