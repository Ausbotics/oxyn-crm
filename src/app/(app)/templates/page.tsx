import "@/app/styles/leads.css";
import "@/app/styles/templates.css";
import { PageHead } from "@/components/ui";
import { TemplateWorkspace } from "@/components/templates/TemplateList";
import { requireUser } from "@/lib/auth";
import { ctxOf, service } from "@/server/services/base";
import { TemplateService } from "@/server/services/template.service";

export default async function TemplatesPage() {
  const user = await requireUser();
  const list = await (await service(TemplateService)).list(ctxOf(user));
  const items = list.map((t) => ({ id: t.id, name: t.name, type: t.type, subject: t.subject, body: t.body, mine: t.createdBy === user.id }));
  return (
    <>
      <PageHead title="Templates" sub="Email wording your whole team can reuse. Pick one when you log an email and it fills in the lead's details. You can change only the ones you wrote; copy any other to make it your own." />
      <TemplateWorkspace items={items} />
    </>
  );
}
