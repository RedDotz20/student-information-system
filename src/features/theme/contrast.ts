/** sRGB channels from 0 to 1, gamma-encoded. */
export type Rgb = [number, number, number];

const encode = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const decode = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function oklch(l: number, c: number, hue: number): Rgb {
  const h = (hue * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channel = (v: number) => encode(Math.min(1, Math.max(0, v)));
  return [
    channel(4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z),
    channel(-1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z),
    channel(-0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z),
  ];
}

/** `fg` drawn over `bg` at the given opacity. */
export function mix(fg: Rgb, bg: Rgb, alpha: number): Rgb {
  return [0, 1, 2].map((i) => fg[i] * alpha + bg[i] * (1 - alpha)) as Rgb;
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: Rgb, b: Rgb): number {
  const luminance = (c: Rgb) =>
    0.2126 * decode(c[0]) + 0.7152 * decode(c[1]) + 0.0722 * decode(c[2]);
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/**
 * Colour of a CSS variable as the cascade resolves it: the last matching declaration wins, and
 * `.dark` falls back to `:root`. A translucent colour is drawn over `on`.
 */
export function readToken(
  css: string,
  theme: ":root" | ".dark",
  name: string,
  hue: number,
  on: Rgb = [1, 1, 1],
): Rgb {
  let value: string | undefined;
  for (const [, selector, body] of css.matchAll(/^ *(:root|\.dark) \{([^}]*)\}/gm)) {
    if (selector === ".dark" && theme !== ".dark") continue;
    value = body.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1] ?? value;
  }
  const parts = value?.match(/^oklch\(([\d.]+) ([\d.]+) (\S+?)(?: \/ ([\d.]+)%)?\)$/);
  if (!parts) throw new Error(`--${name} is not a plain oklch() colour in ${theme}: ${value}`);
  const color = oklch(
    Number(parts[1]),
    Number(parts[2]),
    parts[3].startsWith("var") ? hue : Number(parts[3]),
  );
  return parts[4] ? mix(color, on, Number(parts[4]) / 100) : color;
}
