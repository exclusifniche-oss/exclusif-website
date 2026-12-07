"use client";

/**
 * Scroll-driven motion primitives, shared by every storefront page.
 *
 * Keep these the ONLY place `motion/react` entry/scroll animation is
 * configured — pages compose <Reveal>/<Stagger> rather than re-deriving
 * easing, distance and viewport thresholds each time, so the whole site
 * moves with one rhythm. Everything here honours `prefers-reduced-motion`:
 * when the viewer asks for less motion we render the content in its final
 * state with no transform, never a blank element waiting for an animation
 * that won't run.
 */

import { useMemo, type ElementType, type ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";

// `motion(Component)` must be created once, not per render — a fresh type
// each render remounts the subtree and re-fires the animation. Memoise on
// the tag so a stable `as` yields a stable motion component.
const useMotionTag = (as: ElementType) =>
  useMemo(() => motion.create(as), [as]);

// One easing curve for the whole site — a soft, confident ease-out that
// matches the editorial feel (same cubic-bezier the category tiles already
// use for their image zoom).
const EASE = [0.22, 1, 0.36, 1] as const;

type Direction = "up" | "down" | "left" | "right" | "none";

const offset = (direction: Direction, distance: number) => {
  switch (direction) {
    case "up":
      return { y: distance };
    case "down":
      return { y: -distance };
    case "left":
      return { x: distance };
    case "right":
      return { x: -distance };
    default:
      return {};
  }
};

export interface RevealProps {
  children: ReactNode;
  /** Direction the content travels IN from. Defaults to a gentle rise. */
  direction?: Direction;
  /** Travel distance in px before settling. */
  distance?: number;
  /** Seconds to wait after entering the viewport. */
  delay?: number;
  /** Seconds the move takes. */
  duration?: number;
  /** Rendered wrapper element — keep block flow by default. */
  as?: ElementType;
  className?: string;
  /** Replay every time it scrolls into view instead of only once. */
  repeat?: boolean;
  style?: React.CSSProperties;
}

/**
 * Fades and slides its children in the first time they scroll into view.
 * Wrap a whole section, a heading, or a single card — it adds no layout box
 * of its own beyond the element `as` names (a <div> by default).
 */
export function Reveal({
  children,
  direction = "up",
  distance = 28,
  delay = 0,
  duration = 0.7,
  as = "div",
  className,
  repeat = false,
  style,
}: RevealProps) {
  const reduce = useReducedMotion();
  const MotionTag = useMotionTag(as);

  if (reduce) {
    const Tag = as;
    return (
      <Tag className={className} style={style}>
        {children}
      </Tag>
    );
  }

  return (
    <MotionTag
      className={className}
      style={style}
      initial={{ opacity: 0, ...offset(direction, distance) }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: !repeat, margin: "0px 0px -12% 0px" }}
      transition={{ duration, ease: EASE, delay }}
    >
      {children}
    </MotionTag>
  );
}

const containerVariants: Variants = {
  hidden: {},
  shown: {
    transition: { staggerChildren: 0.09, delayChildren: 0.04 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 26 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

export interface StaggerProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Parent for a row/grid whose children should cascade in one after another.
 * Wrap the container; wrap each tile in <StaggerItem>. Variant propagation
 * is through the React tree, so an MUI <Grid item> may sit between this and
 * its <StaggerItem> children without breaking the cascade.
 */
export function Stagger({
  children,
  as = "div",
  className,
  style,
}: StaggerProps) {
  const reduce = useReducedMotion();
  const MotionTag = useMotionTag(as);

  if (reduce) {
    const Tag = as;
    return (
      <Tag className={className} style={style}>
        {children}
      </Tag>
    );
  }

  return (
    <MotionTag
      className={className}
      style={style}
      variants={containerVariants}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
    >
      {children}
    </MotionTag>
  );
}

export interface StaggerItemProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  style?: React.CSSProperties;
}

/** One tile inside a <Stagger>. Inherits timing from the parent cascade. */
export function StaggerItem({
  children,
  as = "div",
  className,
  style,
}: StaggerItemProps) {
  const reduce = useReducedMotion();
  const MotionTag = useMotionTag(as);

  if (reduce) {
    const Tag = as;
    return (
      <Tag className={className} style={style}>
        {children}
      </Tag>
    );
  }

  return (
    <MotionTag className={className} style={style} variants={itemVariants}>
      {children}
    </MotionTag>
  );
}
