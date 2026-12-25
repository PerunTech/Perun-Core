import { name as packageName } from '../../../package.json'
import { pluginManager } from '../../routes/PluginManager'

// A separate app on its own page, never loaded as a plugin.
export const LEGACY_NAITS = 'naits'
export const legacyNaitsUrl = () => `${window.location.origin}/naits/index.html`

// The user's modules in the server's order, as ModuleMenu last stored them.
export const storedModules = () => JSON.parse(localStorage.getItem('bundleStorage')) || []

export const isRoutable = (id) => pluginManager.getRegistry()[id]?.routes?.length > 0

// perun-core's routes are its own, so it is not in the registry.
export const hasScreen = (id) => id === packageName || id === LEGACY_NAITS || isRoutable(id)

export const menuModules = () => storedModules().filter(el => !el.cardHidden && hasScreen(el.id))
