"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BrandMark } from "./BrandMark";
import { PlaneIcon } from "./ShellIcons";
import { TrackButton } from "./TrackEmail";

const FOCUSABLE = 'a[href], button:not([disabled]), summary, input, [tabindex]:not([tabindex="-1"])';

/**
 * The phone top bar (menu button, name, Log, your initials) and the logic for the slide-in menu.
 * The menu itself is the same left panel the desktop uses; below 960px the stylesheet turns it into a drawer.
 * `children` is your user menu, drawn on the server.
 */
export function MobileNav({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname();
  const burger = useRef<HTMLButtonElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  const close = useCallback(() => setOpen(false), []);
  const drawer = () => document.getElementById("mobile-menu");

  // A new page closes the menu.
  useEffect(() => setOpen(false), [path]);

  // The bar's bottom edge shows only once the page has scrolled.
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // Tell the stylesheet, lock the page, manage focus.
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".shell");
    const el = drawer();
    if (!shell || !el) return;
    shell.dataset.drawer = open ? "open" : "closed";
    if (!open) {
      el.removeAttribute("role");
      el.removeAttribute("aria-modal");
      el.removeAttribute("aria-label");
      if (wasOpen.current) burger.current?.focus({ preventScroll: true });
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Menu");
    const html = document.documentElement;
    const gap = window.innerWidth - html.clientWidth;
    const prev = { o: document.body.style.overflow, p: document.body.style.paddingRight };
    document.body.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    el.querySelector<HTMLElement>(".nav a")?.focus({ preventScroll: true });

    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // A pop-up inside the menu (your level) closes first. This listener runs before the pop-up's own
        // (the `true` on addEventListener below), so it still sees the pop-up open and leaves the menu alone.
        if (el.querySelector("details[open]")) return;
        setOpen(false);
      } else if (e.key === "Tab") {
        const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null || n.tagName === "SUMMARY");
        if (!items.length) return;
        const first = items[0]!, last = items[items.length - 1]!;
        if (!el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    const click = (e: Event) => {
      const t = e.target as HTMLElement;
      if (t.closest("[data-drawer-close], .side-track")) setOpen(false);
    };
    const wide = window.matchMedia("(min-width: 961px)");
    const widen = () => wide.matches && setOpen(false);
    document.addEventListener("keydown", key, true);
    el.addEventListener("click", click);
    wide.addEventListener("change", widen);
    return () => {
      document.removeEventListener("keydown", key, true);
      el.removeEventListener("click", click);
      wide.removeEventListener("change", widen);
      document.body.style.overflow = prev.o;
      document.body.style.paddingRight = prev.p;
    };
  }, [open]);

  // Swipe left on the menu: it follows the finger, then closes past 30% or on a quick flick.
  useEffect(() => {
    const el = drawer();
    if (!el || !open) return;
    let sx = 0, sy = 0, t0 = 0, dx = 0, id = -1, dragging = false, tracking = false;
    const reset = () => {
      el.style.transform = "";
      el.style.transition = "";
      if (backdrop.current) { backdrop.current.style.opacity = ""; backdrop.current.style.transition = ""; }
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      tracking = true; dragging = false; dx = 0; sx = e.clientX; sy = e.clientY; t0 = e.timeStamp; id = e.pointerId;
    };
    const move = (e: PointerEvent) => {
      if (!tracking || e.pointerId !== id) return;
      const mx = e.clientX - sx, my = e.clientY - sy;
      if (!dragging) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { tracking = false; return; }
        if (mx < -8 && Math.abs(mx) > Math.abs(my)) {
          dragging = true;
          el.setPointerCapture?.(id);
          el.style.transition = "none";
          if (backdrop.current) backdrop.current.style.transition = "none";
        } else return;
      }
      dx = Math.min(0, mx);
      el.style.transform = `translateX(${dx}px)`;
      if (backdrop.current) backdrop.current.style.opacity = String(Math.max(0, 1 - Math.abs(dx) / el.offsetWidth));
    };
    const up = (e: PointerEvent) => {
      if (!tracking || e.pointerId !== id) return;
      tracking = false;
      if (!dragging) return;
      dragging = false;
      const fast = (dx / Math.max(1, e.timeStamp - t0)) < -0.5 && dx < -30;
      const shut = Math.abs(dx) > el.offsetWidth * 0.3 || fast;
      reset();
      if (shut) setOpen(false);
    };
    // A drag that ends over a link should not also follow the link.
    const swallow = (e: Event) => { if (dx < -8) { e.preventDefault(); e.stopPropagation(); dx = 0; } };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", swallow, true);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", swallow, true);
      reset();
    };
  }, [open]);

  return (
    <>
      <header className="mbar" data-scrolled={scrolled ? "true" : undefined}>
        <button
          ref={burger}
          type="button"
          className="mbar-burger"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          data-open={open ? "true" : undefined}
          onClick={() => setOpen((v) => !v)}
        >
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
        <Link href="/" className="brand mbar-brand" aria-label="OxynCRM, home">
          <BrandMark />
          <span className="brand-name">OxynCRM</span>
        </Link>
        <div className="mbar-right">
          <TrackButton className="a-btn mbar-track">
            <PlaneIcon />
            <span>Log</span>
          </TrackButton>
          {children}
        </div>
      </header>
      <div ref={backdrop} className="mbar-backdrop" data-open={open ? "true" : undefined} onClick={close} aria-hidden="true" />
    </>
  );
}
