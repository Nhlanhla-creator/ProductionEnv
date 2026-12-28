/**
 * A table that doesn't fit its space becomes cards: each row's heading, then every value with its label.
 * It goes by the space the table has, not the screen, so an open menu counts. Wrap the table in `prism-fit` (cards under 1000 px),
 * adding `prism-fit-wide` (under 1180 px) or `prism-fit-widest` (under 1500 px) for a table that needs more; give the table `prism-cards` and each cell but the heading a `data-label`.
 */
const cards = `
  .prism-cards { font-size: 0.85rem; }
  .prism-cards, .prism-cards tbody { display: block; }
  .prism-cards tbody { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 12px; padding: 12px; }
  .prism-cards thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .prism-cards tr { display: block; min-width: 0; padding: 14px; border: 1px solid var(--wl-border, #E4E4E4); border-radius: 10px; background: var(--wl-surface, #FFFFFF); }
  .prism-cards tr:has(td[colspan]) { grid-column: 1 / -1; }
  .prism-cards td { display: grid; grid-template-columns: minmax(90px, 40%) minmax(0, 1fr); column-gap: 16px; align-content: center; min-height: 36px; padding: 4px 0 !important; width: auto !important; min-width: 0 !important; max-width: none !important; text-align: right !important; white-space: normal !important; overflow-wrap: anywhere; }
  .prism-cards td::before { content: attr(data-label); grid-row: 1 / span 4; align-self: center; text-align: left; font-size: 0.82rem; font-weight: 400; color: var(--wl-text-muted, #6D4C41); }
  .prism-cards td[data-label] > * { grid-column: 2; justify-self: end; max-width: 100%; }
  .prism-cards td[data-label] > div { justify-content: flex-end !important; flex-wrap: wrap; }
  .prism-cards td[data-label] * { white-space: normal !important; }
  .prism-cards td:not([data-label]) { display: block; text-align: left !important; padding-bottom: 8px !important; }
  .prism-cards td:not([data-label])::before { content: none; }
  .prism-cards button { min-height: 44px; }
`

export const CARD_CSS = `
.prism-fit { container: prism-fit / inline-size; }
@container prism-fit (max-width: 999px) {${cards}}
.prism-fit-wide { container-name: prism-fit-wide; }
@container prism-fit-wide (max-width: 1179px) {${cards}}
.prism-fit-widest { container-name: prism-fit-widest; }
@container prism-fit-widest (max-width: 1499px) {${cards}}
@media (max-width: 640px) {
  .prism-page select { max-width: 100%; }
  .prism-page { padding: 16px 12px !important; }
  .prism-form-row { grid-template-columns: minmax(0, 1fr) !important; }
}
`
