// Envelope shapes drawn as SVG (not CSS clip-path, which some browsers don't apply,
// leaving the front and flaps as plain rectangles that cover the letter).
// All share a 300-unit-wide coordinate system and stretch to the envelope's size.

/** Flap shown when open: points up above the envelope, always behind the paper. */
export function EnvFlapOpen() {
  return (
    <svg
      className="env-flap-open"
      viewBox="0 0 300 112"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <polygon points="0,112 300,112 150,0" />
    </svg>
  );
}

/** Front pocket with the V opening and the berry ribbon; sits in front of the paper. */
export function EnvFront() {
  return (
    <svg
      className="env-front"
      viewBox="0 0 300 200"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0,0 L150,104 L300,0 L300,192 Q300,200 292,200 L8,200 Q0,200 0,192 Z" />
      <rect className="env-ribbon" x="0" y="148" width="300" height="6" />
    </svg>
  );
}

/** Flap shown when closed: points down over the front, always in front of the paper. */
export function EnvFlap() {
  return (
    <svg
      className="env-flap"
      viewBox="0 0 300 112"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <polygon points="0,0 300,0 150,112" />
    </svg>
  );
}
