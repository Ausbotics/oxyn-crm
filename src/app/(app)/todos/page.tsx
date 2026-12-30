import "@/app/styles/todos.css";
import { ArchivedNotes } from "@/components/todos/ArchivedNotes";
import { TodoCanvas } from "@/components/todos/TodoCanvas";
import { notesFrom } from "@/components/todos/notes";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { ctxOf, isManager, service } from "@/server/services/base";
import { TodoService } from "@/server/services/todo.service";

export const metadata = { title: "Todos · OxynCRM" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function TodosPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const ctx = ctxOf(me);
  const archived = (await searchParams).view === "archived";
  const todos = await service(TodoService);
  const [{ today, todos: rows }, people] = await Promise.all([todos.board(ctx, archived), todos.people(ctx)]);
  const manager = isManager(ctx);
  const notes = notesFrom(rows, people, today);

  // Linked from Settings, so the board itself stays bare.
  if (archived) {
    return (
      <>
        <PageHead title="Archived todos" sub="Put away, not deleted. Restore one to pin it back up." back={{ href: "/todos", label: "Todos" }} />
        {notes.length === 0 ? <Empty title="Nothing archived">Todos you archive are kept here.</Empty> : <ArchivedNotes notes={notes} today={today} meId={me.id} manager={manager} />}
      </>
    );
  }

  const assignees = manager ? people.filter((p) => p.active || p.id === me.id).map(({ id, name }) => ({ id, name })) : [];
  return (
    <>
      <h1 className="sr-only">Todos</h1>
      <TodoCanvas storeKey={`oxyn.todo_moves:${ctx.orgId}:${me.id}`} notes={notes} today={today} meId={me.id} manager={manager} assignees={assignees} />
    </>
  );
}
