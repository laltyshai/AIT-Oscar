import type { ReactNode } from "react";
import GiftBow from "./GiftBow";

/** A ballot panel wrapped as a gift box: coloured paper, lid, bow, and a white tag holding the content. */
export default function GiftPanel({
  index,
  filled,
  children,
}: {
  index: number;
  filled?: boolean;
  children: ReactNode;
}) {
  return (
    <li className={`panel gift gift-${index % 5} ${filled ? "is-filled" : ""}`}>
      <span className="gift-lid" aria-hidden="true" />
      <GiftBow />
      <div className="gift-tag">{children}</div>
    </li>
  );
}
