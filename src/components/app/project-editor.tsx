"use client";

import { CheckCircle2, ChevronRight, FileCode2, Globe, Link2, Loader2, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/cn";

type Preview = {
  title: string;
  version: string;
  openapi: string;
  operationCount: number;
  willTrim: boolean;
  maxOperations: number;
  convertedFrom: string | null;
  warnings: string[];
  lintCount: number;
  operations: { method: string; path: string; summary: string }[];
  specText: string;
};

export type EditorTemplate = { slug: string; name: string; description: string; tasks: string[] };
export type EditorModel = { kind: string; name: string; model: string | null; available: boolean };

export type ProjectDraft = {
  id?: string;
  name: string;
  description: string;
  specUrl: string | null;
  specText: string | null;
  tasks: string[];
  models: string[];
  threshold: number;
};

type Source = "example" | "url" | "upload" | "paste";

const METHOD_TONE: Record<string, string> = {
  GET: "text-pass",
  POST: "text-brand-ink",
  PUT: "text-warn",
  PATCH: "text-warn",
  DELETE: "text-fail",
};

export function ProjectEditor({
  mode,
  initial,
  templates,
  models,
  maxTasks,
}: {
  mode: "create" | "edit";
  initial: ProjectDraft;
  templates: EditorTemplate[];
  models: EditorModel[];
  maxTasks: number;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<ProjectDraft>(initial);
  const [source, setSource] = useState<Source>(initial.specUrl ? "url" : initial.specText ? "paste" : "example");
  const [url, setUrl] = useState(initial.specUrl || "");
  const [pasted, setPasted] = useState(initial.specUrl ? "" : initial.specText || "");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [template, setTemplate] = useState<string | null>(null);
  const tasks = useMemo(() => draft.tasks.map((task) => task.trim()).filter(Boolean), [draft.tasks]);
  const hasSpec = Boolean(draft.specText || draft.specUrl);
  const availableModels = models.filter((model) => model.available);

  const update = (patch: Partial<ProjectDraft>) => setDraft((current) => ({ ...current, ...patch }));

  async function call<T>(label: string, input: RequestInfo, init?: RequestInit): Promise<T | null> {
    setBusy(label);
    setError(null);
    try {
      const response = await fetch(input, { ...init, headers: { "content-type": "application/json", ...(init?.headers || {}) } });
      const body = (await response.json().catch(() => ({}))) as T & { error?: string };
      if (!response.ok) {
        setError(body.error || `Request failed with HTTP ${response.status}.`);
        return null;
      }
      return body;
    } catch {
      setError("Couldn't reach APIProof. Check your connection and try again.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function validate(payload: { text?: string; url?: string }, keepUrl: boolean) {
    const result = await call<Preview>("Reading the spec", "/api/specs/parse", { method: "POST", body: JSON.stringify(payload) });
    if (!result) return false;
    setPreview(result);
    update({
      specText: result.specText,
      specUrl: keepUrl ? payload.url || null : null,
      name: draft.name || result.title,
    });
    return true;
  }

  async function applyTemplate(slug: string) {
    const typedName = draft.name.trim() && draft.name !== preview?.title && !templates.some((item) => item.name === draft.name) ? draft.name : "";
    const typedTasks = draft.tasks.some((task) => task.trim()) && !templates.some((item) => item.tasks.join() === draft.tasks.join());
    const result = await call<{ name: string; specText: string; tasks: string[] }>("Loading example", `/api/templates/${slug}`);
    if (!result) return;
    setTemplate(slug);
    const ok = await validate({ text: result.specText }, false);
    if (ok) {
      setDraft((current) => ({
        ...current,
        name: typedName || result.name,
        tasks: typedTasks ? current.tasks : result.tasks,
      }));
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 1_500_000) {
      setError("That file is over the 1.5 MB limit.");
      return;
    }
    await validate({ text: await file.text() }, false);
  }

  async function suggest() {
    if (!draft.specText) {
      setError("Add a spec first. Suggestions are built from its operations.");
      return;
    }
    const result = await call<{ tasks: string[]; source: string }>("Suggesting tasks", "/api/tasks/suggest", {
      method: "POST",
      body: JSON.stringify({ specText: draft.specText }),
    });
    if (!result) return;
    const existing = draft.tasks.filter((task) => task.trim());
    const merged = [...existing, ...result.tasks.filter((task) => !existing.includes(task))].slice(0, maxTasks);
    update({ tasks: merged });
    setNotice(result.source === "model" ? "Suggestions written by a model from your operations. Edit them to match real user requests." : "Suggestions built from your operations. Edit them to match real user requests.");
  }

  function payload() {
    return {
      name: draft.name,
      description: draft.description,
      specUrl: draft.specUrl,
      specText: draft.specText,
      tasks,
      models: draft.models,
      threshold: draft.threshold,
    };
  }

  async function save(runAfter: boolean) {
    if (!draft.name.trim()) return setError("Give the project a name.");
    if (!hasSpec) return setError("Add a spec before saving.");
    if (!tasks.length) return setError("Add at least one task.");
    let id = draft.id;
    if (mode === "create") {
      const created = await call<{ id: string }>("Creating project", "/api/projects", { method: "POST", body: JSON.stringify(payload()) });
      if (!created) return;
      id = created.id;
    } else {
      const saved = await call<{ id: string }>("Saving", `/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(payload()) });
      if (!saved) return;
    }
    if (runAfter && id) {
      const run = await call<{ id: string }>("Starting run", `/api/projects/${id}/runs`, { method: "POST" });
      if (run) {
        router.push(`/projects/${id}/runs/${run.id}`);
        return;
      }
      router.push(`/projects/${id}`);
      return;
    }
    router.push(`/projects/${id}`);
    router.refresh();
  }

  const sources: { id: Source; label: string; icon: typeof Globe }[] = [
    { id: "example", label: "Example", icon: Sparkles },
    { id: "url", label: "URL", icon: Link2 },
    { id: "upload", label: "Upload", icon: Upload },
    { id: "paste", label: "Paste", icon: FileCode2 },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-6">
        <Card>
          <CardHeader title="1. Spec" description="OpenAPI 3.x in JSON or YAML. Swagger 2.0 is converted. Agents only ever call a mock built from it." />
          <CardBody className="space-y-4">
            <div className="inline-flex rounded-lg border border-line bg-subtle p-0.5" role="tablist">
              {sources.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={source === item.id}
                  onClick={() => setSource(item.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                    source === item.id ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg",
                  )}
                >
                  <item.icon className="size-3.5" aria-hidden />
                  {item.label}
                </button>
              ))}
            </div>

            {source === "example" ? (
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {templates.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => applyTemplate(item.slug)}
                    className={cn(
                      "rounded-lg border px-3 py-2.5 text-left transition-colors disabled:opacity-60",
                      template === item.slug ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong",
                    )}
                  >
                    <p className="text-sm font-medium">{item.name}</p>
                    <p className="mt-0.5 line-clamp-2 text-[12px] leading-5 text-muted">{item.description}</p>
                  </button>
                ))}
              </div>
            ) : null}

            {source === "url" ? (
              <Field label="Public spec URL" htmlFor="spec-url" hint="Fetched again at the start of every run, so the project always tests the published document. Private and internal addresses are refused.">
                <div className="flex gap-2">
                  <Input id="spec-url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://api.example.com/openapi.json" inputMode="url" />
                  <Button variant="secondary" disabled={!url.trim() || Boolean(busy)} onClick={() => validate({ url: url.trim() }, true)}>
                    Fetch
                  </Button>
                </div>
              </Field>
            ) : null}

            {source === "upload" ? (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-subtle px-6 py-8 text-center transition-colors hover:border-brand">
                <Upload className="size-5 text-faint" aria-hidden />
                <span className="mt-2 text-sm font-medium">Choose a .json, .yaml or .yml file</span>
                <span className="mt-0.5 text-[12px] text-faint">Up to 1.5 MB</span>
                <input type="file" accept=".json,.yaml,.yml,application/json,text/yaml" className="sr-only" onChange={(event) => onFile(event.target.files?.[0])} />
              </label>
            ) : null}

            {source === "paste" ? (
              <div className="space-y-2">
                <Textarea value={pasted} onChange={(event) => setPasted(event.target.value)} rows={10} className="font-mono text-[12px]" placeholder={'openapi: 3.0.3\ninfo:\n  title: Billing API\n  version: "1.0"\npaths: …'} aria-label="Spec document" />
                <Button variant="secondary" size="sm" disabled={!pasted.trim() || Boolean(busy)} onClick={() => validate({ text: pasted }, false)}>
                  Validate
                </Button>
              </div>
            ) : null}

            {preview ? <SpecPreview preview={preview} /> : hasSpec ? (
              <Alert tone="success" title="Spec saved">
                {draft.specUrl ? <>Fetched from <span className="font-mono">{draft.specUrl}</span> on each run.</> : "Validate a new document to replace it."}
              </Alert>
            ) : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="2. Tasks"
            description="Write each one the way a user would ask an agent. Name real values in quotes so the grader can check they were sent."
            action={
              <Button variant="secondary" size="sm" onClick={suggest} disabled={Boolean(busy) || !draft.specText}>
                <Sparkles aria-hidden /> Suggest
              </Button>
            }
          />
          <CardBody className="space-y-2">
            {notice ? <Alert tone="info" className="mb-2">{notice}</Alert> : null}
            {draft.tasks.map((task, index) => (
              <div key={index} className="flex items-start gap-2">
                <span className="mt-2 w-5 shrink-0 text-right font-mono text-[12px] text-faint">{index + 1}</span>
                <Textarea
                  value={task}
                  rows={1}
                  onChange={(event) => update({ tasks: draft.tasks.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)) })}
                  placeholder='Create a customer named "Ada Lovelace", then create an invoice for them'
                  className="min-h-9 resize-y"
                  aria-label={`Task ${index + 1}`}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-0.5 px-2"
                  aria-label={`Remove task ${index + 1}`}
                  onClick={() => update({ tasks: draft.tasks.length > 1 ? draft.tasks.filter((_, itemIndex) => itemIndex !== index) : [""] })}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ))}
            <div className="flex items-center justify-between pt-1">
              <Button variant="ghost" size="sm" disabled={draft.tasks.length >= maxTasks} onClick={() => update({ tasks: [...draft.tasks, ""] })}>
                <Plus aria-hidden /> Add task
              </Button>
              <span className="text-[12px] text-faint tabular-nums">{tasks.length} / {maxTasks}</span>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="3. Models" description="Which models attempt each task. Leave all unchecked to use every model available to the workspace." />
          <CardBody className="space-y-2">
            {models.map((model) => {
              const checked = draft.models.includes(model.kind);
              return (
                <label
                  key={model.kind}
                  className={cn("flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5", model.available ? "cursor-pointer border-line hover:border-line-strong" : "border-line opacity-60")}
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-4 accent-[var(--brand)]"
                      disabled={!model.available}
                      checked={checked}
                      onChange={(event) => update({ models: event.target.checked ? [...draft.models, model.kind] : draft.models.filter((item) => item !== model.kind) })}
                    />
                    <span>
                      <span className="block text-sm font-medium">{model.name}</span>
                      <span className="block font-mono text-[12px] text-faint">{model.model || "not configured"}</span>
                    </span>
                  </span>
                  {model.available ? null : (
                    <a href="/settings/keys" className="text-[12px] text-brand-ink hover:underline">Add key</a>
                  )}
                </label>
              );
            })}
            {!availableModels.length ? <Alert tone="warning">No model has a key yet. <a href="/settings/keys">Add one in Settings</a> before running.</Alert> : null}
          </CardBody>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
        <Card>
          <CardBody className="space-y-4">
            <Field label="Project name" htmlFor="name">
              <Input id="name" value={draft.name} onChange={(event) => update({ name: event.target.value })} placeholder="Billing API" maxLength={80} />
            </Field>
            <Field label="Description" htmlFor="description" hint="Optional">
              <Input id="description" value={draft.description} onChange={(event) => update({ description: event.target.value })} maxLength={400} />
            </Field>
            <Field label="CI pass-rate threshold" htmlFor="threshold" hint="The CLI fails a build below this rate.">
              <div className="flex items-center gap-3">
                <input
                  id="threshold"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={draft.threshold}
                  onChange={(event) => update({ threshold: Number(event.target.value) })}
                  className="w-full accent-[var(--brand)]"
                />
                <span className="w-12 text-right text-sm font-medium tabular-nums">{draft.threshold}%</span>
              </div>
            </Field>
          </CardBody>
          <div className="space-y-2 border-t border-line px-5 py-4">
            {error ? <Alert tone="error">{error}</Alert> : null}
            <ul className="space-y-1.5 text-[13px]">
              <Check done={hasSpec}>Spec added</Check>
              <Check done={tasks.length > 0}>{tasks.length ? `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}` : "At least one task"}</Check>
              <Check done={availableModels.length > 0}>A model is available</Check>
            </ul>
            <Button className="mt-2 w-full" disabled={Boolean(busy) || !hasSpec || !tasks.length || !availableModels.length} onClick={() => save(true)}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {busy || (mode === "create" ? "Create and run" : "Save and run")}
            </Button>
            <Button variant="secondary" className="w-full" disabled={Boolean(busy) || !hasSpec || !tasks.length} onClick={() => save(false)}>
              {mode === "create" ? "Create without running" : "Save changes"}
            </Button>
          </div>
        </Card>
      </aside>
    </div>
  );
}

function Check({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("flex items-center gap-2", done ? "text-fg" : "text-faint")}>
      <CheckCircle2 className={cn("size-4", done ? "text-pass" : "text-line-strong")} aria-hidden />
      {children}
    </li>
  );
}

function SpecPreview({ preview }: { preview: Preview }) {
  return (
    <div className="rounded-lg border border-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <p className="text-sm font-medium">
            {preview.title} <span className="font-normal text-faint">v{preview.version}</span>
          </p>
          <p className="text-[12px] text-muted">
            OpenAPI {preview.openapi} · {preview.operationCount} operations{preview.convertedFrom ? " · converted from Swagger 2.0" : ""}
          </p>
        </div>
        <div className="flex gap-1.5">
          <Badge tone="pass">Valid</Badge>
          {preview.lintCount ? <Badge tone="warn">{preview.lintCount} static findings</Badge> : null}
        </div>
      </div>
      {preview.willTrim ? (
        <p className="border-b border-line bg-warn-soft px-4 py-2 text-[12px] text-muted">
          Each run uses the {preview.maxOperations} operations most relevant to your tasks, so agents see a realistic tool set.
        </p>
      ) : null}
      <details className="group">
        <summary className="flex items-center gap-1 px-4 py-2 text-[13px] text-muted hover:text-fg">
          <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden />
          Operations
        </summary>
        <ul className="max-h-64 overflow-auto border-t border-line px-4 py-2 font-mono text-[12px]">
          {preview.operations.map((operation) => (
            <li key={`${operation.method}${operation.path}`} className="flex gap-3 py-0.5">
              <span className={cn("w-14 shrink-0 font-semibold", METHOD_TONE[operation.method] || "text-muted")}>{operation.method}</span>
              <span className="truncate">{operation.path}</span>
            </li>
          ))}
          {preview.operationCount > preview.operations.length ? <li className="py-0.5 text-faint">and {preview.operationCount - preview.operations.length} more</li> : null}
        </ul>
      </details>
    </div>
  );
}
