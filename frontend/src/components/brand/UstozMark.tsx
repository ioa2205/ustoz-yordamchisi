import type { SVGProps } from "react";

/**
 * The mark: a pointed arch — the doorway of a madrasa, drawn as a frame rather
 * than a silhouette so it reads as a way in rather than a plaque.
 *
 * Deliberately not a book, a leaf, a spark or a monogram: those belong to other
 * products in this market, and the last two say "AI" rather than "school". This
 * one is local, it is architecture rather than stationery, and it survives being
 * shrunk to 16px in a browser tab.
 *
 * Single-colour and `currentColor`, so the same file serves the indigo header
 * lockup and the white one in the product's dark sidebar.
 */
export function UstozMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.5 30V15.2C4.5 9.2 13.6 5.7 16 2C18.4 5.7 27.5 9.2 27.5 15.2V30H21.2V15.6C21.2 12.7 17.3 10 16 7.7C14.7 10 10.8 12.7 10.8 15.6V30H4.5Z"
        fill="currentColor"
      />
    </svg>
  );
}
