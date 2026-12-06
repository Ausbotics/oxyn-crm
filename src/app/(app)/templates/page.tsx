import { CardHead, Empty, PageHead } from "@/components/ui";
import { TemplateEditor } from "@/components/templates/TemplateEditor";
import { TemplateList } from "@/components/templates/TemplateList";
import { requireUser } from "@/lib/auth";
import { MERGE_FIELDS } from "@/lib/templates";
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
    <main className="main">
      <PageHead title="Templates" sub="Email wording your whole team can reuse. Pick one when you log an email and it fills in the lead's details." />
      <section className="card" aria-label="New template">
        <CardHead title="New template" aside="Nothing is sent from here" />
        <div className="tpl-pad">
          <p className="small muted">
            Use merge fields where the lead&apos;s details go: {MERGE_FIELDS.map((f) => `{{${f.key}}}`).join(", ")}.
          </p>
          <TemplateEditor />
        </div>
      </section>
      <section className="card" aria-label="Saved templates">
        <CardHead title="Saved templates" aside={`${items.length}`} />
        {items.length === 0 ? (
          <Empty title="No templates yet" small>
            Save the email you write most often, with {"{{first_name}}"} and {"{{company}}"} where they go.
          </Empty>
        ) : (
          <div className="tpl-pad">
            <TemplateList items={items} />
          </div>
        )}
      </section>
    </main>
  );
}
