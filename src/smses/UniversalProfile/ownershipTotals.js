/**
 * Ownership as percentages of the whole company, never per person. Worked out as supplier matching does, so matches don't change.
 * null when no shareholding is recorded: 0% black-owned and "not given" are different answers.
 */
const TESTS = {
  blackOwnership: (s) => String(s?.race || "").toLowerCase() === "black",
  womenOwnership: (s) => String(s?.gender || "").toLowerCase() === "female",
  youthOwnership: (s) => s?.isYouth === true,
  disabilityOwnership: (s) => s?.isDisabled === true,
}

export function calculateOwnership(ownershipManagement) {
  const holders = Array.isArray(ownershipManagement?.shareholders) ? ownershipManagement.shareholders : []
  const share = (s) => Number.parseInt(s?.shareholding || "0", 10) || 0
  const total = holders.reduce((sum, s) => sum + share(s), 0)
  if (total <= 0) return null
  return Object.fromEntries(Object.entries(TESTS).map(([k, test]) => [k, Math.round((holders.filter(test).reduce((sum, s) => sum + share(s), 0) / total) * 1000) / 10]))
}
