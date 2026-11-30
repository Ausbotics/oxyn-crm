/**
 * The app's mark: the Oxyn logo (two linked rings). Small copies live in public/brand
 * (made from the full-size logo); the size on screen comes from .brand-mark in the stylesheets.
 */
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
