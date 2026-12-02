"use client";

import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "./content";
import { PauseGlyph, PlayGlyph } from "./Icons";
import { ProductMock } from "./ProductMock";
import { useCalm } from "./useCalm";

/** Bumped whenever the recording is re-made, so browsers fetch the new files instead of a saved copy. */
const V = "2026-11-30c";

export type HeroMedia = {
  /** /landing/hero-demo.mp4 exists. Without it the animated picture of the app is shown instead. */
  mp4: boolean;
  /** /landing/hero-demo.webm exists (offered first when it does). */
  webm: boolean;
  /** /landing/hero-poster.png exists (shown before the video plays, and instead of it with reduced motion). */
  poster: boolean;
};

/**
 * The hero's moving picture. It plays the recorded demo (muted, looping, inline) when the file exists, and the
 * animated picture of the app when it does not or fails to load. It only plays while on screen; with reduced
 * motion it starts paused (the poster shows). The line under it says what you are looking at and holds the
 * play and pause button.
 */
export function HeroVideo({ media }: { media: HeroMedia }) {
  const reduce = useCalm();
  const [failed, setFailed] = useState(false);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const wrap = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const inView = useInView(wrap, { amount: 0.25 });

  const useVideo = media.mp4 && !failed;
  // Paused when the person chose to pause, or (until they choose) when they asked for less motion.
  const paused = userPaused ?? Boolean(reduce);

  useEffect(() => {
    const v = video.current;
    if (!useVideo || !v) return;
    if (paused || !inView) v.pause();
    else v.play().catch(() => setPlaying(false));
  }, [useVideo, paused, inView]);

  // For the picture of the app, "playing" simply means not paused (it also stops by itself when off screen).
  const showPause = useVideo ? playing && !paused : !paused;
  const thing = useVideo ? "recording" : "example";

  // Acts on what the label says. (If the browser blocked autoplay, `paused` is still false while the label says
  // "Play", so flipping `paused` would do nothing on the first click.)
  const toggle = () => {
    if (showPause) {
      setUserPaused(true);
      return;
    }
    setUserPaused(false);
    video.current?.play().catch(() => setPlaying(false)); // a click is allowed to start it
  };

  return (
    <figure ref={wrap} className="ld-film">
      <div className="ld-film-stage">
        <div
          className={`ld-film-screen${useVideo ? " ld-film-video" : " ld-film-mock"}`}
        >
          {useVideo ? (
            <video
              ref={video}
              className="ld-video"
              muted
              loop
              playsInline
              preload="metadata"
              poster={media.poster ? `/landing/hero-poster.png?v=${V}` : undefined}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={() => setFailed(true)}
              aria-label="A short recording of the app in use, with example data"
            >
              {media.webm && (
                <source src={`/landing/hero-demo.webm?v=${V}`} type="video/webm" />
              )}
              <source
                src={`/landing/hero-demo.mp4?v=${V}`}
                type="video/mp4"
                onError={() => setFailed(true)}
              />
            </video>
          ) : (
            <ProductMock paused={paused} />
          )}
        </div>
      </div>
      <figcaption className="ld-film-cap">
        <button
          type="button"
          className="ld-play"
          onClick={toggle}
        >
          {showPause ? <PauseGlyph /> : <PlayGlyph />}
          <span>
            {showPause ? "Pause" : "Play"} the {thing}
          </span>
        </button>
        <span>
          {useVideo
            ? "The app itself, recorded with example data. No sound."
            : "An animated example. The names are made up."}
        </span>
        <span className="ld-film-fact">
          You keep sending from your own Gmail. {BRAND} never sends an email.
        </span>
      </figcaption>
    </figure>
  );
}
