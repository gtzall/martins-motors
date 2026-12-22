import { MM_PATH } from "../lib/mark";

/** The mark in one colour: the --mark token decides which. */
export const Logo = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="24 20 804 390" fill="currentColor" aria-hidden="true">
    <path d={MM_PATH} />
  </svg>
);
