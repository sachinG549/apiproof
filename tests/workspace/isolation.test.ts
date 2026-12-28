import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { createUser } from "@/lib/auth/accounts";
import { decryptSecret, encryptSecret } from "@/lib/auth/crypto";
import { createScriptedProvider } from "@/lib/agent/scripted";
import { resolveProviders } from "@/lib/agent/providers";
import { runInWorkspace, runByShareToken, setSharing } from "@/lib/runs/access";
import { createRun } from "@/lib/runs/service";
import {
  authenticateApiToken,
  createApiToken,
  createProject,
  getProject,
  listProviderKeys,
  loadWorkspaceKeys,
  revokeApiToken,
  saveProviderKey,
} from "@/lib/workspace";
import { testContext } from "../helpers/db";

const specText = readFileSync(path.join(process.cwd(), "src/data/templates/petstore.json"), "utf8");

describe("workspace isolation", () => {
  it("never returns another workspace's projects or runs", async () => {
    const { handle, store, userId, workspaceId } = await testContext();
    const other = await createUser(handle, { email: "other@example.com", name: "Other", password: "other long password" });
    const project = await createProject(handle, workspaceId, userId, { name: "Mine", specText, tasks: ["Find pets whose status is available."] }, "free");
    expect(await getProject(handle, other.workspace.id, project.id)).toBeNull();
    const provider = createScriptedProvider({ id: "stub" });
    const run = await createRun({ specText, tasks: project.tasks, workspaceId, projectId: project.id, providers: [provider], store, skipQuota: true });
    expect(await runInWorkspace(handle, run.id, workspaceId)).not.toBeNull();
    expect(await runInWorkspace(handle, run.id, other.workspace.id)).toBeNull();
  });

  it("does not share the run cache across workspaces", async () => {
    const { handle, store, workspaceId } = await testContext();
    const other = await createUser(handle, { email: "second@example.com", name: "Second", password: "second long password" });
    const provider = createScriptedProvider({ id: "stub" });
    const tasks = ["Find pets whose status is available."];
    const first = await createRun({ specText, tasks, workspaceId, providers: [provider], store, skipQuota: true });
    for (const result of await store.listResults(first.id)) await store.saveResult(result.id, { status: "done", passed: true });
    await store.markRun(first.id, "complete");
    const same = await createRun({ specText, tasks, workspaceId, providers: [provider], store, skipQuota: true });
    expect(same).toEqual({ id: first.id, cached: true });
    const elsewhere = await createRun({ specText, tasks, workspaceId: other.workspace.id, providers: [provider], store, skipQuota: true });
    expect(elsewhere.cached).toBe(false);
  });

  it("share links can be created and revoked", async () => {
    const { handle, store, workspaceId } = await testContext();
    const run = await createRun({ specText, tasks: ["Find pets whose status is available."], workspaceId, providers: [createScriptedProvider({})], store, skipQuota: true });
    const token = await setSharing(handle, run.id, workspaceId, true);
    expect(token && token.length).toBeGreaterThan(20);
    expect((await runByShareToken(handle, token!))?.id).toBe(run.id);
    await setSharing(handle, run.id, workspaceId, false);
    expect(await runByShareToken(handle, token!)).toBeNull();
  });
});

describe("plan limits", () => {
  it("refuses runs over the monthly quota", async () => {
    process.env.FREE_MONTHLY_RUNS = "1";
    try {
      const { store, workspaceId } = await testContext();
      const provider = createScriptedProvider({ id: "stub" });
      await createRun({ specText, tasks: ["Find pets whose status is available."], workspaceId, providers: [provider], store });
      await expect(createRun({ specText, tasks: ["List inventory."], workspaceId, providers: [provider], store })).rejects.toThrow(/used all 1 runs/);
    } finally {
      delete process.env.FREE_MONTHLY_RUNS;
    }
  });

  it("refuses projects over the plan limit", async () => {
    const { handle, userId, workspaceId } = await testContext();
    for (let index = 0; index < 3; index += 1) await createProject(handle, workspaceId, userId, { name: `P${index}` }, "free");
    await expect(createProject(handle, workspaceId, userId, { name: "P4" }, "free")).rejects.toThrow(/3 projects/);
  });
});

describe("API tokens", () => {
  it("authenticates by hash and stops working once revoked", async () => {
    const { handle, userId, workspaceId } = await testContext();
    const { token, id } = await createApiToken(handle, workspaceId, userId, "GitHub Actions");
    expect(token.startsWith("apf_")).toBe(true);
    expect((await authenticateApiToken(handle, `Bearer ${token}`)).workspaceId).toBe(workspaceId);
    await expect(authenticateApiToken(handle, "Bearer apf_forged")).rejects.toThrow(/not valid/);
    await expect(authenticateApiToken(handle, null)).rejects.toThrow(/Bearer/);
    await revokeApiToken(handle, workspaceId, id);
    await expect(authenticateApiToken(handle, `Bearer ${token}`)).rejects.toThrow(/revoked/);
  });
});

describe("model keys", () => {
  it("encrypts at rest and overrides the platform key", async () => {
    const { handle, workspaceId } = await testContext();
    const sealed = encryptSecret("sk-ant-test-key-123456");
    expect(sealed).not.toContain("sk-ant");
    expect(decryptSecret(sealed)).toBe("sk-ant-test-key-123456");
    await saveProviderKey(handle, workspaceId, "anthropic", "sk-ant-test-key-123456", "claude-sonnet-5-5");
    const listed = await listProviderKeys(handle, workspaceId);
    expect(listed).toEqual([expect.objectContaining({ provider: "anthropic", last4: "3456", model: "claude-sonnet-5-5" })]);
    expect(JSON.stringify(listed)).not.toContain("sk-ant-test");
    const providers = resolveProviders({ workspaceKeys: await loadWorkspaceKeys(handle, workspaceId) });
    const claude = providers.find((provider) => provider.id === "anthropic");
    expect(claude?.model).toBe("claude-sonnet-5-5");
    expect(claude?.source).toBe("workspace");
    expect(resolveProviders({ workspaceKeys: await loadWorkspaceKeys(handle, workspaceId), selected: ["openai"] }).length).toBe(0);
  });

  it("rejects unknown providers and malformed keys", async () => {
    const { handle, workspaceId } = await testContext();
    await expect(saveProviderKey(handle, workspaceId, "mystery", "sk-1234567890abc", "")).rejects.toThrow(/supported/);
    await expect(saveProviderKey(handle, workspaceId, "openai", "short", "")).rejects.toThrow(/API key/);
  });
});
