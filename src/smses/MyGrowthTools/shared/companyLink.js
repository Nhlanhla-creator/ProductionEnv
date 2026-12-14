// Keeps the viewed company in the URL when an investor, catalyst or advisor
// moves between the RAP screens, so they never land on their own empty doc.
export function withCompany(path, effectiveUid, currentUid) {
  if (!effectiveUid || effectiveUid === currentUid) return path;
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}smeId=${encodeURIComponent(effectiveUid)}`;
}
