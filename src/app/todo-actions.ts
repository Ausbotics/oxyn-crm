"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { logError } from "@/lib/log";
import { ctxOf, service, type Ctx } from "@/server/services/base";
import { TodoService, type TodoResult } from "@/server/services/todo.service";
import { text } from "./action-helpers";

/** `rejected`: not allowed or not valid, so trying again won't help. */
export type TodoState = { error?: string; rejected?: boolean; saved?: number };

async function run(path: string, work: (todos: TodoService, ctx: Ctx) => Promise<TodoResult>): Promise<TodoState> {
  const user = await requireUser();
  try {
    const r = await work(await service(TodoService), ctxOf(user));
    if (!r.ok) return { error: r.error, rejected: true };
  } catch (err) {
    logError("[todos] could not save", err);
    return { error: "Couldn't save just now. Please try again." };
  }
  revalidatePath(path);
  return { saved: Date.now() };
}

const numberOf = (form: FormData, key: string) => Number(text(form, key) || NaN);
const placeOf = (form: FormData) => ({ x: numberOf(form, "x"), y: numberOf(form, "y") });
const inputOf = (form: FormData) => ({ title: text(form, "title"), day: text(form, "day"), userId: text(form, "userId") });

export async function createTodo(_prev: TodoState, form: FormData): Promise<TodoState> {
  return run("/todos", (t, ctx) => t.create(ctx, inputOf(form), placeOf(form)));
}

export async function updateTodo(id: string, _prev: TodoState, form: FormData): Promise<TodoState> {
  return run("/todos", (t, ctx) => t.update(ctx, String(id), inputOf(form), placeOf(form)));
}

export async function moveTodoNotes(moves: { userId: string; day: string; x: number; y: number }[]): Promise<TodoState> {
  return run("/todos", (t, ctx) => t.moveNotes(ctx, Array.isArray(moves) ? moves.map((m) => ({ userId: String(m?.userId), day: String(m?.day), x: m?.x, y: m?.y })) : []));
}

export async function setTodoCompleted(id: string, completed: boolean): Promise<TodoState> {
  return run("/todos", (t, ctx) => t.setCompleted(ctx, String(id), completed === true));
}

export async function setTodoArchived(id: string, archived: boolean): Promise<TodoState> {
  return run("/todos", (t, ctx) => t.setArchived(ctx, String(id), archived === true));
}

export async function saveTodoReminder(_prev: TodoState, form: FormData): Promise<TodoState> {
  return run("/settings", (t, ctx) =>
    t.saveReminder(ctx, { enabled: form.get("enabled") === "on", every: Number(text(form, "every") || NaN), unit: text(form, "unit") }),
  );
}
