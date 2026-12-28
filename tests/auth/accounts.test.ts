import { describe, expect, it } from "vitest";
import {
  authenticate,
  consumeAuthToken,
  createAuthToken,
  createSession,
  createUser,
  deleteAccount,
  deleteOtherSessions,
  primaryMembership,
  setPassword,
  userForSession,
} from "@/lib/auth/accounts";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { safeNext } from "@/lib/auth/session";
import { testContext } from "../helpers/db";

describe("passwords", () => {
  it("hashes with a per-password salt and verifies", async () => {
    const one = await hashPassword("correct horse battery");
    const two = await hashPassword("correct horse battery");
    expect(one).not.toBe(two);
    expect(one.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery", one)).toBe(true);
    expect(await verifyPassword("wrong horse battery", one)).toBe(false);
    expect(await verifyPassword("anything", null)).toBe(false);
  });
});

describe("accounts", () => {
  it("creates a user with an owned workspace and rejects duplicate emails", async () => {
    const { handle, userId, workspaceId } = await testContext("Owner@Example.com");
    const membership = await primaryMembership(handle, userId);
    expect(membership?.workspace.id).toBe(workspaceId);
    expect(membership?.role).toBe("owner");
    await expect(createUser(handle, { email: "owner@example.com", name: "Dup", password: "another long password" })).rejects.toThrow(/already exists/);
  });

  it("enforces password length and email format", async () => {
    const { handle } = await testContext();
    await expect(createUser(handle, { email: "a@b.co", name: "A", password: "short" })).rejects.toThrow(/10 characters/);
    await expect(createUser(handle, { email: "not-an-email", name: "A", password: "long enough password" })).rejects.toThrow(/valid email/);
  });

  it("authenticates with the right password only", async () => {
    const { handle } = await testContext();
    expect((await authenticate(handle, "OWNER@example.com", "correct horse battery")).email).toBe("owner@example.com");
    await expect(authenticate(handle, "owner@example.com", "nope nope nope")).rejects.toThrow(/don't match/);
    await expect(authenticate(handle, "missing@example.com", "correct horse battery")).rejects.toThrow(/don't match/);
  });

  it("stores only a hash of the session token and can revoke other sessions", async () => {
    const { handle, userId } = await testContext();
    const first = await createSession(handle, userId, "agent-1");
    const second = await createSession(handle, userId, "agent-2");
    const found = await userForSession(handle, first.token);
    expect(found?.user.id).toBe(userId);
    expect(found?.sessionId).not.toBe(first.token);
    await deleteOtherSessions(handle, userId, found?.sessionId);
    expect(await userForSession(handle, first.token)).not.toBeNull();
    expect(await userForSession(handle, second.token)).toBeNull();
    expect(await userForSession(handle, "forged")).toBeNull();
  });

  it("uses reset tokens once", async () => {
    const { handle, userId } = await testContext();
    const token = await createAuthToken(handle, userId, "reset", 60_000);
    await expect(consumeAuthToken(handle, token, "verify")).rejects.toThrow(/expired|used/);
    expect(await consumeAuthToken(handle, token, "reset")).toBe(userId);
    await expect(consumeAuthToken(handle, token, "reset")).rejects.toThrow(/expired|used/);
    await setPassword(handle, userId, "a brand new password");
    expect((await authenticate(handle, "owner@example.com", "a brand new password")).id).toBe(userId);
  });

  it("rejects expired reset tokens", async () => {
    const { handle, userId } = await testContext();
    const token = await createAuthToken(handle, userId, "reset", -1);
    await expect(consumeAuthToken(handle, token, "reset")).rejects.toThrow(/expired/);
  });

  it("deletes the account and its solo workspace", async () => {
    const { handle, userId } = await testContext();
    await deleteAccount(handle, userId);
    expect(await primaryMembership(handle, userId)).toBeNull();
    await expect(authenticate(handle, "owner@example.com", "correct horse battery")).rejects.toThrow();
  });
});

describe("safeNext", () => {
  it("only allows same-site paths", () => {
    expect(safeNext("/projects/abc")).toBe("/projects/abc");
    expect(safeNext("https://evil.example")).toBe("/dashboard");
    expect(safeNext("//evil.example")).toBe("/dashboard");
    expect(safeNext("/\\evil.example")).toBe("/dashboard");
    expect(safeNext(undefined)).toBe("/dashboard");
  });
});
