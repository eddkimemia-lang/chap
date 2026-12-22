import { beforeAll, describe, expect, it } from "vitest";
import { createEmailVerificationToken, verifyEmailVerificationToken } from "@/lib/verification-token";

beforeAll(() => {
  process.env.SESSION_SECRET = "test-secret-for-verification-tokens";
});

describe("email verification tokens", () => {
  it("creates a token that verifies for the same user and email", () => {
    const token = createEmailVerificationToken("user_123", "Jane@Example.com");
    expect(verifyEmailVerificationToken(token)).toEqual({ userId: "user_123", email: "jane@example.com" });
  });

  it("rejects tampered tokens", () => {
    const token = createEmailVerificationToken("user_123", "jane@example.com");
    const [payload, sig] = token.split(".");
    const forgedPayload = Buffer.from(JSON.stringify({ uid: "attacker", email: "jane@example.com", exp: Date.now() + 60_000, n: "x", p: "email_verification" })).toString("base64url");
    expect(verifyEmailVerificationToken(`${forgedPayload}.${sig}`)).toBeNull();
    expect(verifyEmailVerificationToken(`${payload}.invalid`)).toBeNull();
    expect(verifyEmailVerificationToken("not-a-token")).toBeNull();
  });

  it("rejects expired tokens", () => {
    const token = createEmailVerificationToken("user_123", "jane@example.com", -1_000);
    expect(verifyEmailVerificationToken(token)).toBeNull();
  });
});
