import { describe, expect, it } from "vitest";
import css from "@/index.css?raw";
import { accents } from "./accent";
import { contrast, mix, type Rgb, readToken } from "./contrast";

const white: Rgb = [1, 1, 1];
const black: Rgb = [0, 0, 0];

describe.each(accents.map((a) => [a.id, a.hue] as const))("%s accent", (_id, hue) => {
  it.each([":root", ".dark"] as const)("meets WCAG AA in %s", (theme) => {
    const t = (name: string, on?: Rgb) => readToken(css, theme, name, hue, on);
    const text = (fg: Rgb, bg: Rgb) => expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    const shape = (fg: Rgb, bg: Rgb) => expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);

    text(t("primary-foreground"), t("primary"));
    // Button hover: see --primary-hover.
    text(t("primary-foreground"), t("primary-hover"));
    for (const surface of ["background", "card", "muted"]) {
      text(t("foreground"), t(surface));
      text(t("muted-foreground"), t(surface));
      text(t("primary"), t(surface));
      shape(t("ring"), t(surface));
    }
    text(t("highlight-foreground"), t("highlight"));

    // Destructive buttons draw their own colour over a 10-20% tint, hover included of it.
    const card = t("card");
    text(t("destructive"), card);
    text(t("destructive"), mix(t("destructive"), card, theme === ".dark" ? 0.2 : 0.15));

    shape(t("input", card), card);
    shape(t("input", t("background")), t("background"));

    const sidebar = t("sidebar");
    text(mix(t("sidebar-foreground"), sidebar, 0.65), sidebar);
    shape(t("sidebar-ring"), sidebar);
  });
});

it("measures the reference contrast of black on white", () => {
  expect(contrast(white, black)).toBeCloseTo(21, 5);
});
