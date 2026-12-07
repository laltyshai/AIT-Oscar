/** A red ribbon bow that sits on top of a gift-box card. */
export default function GiftBow() {
  return (
    <svg
      className="gift-bow"
      viewBox="0 0 96 52"
      aria-hidden="true"
      focusable="false"
    >
      {/* tails */}
      <path d="M44,30 L30,50 L37,47.5 L40,52 L49,32 Z" className="bow-dark" />
      <path d="M52,30 L66,50 L59,47.5 L56,52 L47,32 Z" className="bow-dark" />
      {/* loops */}
      <path d="M48,28 C34,4 6,2 8,18 C10,33 32,34 48,28 Z" className="bow" />
      <path d="M48,28 C62,4 90,2 88,18 C86,33 64,34 48,28 Z" className="bow" />
      {/* inner folds of the loops */}
      <path
        d="M46,27 C36,14 20,12 19,19 C19,25 33,28 46,27 Z"
        className="bow-dark"
      />
      <path
        d="M50,27 C60,14 76,12 77,19 C77,25 63,28 50,27 Z"
        className="bow-dark"
      />
      {/* knot */}
      <rect x="40.5" y="20" width="15" height="14" rx="5" className="bow" />
      <rect x="43" y="22" width="4" height="9" rx="2" className="bow-shine" />
    </svg>
  );
}
