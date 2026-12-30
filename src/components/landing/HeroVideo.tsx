"use client";

import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "./content";
import { PauseGlyph, PlayGlyph } from "./Icons";
import { ProductMock } from "./ProductMock";
import { useCalm } from "./useCalm";

const V = "2026-12-11a";

export type HeroMedia = {
  mp4: boolean;
  webm: boolean;
  poster: boolean;
};

export function HeroVideo({ media }: { media: HeroMedia }) {
  const reduce = useCalm();
  const [failed, setFailed] = useState(false);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const wrap = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const inView = useInView(wrap, { amount: 0.25 });

  const useVideo = media.mp4 && !failed;
  const paused = userPaused ?? Boolean(reduce);

  useEffect(() => {
    const v = video.current;
    if (!useVideo || !v) return;
    if (paused || !inView) v.pause();
    else v.play().catch(() => setPlaying(false));
  }, [useVideo, paused, inView]);

  const showPause = useVideo ? playing && !paused : !paused;
  const thing = useVideo ? "recording" : "example";

  const toggle = () => {
    if (showPause) {
      setUserPaused(true);
      return;
    }
    setUserPaused(false);
    video.current?.play().catch(() => setPlaying(false));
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
          You keep sending from your own Gmail. {BRAND} never sends an email for you.
        </span>
      </figcaption>
    </figure>
  );
}
