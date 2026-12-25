import axios from 'axios'
import { name as packageName } from '../../../package.json'
import { svConfig } from '../../config'
import { pluginManager } from '../../routes/PluginManager'

// A separate app on its own page, never loaded as a plugin.
export const LEGACY_NAITS = 'naits'
export const legacyNaitsUrl = () => `${window.location.origin}/naits/index.html`

// The user's modules, named in the session's language. perun.pluginCardsPayload in localStorage, else
// window.localPluginCardsUrl or perun.pluginCardsUrl, else the backend.
export const fetchModules = (svSession) => {
  const localPayload = localStorage.getItem('perun.pluginCardsPayload')
  if (localPayload) {
    try {
      const parsed = JSON.parse(localPayload)
      const payloadData = Array.isArray(parsed) ? parsed : parsed?.data
      if (Array.isArray(payloadData)) {
        return Promise.resolve({
          data: {
            type: 'SUCCESS',
            title: 'Loaded plugins from localStorage',
            message: 'Loaded plugins from localStorage',
            label_code: null,
            data: payloadData
          }
        })
      }
    } catch (e) {
      console.error('Invalid local plugin payload in localStorage key perun.pluginCardsPayload', e)
    }
  }

  const localUrl = window.localPluginCardsUrl || localStorage.getItem('perun.pluginCardsUrl')
  if (localUrl) {
    return axios.get(localUrl)
  }

  return axios.get(`${svConfig.restSvcBaseUrl}${svConfig.triglavRestVerbs.GET_CONFIGURATION_MODULE_DB}${svSession}`)
}

export const storeModules = (modules) => localStorage.setItem('bundleStorage', JSON.stringify(modules))

// In the server's order, as last stored.
export const storedModules = () => JSON.parse(localStorage.getItem('bundleStorage')) || []

export const isRoutable = (id) => pluginManager.getRegistry()[id]?.routes?.length > 0

// perun-core's routes are its own, so it is not in the registry.
export const hasScreen = (id) => id === packageName || id === LEGACY_NAITS || isRoutable(id)

export const menuModules = () => storedModules().filter(el => !el.cardHidden && hasScreen(el.id))
