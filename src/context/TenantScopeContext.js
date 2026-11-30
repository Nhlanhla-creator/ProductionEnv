import { createContext, useContext } from "react"

/**
 * Neutral tenant-scope hook so shared modules (e.g. Procurement) never import
 * from `src/whitelabel/`. Defaults to `{ isWhiteLabel: false }` on the main
 * BIG Marketplace platform.
 */
export const TenantScopeContext = createContext({ isWhiteLabel: false })

export const useTenantScope = () => useContext(TenantScopeContext)
