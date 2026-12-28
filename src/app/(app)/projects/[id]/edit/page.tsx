import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteProject } from "@/components/app/delete-project";
import { ProjectEditor } from "@/components/app/project-editor";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { appContext, editorModels } from "@/lib/app-context";
import { listTemplates } from "@/lib/templates/load";
import { getProject } from "@/lib/workspace";

export const metadata: Metadata = { title: "Edit project" };
export const dynamic = "force-dynamic";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { handle, workspace, plan, providers } = await appContext(`/projects/${id}/edit`);
  const project = await getProject(handle, workspace.id, id);
  if (!project) notFound();
  return (
    <>
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-1.5">
            <Link href="/dashboard" className="hover:text-fg">Projects</Link>/
            <Link href={`/projects/${project.id}`} className="hover:text-fg">{project.name}</Link>
          </span>
        }
        title="Suite and settings"
        description="Changes apply from the next run. Earlier reports keep the spec and tasks they ran with."
      />
      <ProjectEditor
        mode="edit"
        initial={{
          id: project.id,
          name: project.name,
          description: project.description,
          specUrl: project.specUrl,
          specText: project.specText,
          tasks: project.tasks.length ? project.tasks : [""],
          models: project.models,
          threshold: project.threshold,
        }}
        templates={listTemplates()}
        models={editorModels(providers)}
        maxTasks={plan.maxTasks}
      />
      <Card className="mt-10 border-fail/30">
        <CardHeader title="Delete project" description="Deletes the project and every run in it. Shared report links stop working. This can't be undone." />
        <CardBody>
          <DeleteProject projectId={project.id} name={project.name} />
        </CardBody>
      </Card>
    </>
  );
}
