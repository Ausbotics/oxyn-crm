export function BrandMark() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a tiny fixed logo; no resizing service needed.
    <img
      className="brand-mark"
      src="/brand/oxyn-logo-128.png"
      srcSet="/brand/oxyn-logo-128.png 1x, /brand/oxyn-logo-256.png 2x"
      width={30}
      height={30}
      alt=""
      aria-hidden="true"
      decoding="async"
    />
  );
}
