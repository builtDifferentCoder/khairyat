/**
 * One original star-in-square lattice, drawn once as a 24px band above the footer.
 * Original geometry (inspired by ajrak's jaal grids, not traced from real blocks):
 * a hairline square per tile, an eight-point star from two overlapping squares,
 * and a small centre ring. Strokes use `border` and a faint `primary`.
 */
export function AjrakBand() {
  return (
    <div aria-hidden="true" className="h-6 border-t border-border text-border">
      <svg className="block h-6 w-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="ajrak-tile" width="24" height="24" patternUnits="userSpaceOnUse">
            <rect x="0.5" y="0.5" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1" />
            <g className="text-action-text opacity-40" stroke="currentColor" strokeWidth="1" fill="none">
              <rect x="7" y="7" width="10" height="10" />
              <rect x="7" y="7" width="10" height="10" transform="rotate(45 12 12)" />
              <circle cx="12" cy="12" r="1.5" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="24" fill="url(#ajrak-tile)" />
      </svg>
    </div>
  );
}
