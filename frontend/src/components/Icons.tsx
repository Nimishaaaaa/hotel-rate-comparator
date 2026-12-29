// Small line icons drawn with SVG, so no icon library is needed. Colour follows the text colour.
const common = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  'aria-hidden': true,
};

export function SunIcon() {
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

export function MoonIcon() {
  return (
    <svg {...common}>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
    </svg>
  );
}

// The logo mark: a little bunny face. Filled shapes in the brand colour, with a lighter inner ear.
export function BunnyLogo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" className="bunny">
      <ellipse cx="11" cy="8" rx="3.5" ry="8" transform="rotate(-12 11 8)" fill="currentColor" />
      <ellipse cx="21" cy="8" rx="3.5" ry="8" transform="rotate(12 21 8)" fill="currentColor" />
      <ellipse cx="11" cy="8.5" rx="1.6" ry="5.5" transform="rotate(-12 11 8.5)" fill="#ffb6c8" />
      <ellipse cx="21" cy="8.5" rx="1.6" ry="5.5" transform="rotate(12 21 8.5)" fill="#ffb6c8" />
      <circle cx="16" cy="21" r="10" fill="currentColor" />
      <circle cx="12.5" cy="19.5" r="1.5" fill="#fff" />
      <circle cx="19.5" cy="19.5" r="1.5" fill="#fff" />
      <ellipse cx="16" cy="23.5" rx="1.6" ry="1.2" fill="#ffb6c8" />
      <circle cx="10" cy="24" r="1.6" fill="#ffb6c8" opacity="0.6" />
      <circle cx="22" cy="24" r="1.6" fill="#ffb6c8" opacity="0.6" />
    </svg>
  );
}

export function SnowflakeIcon() {
  return (
    <svg {...common}>
      <path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10" />
      <path d="M9 4l3 2 3-2M9 20l3-2 3 2" />
    </svg>
  );
}
