// "I've verified my email" may skip the real email link only on the test site
// (bigmarketplace.biz) and on a developer's own machine, so test accounts with
// made-up emails can be created. Everywhere else (bigmarketplace.africa,
// Vercel previews) the member must open the link in their inbox before the
// account is activated.
const TEST_HOSTS = ["bigmarketplace.biz", "www.bigmarketplace.biz", "localhost", "127.0.0.1"];

export const canSkipEmailVerification = (hostname) =>
  TEST_HOSTS.includes(String(hostname || "").toLowerCase());
