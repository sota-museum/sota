export const stamps = ["Voi con", "Bay lên", "Kim cương Hope", "Bảo tàng", "Sao vàng", "Hoa sen"]
const shapes = [
  <g key="elephant" fill="#98c9cf">
    <circle cx="16" cy="34" r="12" />
    <circle cx="56" cy="34" r="12" />
    <path d="M17 34a19 19 0 1 1 38 0q0 14-13 17v5q5 4 9-3l5 4q-9 15-24 4l-2-10q-13-2-13-17Z" />
    <path d="M23 18q14-10 26 0l-5 5H27z" fill="#f8bf55" />
  </g>,
  <g key="rocket" transform="rotate(34 36 36)">
    <path fill="#f68460" d="M24 35 13 56l23-7 23 7-11-21z" />
    <path fill="#fff0c9" d="M24 49Q16 24 36 5q20 19 12 44Z" />
    <circle cx="36" cy="23" r="7" fill="#77c9e0" />
    <path fill="#ffb632" d="M30 53q0 8 6 14 6-6 6-14z" />
  </g>,
  <g key="gem">
    <path fill="#7cbdff" d="M6 30 20 13h32l14 17-30 33Z" />
    <path fill="#467fce" d="m20 13 6 17 10-17 10 17 6-17M6 30h60M26 30l10 33 10-33" />
  </g>,
  <g key="hall" fill="#f7db96">
    <path d="M6 26 36 8l30 18zM12 30h48v26H12zM7 56h58v6H7z" />
    <path d="M18 30v26m36-26v26" />
    <circle cx="36" cy="19" r="3" fill="#ef8866" />
  </g>,
  <path
    key="star"
    fill="#ffc758"
    d="M36 5 46 25 68 28 52 44 56 66 36 55 16 66 20 44 4 28 26 25Z"
  />,
  <g key="lotus" fill="#ffafaa">
    <path d="M36 60Q6 59 5 22q23 1 31 27 8-26 31-27-1 37-31 38Z" />
    <path d="M36 6Q7 39 36 60 65 39 36 6Z" fill="#ffe1bc" />
  </g>,
]
export function Stamp({ id }: { id: number }) {
  return (
    <svg
      className="sota-stamp-art"
      viewBox="0 0 72 72"
      role="img"
      aria-label={stamps[id]}
      stroke="#102746"
      strokeWidth="2.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {shapes[id]}
      {id !== 2 && (
        <g transform={id === 0 ? "translate(0 -4)" : ""}>
          <path d="M29 38v2m14-2v2m-10 3q3 4 6 0" fill="none" />
          <path d="M24 42h2m20 0h2" stroke="#ec795b" />
        </g>
      )}
      {id === 2 && <path d="M14 37v10m-5-5h10m36-32v9m-4-5h8" stroke="#e0a228" />}
    </svg>
  )
}
