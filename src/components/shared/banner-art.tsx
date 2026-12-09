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

/** "تخفيضات الموسم": an open makeup compact, a lipstick and a discount badge. */
export function SaleBannerArt() {
  const pans = [
    "#fbd5c4",
    "#f0a79a",
    "#d9738a",
    "#f7c6dc",
    "#c98bd0",
    "#fbe3a8",
  ];
  return (
    <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <Defs id="bs" glass={["#ff7aa6", "#d8316b", "#b8174e"]} />
      <circle cx="120" cy="120" r="108" fill="url(#bs-glow)" opacity=".6" />
      <ellipse cx="116" cy="222" rx="96" ry="8" fill="#000" opacity=".18" />
      <g transform="rotate(-8 90 150)">
        <rect
          x="20"
          y="104"
          width="150"
          height="108"
          rx="18"
          fill="url(#bs-gold)"
        />
        <rect x="28" y="112" width="134" height="92" rx="12" fill="#fff4f0" />
        {pans.map((hex, i) => {
          const cx = 62 + (i % 3) * 40;
          const cy = 140 + Math.floor(i / 3) * 40;
          return (
            <g key={hex}>
              <circle cx={cx} cy={cy} r="16" fill={hex} />
              <ellipse
                cx={cx - 5}
                cy={cy - 6}
                rx="6"
                ry="3.5"
                fill="#fff"
                opacity=".5"
              />
            </g>
          );
        })}
      </g>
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
      <path d={sparkle(34, 56, 11)} fill="#fff" />
      <path d={sparkle(150, 30, 8)} fill="#f8e7bd" />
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
