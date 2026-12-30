import "@/app/styles/todos.css";

export default function Loading() {
  return (
    <div className="td-canvas" role="status" aria-busy="true">
      <span className="sr-only">Loading todos</span>
      <div className="td-dots" aria-hidden="true" />
    </div>
  );
}
