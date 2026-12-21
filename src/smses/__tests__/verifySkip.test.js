import { canSkipEmailVerification } from "../verifySkip";

describe("canSkipEmailVerification", () => {
  it("allows the shortcut on the .biz test site and local machines", () => {
    expect(canSkipEmailVerification("bigmarketplace.biz")).toBe(true);
    expect(canSkipEmailVerification("www.bigmarketplace.biz")).toBe(true);
    expect(canSkipEmailVerification("WWW.BIGMARKETPLACE.BIZ")).toBe(true);
    expect(canSkipEmailVerification("localhost")).toBe(true);
  });

  it("requires the real email link everywhere else", () => {
    expect(canSkipEmailVerification("bigmarketplace.africa")).toBe(false);
    expect(canSkipEmailVerification("www.bigmarketplace.africa")).toBe(false);
    expect(canSkipEmailVerification("bigmarketplace.biz.evil.com")).toBe(false);
    expect(canSkipEmailVerification("preview-abc.vercel.app")).toBe(false);
    expect(canSkipEmailVerification("")).toBe(false);
    expect(canSkipEmailVerification(undefined)).toBe(false);
  });
});
