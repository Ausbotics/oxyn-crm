import "@/app/styles/templates.css";
import { PageHead } from "@/components/ui";
import { TemplateList } from "@/components/templates/TemplateList";
import { requireUser } from "@/lib/auth";
import { ctxOf, isManager, service } from "@/server/services/base";
import { TemplateService } from "@/server/services/template.service";

export default async function TemplatesPage() {
  const user = await requireUser();
  const list = await (await service(TemplateService)).list(ctxOf(user));
  const items = list.map((t) => ({
    id: t.id,
    name: t.name,
    subject: t.subject,
    body: t.body,
    mine: t.createdBy === user.id,
    canChange: t.createdBy === user.id || isManager(user),
  }));
  return (
    <main className="main tmpl-main">
      <PageHead title="Templates" sub="Email wording your whole team can reuse. Pick one when you log an email and it fills in the lead's details." />
      <TemplateList items={items} />
    </main>
  );
}
