import Link from "next/link";

/** A plain search box (a GET form, so the search is in the address and works without scripts). */
export function SearchBox({ q, placeholder, label }: { q: string; placeholder: string; label: string }) {
  return (
    <form className="adm-search" role="search" aria-label={label}>
      <input name="q" type="search" className="input" defaultValue={q} placeholder={placeholder} aria-label={label} />
      <button type="submit" className="btn btn-sm">
        Search
      </button>
      {q && (
        <Link href="?" className="btn btn-sm btn-quiet">
          Clear
        </Link>
      )}
    </form>
  );
}

export function Pager({ page, pages, q, base }: { page: number; pages: number; q: string; base: string }) {
  if (pages <= 1) return null;
  const href = (p: number) => `${base}?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;
  return (
    <div className="adm-pager">
      {page > 1 && (
        <Link className="btn btn-sm" href={href(page - 1)}>
          Previous
        </Link>
      )}
      <span className="adm-muted num">
        Page {page} of {pages}
      </span>
      {page < pages && (
        <Link className="btn btn-sm" href={href(page + 1)}>
          Next
        </Link>
      )}
    </div>
  );
}
