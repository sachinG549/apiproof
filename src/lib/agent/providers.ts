import Anthropic from "@anthropic-ai/sdk";
import { getConfig } from "@/lib/config";
import { postGemini } from "@/lib/agent/gemini";
import { ProviderError } from "@/lib/errors";
import type { JsonSchema, Operation, ProviderInfo, ProviderKind } from "@/lib/types";
import { boundSchema } from "@/lib/spec/schema";
import { sleep } from "@/lib/util";
import { createScriptedProvider } from "@/lib/agent/scripted";

export type { ProviderKind } from "@/lib/types";

export type ToolCall = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
};

export type GeminiReplayPart = {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { name: string; args: Record<string, unknown> };
};

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | {
      role: "assistant";
      content: string;
      toolCalls?: ToolCall[];
      geminiParts?: GeminiReplayPart[];
      /** Claude content blocks, replayed unchanged so thinking blocks stay valid. */
      anthropicContent?: Anthropic.Beta.BetaContentBlock[];
    }
  | { role: "tool"; toolCallId: string; name: string; content: string };

export type ToolSpec = {
  name: string;
  description: string;
  parameters: JsonSchema;
  operation?: Operation;
};

export type LlmCompletion = {
  content: string;
  toolCalls: ToolCall[];
  promptTokens: number;
  completionTokens: number;
  model: string;
  usedFallback?: boolean;
  geminiParts?: GeminiReplayPart[];
  anthropicContent?: Anthropic.Beta.BetaContentBlock[];
};

export interface LlmProvider {
  id: string;
  label: string;
  model: string;
  kind: ProviderKind;
  source?: ProviderInfo["source"];
  complete(messages: ChatMessage[], tools: ToolSpec[], signal?: AbortSignal): Promise<LlmCompletion>;
}

export type ProviderCatalogEntry = {
  kind: Exclude<ProviderKind, "stub">;
  name: string;
  envKey: string;
  defaultModel: string;
  keyHint: string;
};

export function providerCatalog(): ProviderCatalogEntry[] {
  const config = getConfig();
  return [
    { kind: "anthropic", name: "Anthropic Claude", envKey: "ANTHROPIC_API_KEY", defaultModel: config.anthropicModel, keyHint: "sk-ant-…" },
    { kind: "openai", name: "OpenAI", envKey: "OPENAI_API_KEY", defaultModel: config.openaiModel, keyHint: "sk-…" },
    { kind: "gemini", name: "Google Gemini", envKey: "GEMINI_API_KEY", defaultModel: config.geminiModel, keyHint: "AIza…" },
    { kind: "groq", name: "Groq", envKey: "GROQ_API_KEY", defaultModel: config.groqModel, keyHint: "gsk_…" },
  ];
}

export type WorkspaceKey = { provider: string; apiKey: string; model: string | null };

/**
 * Resolves the models a run uses. A workspace key overrides the platform key for that provider.
 * `selected` limits the set to the provider ids a project chose; empty means every available one.
 */
export function resolveProviders(input: { workspaceKeys?: WorkspaceKey[]; selected?: string[] } = {}): LlmProvider[] {
  const config = getConfig();
  const providers: LlmProvider[] = [];
  for (const entry of providerCatalog()) {
    const own = input.workspaceKeys?.find((key) => key.provider === entry.kind);
    const apiKey = own?.apiKey || process.env[entry.envKey] || "";
    if (!apiKey) continue;
    const model = own?.model || entry.defaultModel;
    const source = own ? "workspace" : "platform";
    providers.push(buildProvider(entry.kind, apiKey, model, source));
  }
  const chosen = input.selected?.length ? providers.filter((provider) => input.selected?.includes(provider.id)) : providers;
  if (!chosen.length && !providers.length && config.allowStub) {
    return [createScriptedProvider({ id: "stub", label: "Scripted agent (development)", failPattern: /\bdelete\b/i })];
  }
  return chosen;
}

export function describeProvider(provider: LlmProvider): ProviderInfo {
  return {
    id: provider.id,
    label: provider.label,
    kind: provider.kind,
    model: provider.model,
    source: provider.source || (provider.kind === "stub" ? "stub" : "platform"),
  };
}

function buildProvider(kind: Exclude<ProviderKind, "stub">, apiKey: string, model: string, source: ProviderInfo["source"]): LlmProvider {
  const config = getConfig();
  if (kind === "anthropic") return new ClaudeProvider(apiKey, model, source);
  if (kind === "gemini") return new GeminiProvider(apiKey, model, config.geminiFallbackModel, source);
  if (kind === "openai") {
    return new OpenAiCompatibleProvider({
      id: "openai",
      kind: "openai",
      name: "OpenAI",
      endpoint: "https://api.openai.com/v1/chat/completions",
      apiKey,
      model,
      source,
      sendTemperature: false,
    });
  }
  return new OpenAiCompatibleProvider({
    id: "groq",
    kind: "groq",
    name: "Groq",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    apiKey,
    model,
    fallbackModel: config.groqFallbackModel,
    source,
    sendTemperature: true,
  });
}

export function providerNotice(providers: { kind: ProviderKind }[]): string | null {
  if (providers.some((provider) => provider.kind === "stub")) {
    return "Development mode: no model key is configured, so a scripted agent ran these tasks. Add a model key in Settings to measure real models.";
  }
  return null;
}

class OpenAiCompatibleProvider implements LlmProvider {
  id: string;
  kind: ProviderKind;
  model: string;
  label: string;
  source: ProviderInfo["source"];
  private readonly name: string;
  private readonly endpoint: string;
  private readonly apiKey: string;
  private readonly fallbackModel?: string;
  private readonly sendTemperature: boolean;
  private usedFallback = false;

  constructor(options: {
    id: string;
    kind: ProviderKind;
    name: string;
    endpoint: string;
    apiKey: string;
    model: string;
    fallbackModel?: string;
    source: ProviderInfo["source"];
    sendTemperature: boolean;
  }) {
    this.id = options.id;
    this.kind = options.kind;
    this.name = options.name;
    this.endpoint = options.endpoint;
    this.apiKey = options.apiKey;
    this.model = options.model;
    this.fallbackModel = options.fallbackModel;
    this.source = options.source;
    this.sendTemperature = options.sendTemperature;
    this.label = `${options.name} · ${options.model}`;
  }

  async complete(messages: ChatMessage[], tools: ToolSpec[], signal?: AbortSignal): Promise<LlmCompletion> {
    try {
      return await this.request(this.model, messages, tools, signal, false);
    } catch (error) {
      if (!this.fallbackModel || !(error instanceof ProviderError) || error.status !== 429) throw error;
      this.usedFallback = true;
      this.model = this.fallbackModel;
      this.label = `${this.name} · ${this.model} (fallback)`;
      const completion = await this.request(this.model, messages, tools, signal, true);
      return { ...completion, usedFallback: true };
    }
  }

  private async request(
    model: string,
    messages: ChatMessage[],
    tools: ToolSpec[],
    signal: AbortSignal | undefined,
    fallback: boolean,
  ): Promise<LlmCompletion> {
    let lastError: ProviderError | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const body: Record<string, unknown> = { model, messages: toOpenAiMessages(messages) };
      if (this.sendTemperature) body.temperature = 0.1;
      if (tools.length) {
        body.tools = tools.map((tool) => ({
          type: "function",
          function: { name: tool.name, description: tool.description, parameters: boundSchema(tool.parameters) },
        }));
        body.tool_choice = "auto";
      }
      const response = await fetch(this.endpoint, {
        method: "POST",
        signal,
        headers: { authorization: `Bearer ${this.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.status === 429) {
        lastError = new ProviderError(`${this.name} rate limit reached.`, 429, await response.text());
        if (attempt < 2 && !fallback) {
          await sleep(500 * 2 ** attempt);
          continue;
        }
        throw lastError;
      }
      if (!response.ok) {
        const text = await response.text();
        throw new ProviderError(providerMessage(this.name, response.status, text), response.status, text);
      }
      const payload = (await response.json()) as OpenAiResponse;
      const message = payload.choices?.[0]?.message;
      return {
        content: message?.content || "",
        toolCalls: (message?.tool_calls || []).map((call) => ({
          id: call.id,
          name: call.function.name,
          arguments: parseArguments(call.function.arguments),
        })),
        promptTokens: payload.usage?.prompt_tokens || 0,
        completionTokens: payload.usage?.completion_tokens || 0,
        model,
        usedFallback: this.usedFallback,
      };
    }
    throw lastError || new ProviderError(`${this.name} did not respond.`, 502);
  }
}

class GeminiProvider implements LlmProvider {
  id = "gemini";
  kind: ProviderKind = "gemini";
  model: string;
  label: string;
  source: ProviderInfo["source"];

  constructor(
    private readonly apiKey: string,
    model: string,
    private readonly fallbackModel: string,
    source: ProviderInfo["source"],
  ) {
    this.model = model;
    this.label = `Gemini · ${model}`;
    this.source = source;
  }

  async complete(messages: ChatMessage[], tools: ToolSpec[], signal?: AbortSignal): Promise<LlmCompletion> {
    const config = getConfig();
    const completion = await postGemini({
      apiKey: this.apiKey,
      model: this.model,
      fallbackModel: this.fallbackModel,
      messages,
      tools,
      signal,
      thinkingLevel: config.geminiThinkingLevel || undefined,
    });
    if (completion.usedFallback) this.label = `Gemini · ${completion.model} (fallback)`;
    return completion;
  }
}

/** Models that accept the server-side refusal fallback chain. */
function supportsServerFallback(model: string): boolean {
  return /^claude-(fable-5|opus-5|sonnet-5-5)/.test(model);
}

class ClaudeProvider implements LlmProvider {
  id = "anthropic";
  kind: ProviderKind = "anthropic";
  model: string;
  label: string;
  source: ProviderInfo["source"];
  private readonly client: Anthropic;

  constructor(apiKey: string, model: string, source: ProviderInfo["source"]) {
    this.client = new Anthropic({ apiKey, maxRetries: 2 });
    this.model = model;
    this.label = `Claude · ${model}`;
    this.source = source;
  }

  async complete(messages: ChatMessage[], tools: ToolSpec[], signal?: AbortSignal): Promise<LlmCompletion> {
    const config = getConfig();
    const system = messages
      .filter((message) => message.role === "system")
      .map((message) => message.content)
      .join("\n\n");
    const params: Anthropic.Beta.MessageCreateParamsNonStreaming = {
      model: this.model,
      max_tokens: 16000,
      system: system || undefined,
      messages: toClaudeMessages(messages),
      ...(tools.length
        ? {
            tools: tools.map((tool) => ({
              name: tool.name,
              description: tool.description,
              input_schema: { ...boundSchema(tool.parameters), type: "object" } as Anthropic.Beta.BetaTool.InputSchema,
            })),
            tool_choice: { type: "auto" as const },
          }
        : {}),
      ...(/haiku-4/.test(this.model) ? {} : { output_config: { effort: config.anthropicEffort } }),
      ...(supportsServerFallback(this.model)
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    };
    let response: Anthropic.Beta.BetaMessage;
    try {
      response = await this.client.beta.messages.create(params, { signal });
    } catch (error) {
      if (error instanceof Anthropic.RateLimitError) throw new ProviderError("Claude rate limit reached.", 429, error.message);
      if (error instanceof Anthropic.AuthenticationError) throw new ProviderError("Anthropic rejected the API key.", 401, error.message);
      if (error instanceof Anthropic.APIError && typeof error.status === "number") {
        throw new ProviderError(providerMessage("Anthropic", error.status, error.message), error.status, error.message);
      }
      throw error;
    }
    if (response.stop_reason === "refusal") {
      throw new ProviderError("Claude declined this request, so the task was not scored.", 422);
    }
    const toolCalls: ToolCall[] = [];
    let text = "";
    for (const block of response.content) {
      if (block.type === "text") text += block.text;
      if (block.type === "tool_use") {
        const input = block.input && typeof block.input === "object" && !Array.isArray(block.input) ? (block.input as Record<string, unknown>) : {};
        toolCalls.push({ id: block.id, name: block.name, arguments: input });
      }
    }
    if (response.model !== this.model) this.label = `Claude · ${response.model} (fallback)`;
    return {
      content: text,
      toolCalls,
      promptTokens: response.usage.input_tokens + (response.usage.cache_read_input_tokens || 0),
      completionTokens: response.usage.output_tokens,
      model: response.model,
      usedFallback: response.model !== this.model,
      anthropicContent: response.content,
    };
  }
}

function toClaudeMessages(messages: ChatMessage[]): Anthropic.Beta.BetaMessageParam[] {
  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const message of messages) {
    if (message.role === "system") continue;
    if (message.role === "user") {
      out.push({ role: "user", content: message.content });
      continue;
    }
    if (message.role === "assistant") {
      if (message.anthropicContent?.length) {
        out.push({ role: "assistant", content: message.anthropicContent as Anthropic.Beta.BetaContentBlockParam[] });
        continue;
      }
      const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
      if (message.content) blocks.push({ type: "text", text: message.content });
      for (const call of message.toolCalls || []) blocks.push({ type: "tool_use", id: call.id, name: call.name, input: call.arguments });
      out.push({ role: "assistant", content: blocks.length ? blocks : "(no output)" });
      continue;
    }
    if (message.role !== "tool") continue;
    const result: Anthropic.Beta.BetaToolResultBlockParam = { type: "tool_result", tool_use_id: message.toolCallId, content: message.content };
    const previous = out[out.length - 1];
    if (previous?.role === "user" && Array.isArray(previous.content) && previous.content.every((block) => block.type === "tool_result")) {
      previous.content.push(result);
    } else {
      out.push({ role: "user", content: [result] });
    }
  }
  return out;
}

function providerMessage(name: string, status: number, body: string): string {
  if (status === 401 || status === 403) return `${name} rejected the API key.`;
  if (status === 429) return `${name} is rate limited right now.`;
  if (status === 503 || status === 529) return `${name} is under high demand right now.`;
  return `${name} returned HTTP ${status}. ${body.slice(0, 180)}`;
}

function parseArguments(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function toOpenAiMessages(messages: ChatMessage[]): unknown[] {
  return messages.map((message) => {
    if (message.role === "tool") return { role: "tool", tool_call_id: message.toolCallId, content: message.content };
    if (message.role === "assistant") {
      return {
        role: "assistant",
        content: message.content || null,
        tool_calls: message.toolCalls?.length
          ? message.toolCalls.map((call) => ({
              id: call.id,
              type: "function",
              function: { name: call.name, arguments: JSON.stringify(call.arguments) },
            }))
          : undefined,
      };
    }
    return { role: message.role, content: message.content };
  });
}

type OpenAiResponse = {
  choices?: { message?: { content?: string; tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};
