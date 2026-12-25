import { useSyncExternalStore } from 'react'

// Off unless the deployment's assets set window.moduleHome ({ title, subtitle: { 'en-US': ... } }) in
// js/scripts.js. That script can land after the first render, so it also dispatches `modulehome`.
const subscribe = (notify) => {
  window.addEventListener('modulehome', notify)
  return () => window.removeEventListener('modulehome', notify)
}

export const useModuleHome = () => useSyncExternalStore(subscribe, () => window.moduleHome)
