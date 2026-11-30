import { stopImpersonating } from "@/app/session-actions";
import { SubmitButton } from "@/components/SubmitButton";
import "@/app/styles/org.css";

/** Shown while the platform admin is looking at the app as someone else. One press goes back. */
export function ViewingAs({ name, orgName }: { name: string; orgName?: string | null }) {
  return (
    <div className="viewing-as" role="status">
      <span>
        You are viewing as <b>{name}</b>
        {orgName ? <> in {orgName}</> : null}.
      </span>
      <form action={stopImpersonating}>
        <SubmitButton className="btn btn-sm" pendingText="Going back…">
          Stop
        </SubmitButton>
      </form>
    </div>
  );
}
