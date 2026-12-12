/** The shop's MM mark, redrawn as a vector from public/images/mm-logo.png. */
export const MM_PATH =
  "M198 23H314L303 186 411 23H503C490 70 471 125 452 178 436 232 400 285 357 309L400 140 286 312H236L248 138 134 385Q125 405 104 405H26C55 392 72 368 85 340L207 62Q214 47 198 23Z" +
  "M530 23H637L629 181 739 23H825L736 365 735 405H662L729 140 620 305Q614 312 604 312H565L575 140 530 238C490 315 430 370 350 397Q325 405 301 407H216C270 398 330 370 408 299 460 245 490 180 540 60Q545 48 530 23Z";

export const Logo = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="24 20 804 390" fill="currentColor" aria-hidden="true">
    <path d={MM_PATH} />
  </svg>
);
