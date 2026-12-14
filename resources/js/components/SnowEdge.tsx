// Snow-landscape borders between green and white areas.
// SnowDrift: lumpy drifts at the bottom of a green area, rising into the white page.
// SnowCap: snow lying on top of a green area, with drips hanging down into the green.

/** Smooth row of mounds along y≈base, widths and heights varied so it looks hand-piled. */
function moundPath(
  width: number,
  height: number,
  base: number,
  mounds: [number, number][],
): string {
  // mounds: [relative width, peak height above base]
  const total = mounds.reduce((s, [w]) => s + w, 0);
  let x = 0;
  let d = `M0,${base}`;
  for (const [w, h] of mounds) {
    const seg = (w / total) * width;
    const x1 = x + seg * 0.25;
    const x2 = x + seg * 0.75;
    d += ` C${x1.toFixed(1)},${base - h} ${x2.toFixed(1)},${base - h} ${(x + seg).toFixed(1)},${base}`;
    x += seg;
  }
  return `${d} L${width},${height} L0,${height} Z`;
}

const W = 1440;

export function SnowDrift() {
  const H = 150;
  const back = moundPath(W, H, 92, [
    [1.2, 54],
    [0.8, 34],
    [1.5, 62],
    [0.9, 40],
    [1.3, 58],
    [0.7, 30],
    [1.4, 60],
    [1, 42],
    [1.2, 52],
  ]);
  const mid = moundPath(W, H, 112, [
    [0.9, 30],
    [1.4, 46],
    [0.8, 26],
    [1.1, 40],
    [1.5, 50],
    [0.9, 28],
    [1.2, 44],
    [0.8, 30],
    [1.3, 42],
  ]);
  const front = moundPath(W, H, 132, [
    [1, 28],
    [0.7, 18],
    [1.3, 34],
    [0.9, 22],
    [1.1, 30],
    [0.6, 16],
    [1.4, 36],
    [0.9, 24],
    [1.2, 30],
    [0.8, 20],
  ]);
  return (
    <svg
      className="snow-drift"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <path d={back} className="drift-back" />
      <path d={mid} className="drift-mid" />
      <path d={front} className="drift-front" />
      {/* a few glints on the snow */}
      {[180, 470, 760, 1010, 1290].map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={i % 2 ? 118 : 108}
          r={2.2}
          className="drift-glint"
        />
      ))}
    </svg>
  );
}

export function SnowCap() {
  const H = 100;
  const base = 30;
  // Lumpy lower edge of the snow layer: [relative width, how far the lump hangs below base].
  const lumps: [number, number][] = [
    [1, 16],
    [0.7, 8],
    [1.3, 20],
    [0.9, 10],
    [1.1, 18],
    [0.6, 6],
    [1.4, 22],
    [1, 12],
    [0.8, 16],
    [1.2, 14],
    [0.9, 9],
    [1.1, 18],
  ];
  const total = lumps.reduce((s, [w]) => s + w, 0);
  // Start well above the viewBox so neither the snow nor its shadow has a visible top edge.
  let d = `M0,-30 L${W},-30 L${W},${base}`;
  let x = W;
  for (const [w, h] of lumps) {
    const seg = (w / total) * W;
    const xEnd = x - seg;
    d += ` C${(x - seg * 0.2).toFixed(1)},${base + h} ${(xEnd + seg * 0.2).toFixed(1)},${base + h} ${xEnd.toFixed(1)},${base}`;
    x = xEnd;
  }
  d += " Z";
  // Melting drips: [x, length below base, half-width]
  const drips: [number, number, number][] = [
    [96, 40, 12],
    [230, 26, 9],
    [372, 52, 13],
    [500, 30, 10],
    [655, 44, 12],
    [790, 24, 8],
    [930, 56, 14],
    [1070, 32, 10],
    [1205, 46, 12],
    [1350, 28, 9],
  ];
  const drip = ([cx, len, hw]: [number, number, number]) => {
    const y0 = base - 2;
    const tip = base + len;
    return `M${cx - hw},${y0} C${cx - hw},${y0 + len * 0.55} ${cx - hw * 0.9},${tip} ${cx},${tip} C${cx + hw * 0.9},${tip} ${cx + hw},${y0 + len * 0.55} ${cx + hw},${y0} Z`;
  };
  return (
    <svg
      className="snow-cap"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      focusable="false"
    >
      {/* soft shadow under the snow, then the snow itself */}
      <g className="cap-shade" transform="translate(0 4)">
        <path d={d} />
        {drips.map((dr) => (
          <path key={dr[0]} d={drip(dr)} />
        ))}
      </g>
      <path d={d} className="cap-snow" />
      {drips.map((dr) => (
        <path key={dr[0]} d={drip(dr)} className="cap-snow" />
      ))}
    </svg>
  );
}
