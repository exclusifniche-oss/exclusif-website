"use client";

/**
 * Entry motion for the storefront, the ONE place it is configured: a short
 * fade and a 10px rise as cards and sections scroll into view, cascading
 * 60ms apart when several arrive together.
 *
 * What is on screen when a page first shows is never hidden: the server's
 * HTML paints at once, without waiting for JavaScript, so the largest image
 * is never held back. Only what still lies below the fold is faded out
 * (unseen), then brought in as it arrives. With prefers-reduced-motion
 * nothing hides and nothing moves.
 *
 * It is the browser's own IntersectionObserver and Web Animations: no
 * animation library is loaded for it.
 */

import {
  useCallback,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";
import { DURATION_MS, EASE, RISE_PX, staggerDelays } from "./timing";

/** How far into the viewport an element must come before it plays. */
const ENTER_PX = 40;

let observer: IntersectionObserver | null = null;

const play = (element: HTMLElement, delay: number) => {
  element.animate(
    [
      { opacity: 0, transform: `translate3d(0, ${RISE_PX}px, 0)` },
      { opacity: 1, transform: "none" },
    ],
    // "backwards" holds the first frame through the delay; afterwards the
    // element is back to its own styles, with nothing left inline.
    { duration: DURATION_MS, delay, easing: EASE, fill: "backwards" },
  );
  element.style.removeProperty("opacity");
};

const sharedObserver = () => {
  observer ??= new IntersectionObserver(
    (entries) => {
      const arriving = entries
        .filter((entry) => entry.isIntersecting)
        .sort(
          (a, b) =>
            a.boundingClientRect.top - b.boundingClientRect.top ||
            a.boundingClientRect.left - b.boundingClientRect.left,
        );
      const delays = staggerDelays(arriving.length);
      arriving.forEach((entry, index) => {
        observer?.unobserve(entry.target);
        play(entry.target as HTMLElement, delays[index]);
      });
    },
    { rootMargin: `0px 0px -${ENTER_PX}px 0px` },
  );
  return observer;
};

const motionAllowed = () =>
  typeof window !== "undefined" &&
  typeof IntersectionObserver !== "undefined" &&
  typeof Element.prototype.animate === "function" &&
  !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * A ref for any element that should rise into view. Runs as the element is
 * attached (before the browser paints it), so nothing below the fold
 * flashes; React calls the returned cleanup when the element goes.
 */
export const useReveal = <T extends HTMLElement = HTMLElement>() =>
  useCallback((element: T | null) => {
    if (!element || !motionAllowed()) return;
    if (element.getBoundingClientRect().top < window.innerHeight - ENTER_PX)
      return;
    element.style.opacity = "0";
    const io = sharedObserver();
    io.observe(element);
    return () => {
      io.unobserve(element);
      element.style.removeProperty("opacity");
    };
  }, []);

type Props = {
  children: ReactNode;
  /** Rendered element; a <div> by default, so it keeps block flow. */
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
};

/** Rises into view the first time it scrolls into the viewport. */
export function Reveal({ children, as: Tag = "div", className, style }: Props) {
  const ref = useReveal();
  return (
    <Tag ref={ref} className={className} style={style}>
      {children}
    </Tag>
  );
}

/**
 * A row or grid whose tiles cascade in. The cascade comes from the tiles
 * themselves (each a <StaggerItem>, or a ProductCard, which rises on its
 * own); this is only the wrapping element, kept so pages read as before.
 */
export function Stagger({
  children,
  as: Tag = "div",
  className,
  style,
}: Props) {
  return (
    <Tag className={className} style={style}>
      {children}
    </Tag>
  );
}

/** One tile inside a <Stagger>: it rises, 60ms after the tile before it. */
export const StaggerItem = Reveal;

export type RevealProps = Props;
export type StaggerProps = Props;
export type StaggerItemProps = Props;
