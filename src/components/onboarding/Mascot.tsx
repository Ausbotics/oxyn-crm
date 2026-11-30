/** Our own little friend: the app's envelope with a small face. Original flat art, no outlines of anyone else's character. */
export function Mascot({ size = 72, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`ob-mascot ${className}`} width={size} height={size} viewBox="0 0 72 72" aria-hidden="true" focusable="false">
      <ellipse className="ob-m-shadow" cx="36" cy="64" rx="20" ry="4" />
      <rect className="ob-m-tile" x="4" y="8" width="64" height="52" rx="16" />
      <rect className="ob-m-body" x="13" y="22" width="46" height="32" rx="8" />
      <path className="ob-m-flap" d="M15 26 36 42 57 26" />
      <g className="ob-m-eyes">
        <ellipse cx="28" cy="36" rx="3" ry="3.6" />
        <ellipse cx="44" cy="36" rx="3" ry="3.6" />
      </g>
      <path className="ob-m-smile" d="M31 45c2 2.6 8 2.6 10 0" />
      <circle className="ob-m-dot" cx="57" cy="15" r="7" />
    </svg>
  );
}

/** The friend, talking. The speech bubble holds the question and is the screen's heading. */
export function Speaker({ children, headingRef, id }: { children: React.ReactNode; headingRef?: React.Ref<HTMLHeadingElement>; id?: string }) {
  return (
    <div className="ob-speaker">
      <Mascot />
      <h1 className="ob-bubble" tabIndex={-1} ref={headingRef} id={id}>
        {children}
      </h1>
    </div>
  );
}
