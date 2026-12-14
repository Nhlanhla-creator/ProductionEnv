/* Terms acceptance switch (agreed 14 Dec 2026).
   BIG's terms page is not published yet. Until legal publishes it at TERMS_URL and this is set to true,
   the profile does not show or require the terms tick-box. Existing ticks are kept either way. */
export const TERMS_URL = "/terms-and-conditions"
export const TERMS_PUBLISHED = false
export const termsOk = (dc) => !TERMS_PUBLISHED || dc?.termsConditions === true
