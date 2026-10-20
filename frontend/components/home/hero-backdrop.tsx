"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { useTranslation } from "@/hooks/use-translation";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

// Photos behind the banner text (sources in public/images/SOURCES.md).
// The red gradient over them keeps the left-hand text readable, so any
// photo works; subjects on the right show best.
const SLIDES = [
  { src: "/images/hero-justice.jpg", position: "object-[70%_center]" },
  { src: "/images/hero-office.jpg", position: "object-center" },
  { src: "/images/hero-consultation.jpg", position: "object-[65%_center]" },
  { src: "/images/hero-meeting.jpg", position: "object-center" },
];

const AUTOPLAY_MS = 6000;
const SLIDE_MS = 700;
const SWIPE_THRESHOLD_PX = 50;

type Direction = 1 | -1;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// Two phases per move so the incoming photo always enters from the side it
// moves towards, including when wrapping around: "prepare" parks it just
// off-screen with no transition, "run" (two frames later, once that's been
// painted) animates both photos.
interface SlideState {
  index: number;
  previous: number | null;
  direction: Direction;
  phase: "prepare" | "run";
}

// The sliding photo layer of the home banner. Only the photos move — the
// banner's text and buttons are rendered by HeroSection on top of it.
export function HeroBackdrop({
  children,
}: {
  children: (controls: React.ReactNode) => React.ReactNode;
}) {
  const { t } = useTranslation();
  const [state, setState] = useState<SlideState>({
    index: 0,
    previous: null,
    direction: 1,
    phase: "run",
  });
  const [isPaused, setIsPaused] = useState(false);
  // No autoplay or slide animation for people who asked for less motion.
  const reduceMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
  const swipeStartX = useRef<number | null>(null);

  const go = useCallback((direction: Direction) => {
    setState((current) => ({
      index: (current.index + direction + SLIDES.length) % SLIDES.length,
      previous: current.index,
      direction,
      phase: "prepare",
    }));
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        setState((current) => ({ ...current, phase: "run" })),
      ),
    );
  }, []);

  const goTo = (target: number) => {
    if (target === state.index) return;
    go(target > state.index ? 1 : -1);
    // go() steps one slide; jump straight to the chosen one instead.
    setState((current) => ({ ...current, index: target }));
  };

  useEffect(() => {
    if (isPaused || reduceMotion) return;
    const timer = window.setTimeout(() => go(1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [state.index, isPaused, reduceMotion, go]);

  const slideStyle = (i: number): React.CSSProperties => {
    const { index, previous, direction, phase } = state;
    const enterFrom = direction === 1 ? 100 : -100;
    let x = enterFrom;
    let animate = false;
    let visible = false;
    if (i === index) {
      visible = true;
      x = phase === "prepare" ? enterFrom : 0;
      animate = phase === "run";
    } else if (i === previous) {
      visible = true;
      x = phase === "prepare" ? 0 : -enterFrom;
      animate = phase === "run";
    }
    return {
      transform: `translateX(${x}%)`,
      transition:
        animate && !reduceMotion
          ? `transform ${SLIDE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
          : "none",
      visibility: visible ? "visible" : "hidden",
    };
  };

  const controls = (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => go(-1)}
        aria-label={t("home.slidePrevious")}
        className="flex size-9 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/25"
      >
        <ChevronLeft className="size-5" />
      </button>
      <div className="flex items-center gap-2">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => goTo(i)}
            aria-label={interpolate(t("home.slideGoTo"), { number: i + 1 })}
            aria-current={i === state.index}
            className={cn(
              "h-2 rounded-full transition-all",
              i === state.index ? "w-7 bg-amber-300" : "w-2 bg-white/50 hover:bg-white/80",
            )}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={() => go(1)}
        aria-label={t("home.slideNext")}
        className="flex size-9 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/25"
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );

  return (
    <div
      className="relative isolate touch-pan-y overflow-hidden bg-red-950"
      onPointerEnter={(e) => e.pointerType === "mouse" && setIsPaused(true)}
      onPointerLeave={() => setIsPaused(false)}
      onPointerDown={(e) => {
        // Text and buttons keep their normal behavior.
        if ((e.target as Element).closest("a, button")) return;
        swipeStartX.current = e.clientX;
      }}
      onPointerUp={(e) => {
        const start = swipeStartX.current;
        swipeStartX.current = null;
        if (start === null) return;
        const dx = e.clientX - start;
        if (Math.abs(dx) >= SWIPE_THRESHOLD_PX) go(dx < 0 ? 1 : -1);
      }}
    >
      <div aria-hidden className="absolute inset-0 -z-20">
        {SLIDES.map((slide, i) => (
          <div key={slide.src} className="absolute inset-0" style={slideStyle(i)}>
            <Image
              src={slide.src}
              alt=""
              fill
              sizes="100vw"
              // Every photo loads up front: an off-screen slide would
              // otherwise only start loading as it slides in.
              loading="eager"
              fetchPriority={i === 0 ? "high" : "low"}
              draggable={false}
              className={cn("object-cover select-none", slide.position)}
            />
          </div>
        ))}
      </div>
      {/* Keeps the text readable over every photo. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-r from-red-950/95 via-red-950/75 to-red-950/15 max-lg:bg-red-950/75"
      />
      {children(controls)}
    </div>
  );
}
