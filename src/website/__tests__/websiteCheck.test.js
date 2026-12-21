/** @jest-environment node */
const { isPrivateIp } = require("../../../backend/routes/websiteCheck");

test("the website check never reaches private or local networks", () => {
  ["127.0.0.1", "10.1.2.3", "192.168.0.10", "172.20.1.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "::ffff:127.0.0.1"].forEach((ip) => expect(isPrivateIp(ip)).toBe(true));
  ["8.8.8.8", "41.185.8.1", "2001:4860:4860::8888"].forEach((ip) => expect(isPrivateIp(ip)).toBe(false));
});
