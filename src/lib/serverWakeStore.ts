import { create } from 'zustand'

export const COLD_START_MESSAGE =
  'Despertando el servidor gratuito… puede demorar hasta 60 segundos'

interface ServerWakeState {
  isWakingUp: boolean
  wakeMessage: string | null
  setWakingUp: (isWakingUp: boolean, message?: string | null) => void
}

export const useServerWakeStore = create<ServerWakeState>((set) => ({
  isWakingUp: false,
  wakeMessage: null,
  setWakingUp: (isWakingUp, message = null) =>
    set({
      isWakingUp,
      wakeMessage: isWakingUp ? message || COLD_START_MESSAGE : null,
    }),
}))
