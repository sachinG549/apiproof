import type { Metadata } from "next";
import Link from "next/link";
import { ProjectEditor } from "@/components/app/project-editor";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { appContext, editorModels } from "@/lib/app-context";
import { listTemplates } from "@/lib/templates/load";

export const metadata: Metadata = { title: "New project" };
export const dynamic = "force-dynamic";

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const { plan, providers, session } = await appContext("/projects/new");
  return (
    <>
      <PageHeader
        eyebrow={<Link href="/dashboard" className="hover:text-fg">Projects</Link>}
        title={welcome ? `Welcome, ${session.user.name.split(" ")[0]}` : "New project"}
        description={welcome ? "Set up your first project: pick a spec, describe what agents should be able to do with it, and run. Not sure where to start? Pick an example." : "A project is one API: its spec, its task suite, and its run history."}
      />
      {!providers.length ? (
        <Alert tone="warning" className="mb-6" title="Add a model key to run">
          This workspace has no model available. <Link href="/settings/keys">Add an API key</Link> for Anthropic, OpenAI, Gemini or Groq. You can still create the project now.
        </Alert>
      ) : null}
      <ProjectEditor
        mode="create"
        initial={{ name: "", description: "", specUrl: null, specText: null, tasks: [""], models: [], threshold: 80 }}
        templates={listTemplates()}
        models={editorModels(providers)}
        maxTasks={plan.maxTasks}
      />
    </>
  );
}
