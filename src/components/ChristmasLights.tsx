import { useEffect, useRef, useState } from "react";

// Old-fashioned C9 bulbs hanging from a wire along the header's red line.
// Drawn at real pixel width (no stretching), re-laid out when the header resizes.

const COLORS = [
  "#2f80ed",
  "#e8283c",
  "#f39c12",
  "#22b357",
  "#e8283c",
  "#f5c430",
];
const SPACING = 74; // px between bulbs
const TILTS = [-14, 9, -6, 13, -10, 5];
const H = 44;

export default function ChristmasLights() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setWidth(Math.round(e.contentRect.width)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const count = Math.max(2, Math.floor((width - 20) / SPACING));
  const gap = width / count;
  const xs = Array.from({ length: count }, (_, i) => gap / 2 + i * gap);

  // Wire: attached at each bulb (y=3), sagging between them, entering/leaving at the edges.
  let wire = `M0,4`;
  for (const x of xs)
    wire += ` Q${(x - gap / 2).toFixed(1)},12 ${x.toFixed(1)},3`;
  wire += ` Q${(width - gap / 4).toFixed(1)},12 ${width},4`;

  return (
    <div ref={ref} className="lights" aria-hidden="true">
      {width > 0 && (
        <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`}>
          <defs>
            <filter
              id="bulb-glow"
              x="-100%"
              y="-100%"
              width="300%"
              height="300%"
            >
              <feGaussianBlur stdDeviation="5" />
            </filter>
          </defs>
          <path d={wire} className="lights-wire" />
          {xs.map((x, i) => {
            const color = COLORS[i % COLORS.length];
            const tilt = TILTS[i % TILTS.length];
            return (
              <g key={i} transform={`rotate(${tilt} ${x} 3)`}>
                <circle
                  cx={x}
                  cy={21}
                  r={11}
                  fill={color}
                  filter="url(#bulb-glow)"
                  className="bulb-glow"
                  style={{ animationDelay: `${(i * 0.37) % 2.4}s` }}
                />
                <rect
                  x={x - 3.2}
                  y={2}
                  width={6.4}
                  height={8}
                  rx={1.6}
                  className="bulb-socket"
                />
                <path
                  d={`M${x},9.5 C${x + 6.5},12.5 ${x + 6.5},22 ${x},30 C${x - 6.5},22 ${x - 6.5},12.5 ${x},9.5 Z`}
                  fill={color}
                  className="bulb"
                />
                <ellipse
                  cx={x - 2}
                  cy={16.5}
                  rx={1.1}
                  ry={3.4}
                  className="bulb-shine"
                />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
