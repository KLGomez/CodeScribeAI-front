import axios, { type InternalAxiosRequestConfig } from 'axios'
import { COLD_START_MESSAGE, useServerWakeStore } from './serverWakeStore'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const COLD_START_BACKOFF_MS = [3000, 6000]

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _coldStartRetryCount?: number
}

function isColdStartRetryableError(error: any): boolean {
  if (axios.isCancel(error) || error?.code === 'ERR_CANCELED') {
    return false
  }
  const status = error?.response?.status
  const errorCode = error?.response?.data?.errorCode || error?.response?.data?.code

  if (status === 502) return true
  if (status === 503 && errorCode !== 'SERVICE_PAUSED') return true
  if (!error?.response) return true

  return false
}

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 65_000,
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT on every request
api.interceptors.request.use((config) => {
  try {
    const stored = localStorage.getItem('codescribe-auth')
    const token = stored ? JSON.parse(stored)?.state?.token : null
    if (token) config.headers.Authorization = `Bearer ${token}`
  } catch {
    // ignore parse errors
  }
  return config
})

// Cold-start retry (502/503 sin SERVICE_PAUSED, timeout o error de red) + auto-logout on 401
api.interceptors.response.use(
  (res) => {
    if (useServerWakeStore.getState().isWakingUp) {
      useServerWakeStore.getState().setWakingUp(false)
    }
    return res
  },
  async (error) => {
    const config = error?.config as RetryableRequestConfig | undefined
    const retryCount = config?._coldStartRetryCount ?? 0

    if (
      config &&
      config.method === 'get' &&
      !config.signal?.aborted &&
      isColdStartRetryableError(error) &&
      retryCount < COLD_START_BACKOFF_MS.length
    ) {
      config._coldStartRetryCount = retryCount + 1
      useServerWakeStore.getState().setWakingUp(true, COLD_START_MESSAGE)
      const delayMs = COLD_START_BACKOFF_MS[retryCount]
      await new Promise((resolve) => setTimeout(resolve, delayMs))
      return api.request(config)
    }

    if (useServerWakeStore.getState().isWakingUp) {
      useServerWakeStore.getState().setWakingUp(false)
    }

    if (error?.response?.status === 401) {
      localStorage.removeItem('codescribe-auth')
      window.location.href = '/'
    }
    return Promise.reject(error)
  },
)

export default api
