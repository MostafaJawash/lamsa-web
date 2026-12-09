/**
 * Illustrations of the two fallback home banners (shown when the backend has none): a
 * makeup set for "تخفيضات الموسم" and a perfume for "وصل حديثاً". Gradients, a soft shadow
 * and highlights instead of flat shapes. Decorative; each draws centred in a 240 box and
 * is used once per page (the gradient ids are page-global).
 */

/** A four-point sparkle centred on (x, y) with arm length s. */
function sparkle(x: number, y: number, s: number): string {
  return `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;
}

function Defs({ id, glass }: { id: string; glass: [string, string, string] }) {
  return (
    <defs>
      <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f8e7bd" />
        <stop offset=".5" stopColor="#d4a85a" />
        <stop offset="1" stopColor="#97702f" />
      </linearGradient>
      <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={glass[0]} />
        <stop offset=".55" stopColor={glass[1]} />
        <stop offset="1" stopColor={glass[2]} />
      </linearGradient>
      <radialGradient id={`${id}-glow`} cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#fff" stopOpacity=".85" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** "تخفيضات الموسم": a face with lips and lashes, a lipstick and sparkles. */
export function SaleBannerArt() {
  return (
    <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <Defs id="bs" glass={["#ff7aa6", "#d8316b", "#b8174e"]} />
      <circle cx="120" cy="120" r="108" fill="url(#bs-glow)" opacity=".6" />
      <ellipse cx="108" cy="222" rx="80" ry="8" fill="#000" opacity=".18" />
      <path
        d="M40 140C28 60 66 18 112 18s80 42 70 122c-4 34-8 60-8 84H48c0-24-4-50-8-84z"
        fill="#3a1d2c"
      />
      <path d="M92 168h40v38c0 8-8 14-20 14s-20-6-20-14z" fill="#e9b9a0" />
      <path
        d="M56 214c10-18 30-26 56-26s46 8 56 26z"
        fill="#fff"
        opacity=".92"
      />
      <ellipse cx="112" cy="116" rx="52" ry="62" fill="#f6cdb8" />
      <path
        d="M62 100C66 60 88 44 112 44s46 16 50 56c-14-10-30-22-50-24-20 2-36 14-50 24z"
        fill="#3a1d2c"
      />
      <ellipse cx="78" cy="132" rx="11" ry="7" fill="#ff8fb0" opacity=".5" />
      <ellipse cx="146" cy="132" rx="11" ry="7" fill="#ff8fb0" opacity=".5" />
      <path
        d="M78 108q12 8 24 0M122 108q12 8 24 0"
        stroke="#3a1d2c"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M77 107l-5-5M85 111l-2-6M93 111l1-6M101 108l4-5M123 108l-4-5M131 111l-1-6M139 111l2-6M147 107l5-5"
        stroke="#3a1d2c"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M72 92q12-8 26-4M126 88q14-4 26 4"
        stroke="#5a2f3e"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M112 112q-4 14-1 20 4 3 8 0"
        stroke="#d99c85"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M94 150q9-9 18-3 9-6 18 3-8 14-18 14t-18-14z" fill="#c21d58" />
      <path
        d="M96 150q8-6 16-2 8-4 16 2"
        stroke="#ff6f9d"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
        opacity=".7"
      />
      <g transform="rotate(10 204 172)">
        <rect
          x="190"
          y="156"
          width="28"
          height="58"
          rx="6"
          fill="url(#bs-gold)"
        />
        <rect x="192" y="140" width="24" height="19" rx="4" fill="#a97b35" />
        <path d="M194 142V112Q194 98 210 92L217 106V142Z" fill="#c21d58" />
        <path
          d="M194 142V112Q194 100 202 96V142Z"
          fill="#ff6f9d"
          opacity=".55"
        />
        <rect
          x="196"
          y="164"
          width="4"
          height="42"
          rx="2"
          fill="#fff"
          opacity=".45"
        />
      </g>
      <path d={sparkle(30, 64, 11)} fill="#fff" />
      <path d={sparkle(214, 56, 10)} fill="#fff" opacity=".9" />
      <path d={sparkle(176, 28, 7)} fill="#f8e7bd" />
    </svg>
  );
}

/** "وصل حديثاً": a perfume bottle with a small round one, petals and sparkles. */
export function NewBannerArt() {
  return (
    <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <Defs id="bn" glass={["#f3e8fa", "#c9a3d6", "#8a62a6"]} />
      <circle cx="120" cy="120" r="108" fill="url(#bn-glow)" opacity=".6" />
      <ellipse cx="120" cy="218" rx="86" ry="9" fill="#000" opacity=".2" />
      <rect x="98" y="46" width="44" height="38" rx="10" fill="url(#bn-gold)" />
      <rect
        x="106"
        y="52"
        width="6"
        height="26"
        rx="3"
        fill="#fff"
        opacity=".45"
      />
      <rect x="107" y="82" width="26" height="18" fill="#b98a3e" />
      <rect
        x="70"
        y="98"
        width="100"
        height="116"
        rx="26"
        fill="url(#bn-glass)"
      />
      <rect
        x="80"
        y="140"
        width="80"
        height="64"
        rx="18"
        fill="#a77bbf"
        opacity=".55"
      />
      <rect
        x="92"
        y="152"
        width="56"
        height="38"
        rx="6"
        fill="#fff"
        opacity=".88"
      />
      <rect x="102" y="162" width="36" height="4" rx="2" fill="#8a62a6" />
      <rect
        x="108"
        y="172"
        width="24"
        height="3"
        rx="1.5"
        fill="#8a62a6"
        opacity=".6"
      />
      <rect
        x="78"
        y="110"
        width="10"
        height="92"
        rx="5"
        fill="#fff"
        opacity=".5"
      />
      <circle cx="44" cy="190" r="22" fill="url(#bn-glass)" />
      <rect x="39" y="154" width="10" height="14" fill="#b98a3e" />
      <rect x="35" y="142" width="18" height="14" rx="4" fill="url(#bn-gold)" />
      <ellipse cx="36" cy="184" rx="4" ry="9" fill="#fff" opacity=".5" />
      <ellipse
        cx="196"
        cy="198"
        rx="14"
        ry="7"
        fill="#f4a9c4"
        transform="rotate(-30 196 198)"
      />
      <ellipse
        cx="206"
        cy="184"
        rx="12"
        ry="6"
        fill="#ee8fb2"
        transform="rotate(20 206 184)"
      />
      <path d={sparkle(200, 62, 13)} fill="#fff" />
      <path d={sparkle(34, 86, 9)} fill="#fff" opacity=".9" />
      <path d={sparkle(168, 38, 7)} fill="#f8e7bd" />
    </svg>
  );
}
