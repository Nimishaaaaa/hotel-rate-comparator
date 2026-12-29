// A decorative travel scene (sky, sun or moon, mountains, a plane) drawn with SVG.
// Colours come from CSS variables, so the same drawing works for the day and night themes.
export default function TravelBackground() {
  return (
    <div className="travel-bg" aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
        <g className="night-only">
          {STARS.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" />
          ))}
          {/* Crescent moon: a full circle with a second, offset circle masked out */}
          <mask id="moon-cut">
            <rect width="1440" height="900" fill="#fff" />
            <circle cx="1202" cy="136" r="46" fill="#000" />
          </mask>
          <circle cx="1180" cy="150" r="46" fill="#fff1c9" mask="url(#moon-cut)" />
        </g>

        <g className="day-only">
          <circle cx="1180" cy="160" r="60" fill="var(--sun)" />
          <g fill="#fff" opacity="0.85">
            <ellipse cx="260" cy="170" rx="90" ry="26" />
            <ellipse cx="320" cy="150" rx="60" ry="30" />
            <ellipse cx="900" cy="230" rx="110" ry="24" />
            <ellipse cx="960" cy="212" rx="60" ry="26" />
          </g>
        </g>

        {/* Plane with a dashed flight path, in the open sky on the right */}
        <path d="M1000 440 Q 1150 430 1270 350" fill="none" stroke="var(--plane)" strokeWidth="3" strokeDasharray="10 12" opacity="0.6" />
        <path
          transform="translate(1270 350) rotate(-30)"
          d="M0 0 l40 -6 l10 -14 l8 2 l-4 14 l28 -2 l8 -8 l6 2 l-4 10 l4 10 l-6 2 l-8 -8 l-28 -2 l4 14 l-8 2 l-10 -14 l-40 -6 z"
          fill="var(--plane)"
        />

        <path d="M0 620 L180 470 L320 560 L520 400 L720 540 L900 430 L1100 560 L1280 450 L1440 540 V900 H0 Z" fill="var(--mtn-far)" />
        <path d="M0 700 L220 560 L400 660 L600 520 L820 680 L1040 560 L1260 690 L1440 600 V900 H0 Z" fill="var(--mtn-mid)" />
        <path d="M0 780 Q 360 690 720 760 T 1440 740 V900 H0 Z" fill="var(--mtn-near)" />
      </svg>
    </div>
  );
}

// [x, y, radius] for the night sky.
const STARS: [number, number, number][] = [
  [90, 80, 1.5], [210, 190, 1], [330, 60, 2], [470, 150, 1.2], [560, 70, 1.6], [690, 180, 1],
  [780, 50, 1.4], [880, 130, 2], [990, 70, 1], [1080, 230, 1.3], [1320, 90, 1.8], [1390, 220, 1.1],
  [150, 300, 1.2], [400, 330, 1], [760, 330, 1.4], [1010, 340, 1], [1300, 320, 1.5], [620, 250, 1.1],
];
