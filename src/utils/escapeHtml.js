/** Escapes text before simple markdown is turned into HTML, so AI or user text can never inject markup. */
export const escapeHtml = (text = "") =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")

export default escapeHtml
