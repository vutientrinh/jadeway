// Builds the Jadeway logo set (DESIGN.md §8): SVG sources + favicon PNGs.
// Copy this file into a scratch folder with `npm i opentype.js @resvg/resvg-js`, then run there:
//   node build-brand.mjs <repo>
// Writes docs/design/brand/* and frontend/public/*. Mark geometry must match frontend/src/components/brand/Logo.tsx.
import fs from "node:fs";
import path from "node:path";
import opentype from "opentype.js";
import { Resvg } from "@resvg/resvg-js";

const root = process.argv[2];
const brandDir = path.join(root, "docs/design/brand");
const pub = path.join(root, "frontend/public");
fs.mkdirSync(brandDir, { recursive: true });

const PRIMARY = "#006967";
const PRIMARY_DARK = "#5dc9c0";
const ON_PRIMARY = "#f9fdfc";
const ON_PRIMARY_DARK = "#031a1b";
const FG = "#132124";
const FG_DARK = "#e9f0f0";

// The mark on a 512 grid: a bag handle standing on the bag's top edge (= the J's bar),
// and a J whose stem ends in a ledger tick.
const HANDLE = "M214 204V162a46 46 0 0 1 92 0v42";
const BAR = "M168 208H344";
const J = "M306 208V302L222 386L156 320";
const RX = 113; // 22 % of 512

const markStrokes = (stroke) => `<g fill="none" stroke="${stroke}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${HANDLE}" stroke-width="34"/>
    <path d="${BAR}" stroke-width="44"/>
    <path d="${J}" stroke-width="44"/>
  </g>`;

const logo = (title = "Jadeway") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="${title}">
  <title>${title}</title>
  <rect width="512" height="512" rx="${RX}" fill="${PRIMARY}"/>
  ${markStrokes(ON_PRIMARY)}
</svg>
`;

// One colour: the square is filled, the mark is cut out (works on any background).
const logoMono = (fill = "#000000") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Jadeway">
  <title>Jadeway</title>
  <mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
    <rect width="512" height="512" fill="#fff"/>
    ${markStrokes("#000")}
  </mask>
  <rect width="512" height="512" rx="${RX}" fill="${fill}" mask="url(#cut)"/>
</svg>
`;

// Favicon: the brand square in light, the dark-theme primary under a dark browser UI.
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <style>
    .bg { fill: ${PRIMARY}; } .mk { stroke: ${ON_PRIMARY}; }
    @media (prefers-color-scheme: dark) { .bg { fill: ${PRIMARY_DARK}; } .mk { stroke: ${ON_PRIMARY_DARK}; } }
  </style>
  <rect class="bg" width="512" height="512" rx="${RX}"/>
  <g class="mk" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${HANDLE}" stroke-width="34"/>
    <path d="${BAR}" stroke-width="44"/>
    <path d="${J}" stroke-width="44"/>
  </g>
</svg>
`;

// Wordmark: "Jadeway" in Be Vietnam Pro 700, tracking -0.02em, outlined (no font dependency).
const fontFile = path.join(
  root,
  "frontend/node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-latin-700-normal.woff",
);
const font = opentype.parse(fs.readFileSync(fontFile).buffer);
const SIZE = 100;
const tracking = -0.02 * SIZE;
let x = 0;
const glyphPaths = [];
for (const ch of "Jadeway") {
  const g = font.charToGlyph(ch);
  glyphPaths.push(g.getPath(x, 0, SIZE).toPathData(2));
  x += (g.advanceWidth / font.unitsPerEm) * SIZE + tracking;
}
x -= tracking;
const bbox = font.getPath("Jadeway", 0, 0, SIZE).getBoundingBox();
// Use cap height / descender from the font so the box is stable regardless of the letters.
const ascent = (font.tables.os2.sCapHeight / font.unitsPerEm) * SIZE;
const descent = Math.max(-bbox.y2, 0) * -1; // bbox.y2 > 0 when a glyph goes below the baseline
const top = -Math.max(ascent, -bbox.y1);
const bottom = Math.max(bbox.y2, 0);
const pad = 2;
const vb = [Math.floor(bbox.x1) - pad, Math.floor(top) - pad, Math.ceil(x - bbox.x1) + pad * 2, Math.ceil(bottom - top) + pad * 2];
void descent;
const wordPath = glyphPaths.join(" ");
const wordmark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(" ")}" role="img" aria-label="Jadeway">
  <title>Jadeway</title>
  <style>
    path { fill: ${FG}; }
    @media (prefers-color-scheme: dark) { path { fill: ${FG_DARK}; } }
  </style>
  <path d="${wordPath}"/>
</svg>
`;

// Lockup: mark + wordmark on one line (mark height = 1.4 x cap height).
const markH = 1.4 * ascent;
const gap = 0.36 * markH;
const scale = markH / 512;
const lockW = markH + gap + vb[2];
const lockup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lockW.toFixed(1)} ${markH.toFixed(1)}" role="img" aria-label="Jadeway">
  <title>Jadeway</title>
  <style>
    .wm { fill: ${FG}; }
    @media (prefers-color-scheme: dark) { .wm { fill: ${FG_DARK}; } }
  </style>
  <g transform="scale(${scale.toFixed(5)})">
    <rect width="512" height="512" rx="${RX}" fill="${PRIMARY}"/>
    ${markStrokes(ON_PRIMARY)}
  </g>
  <path class="wm" transform="translate(${(markH + gap - vb[0]).toFixed(2)} ${((markH + ascent) / 2).toFixed(2)})" d="${wordPath}"/>
</svg>
`;

const write = (dir, name, data) => fs.writeFileSync(path.join(dir, name), data);
for (const dir of [brandDir, pub]) {
  write(dir, "logo.svg", logo());
  write(dir, "logo-mono.svg", logoMono());
  write(dir, "wordmark.svg", wordmark);
}
write(brandDir, "lockup.svg", lockup);
write(brandDir, "favicon.svg", faviconSvg);
write(pub, "favicon.svg", faviconSvg);

// PNG favicons from logo.svg. 180 (apple-touch) gets a full-bleed square: iOS rounds it itself.
const png = (svg, size) =>
  new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();
const fullBleed = logo().replace(`rx="${RX}"`, 'rx="0"');
const sizes = [
  ["favicon-16.png", logo(), 16],
  ["favicon-32.png", logo(), 32],
  ["apple-touch-icon.png", fullBleed, 180],
  ["icon-512.png", logo(), 512],
];
for (const [name, svg, size] of sizes) {
  const buf = png(svg, size);
  write(brandDir, name, buf);
  write(pub, name, buf);
}
// Preview sheet for the review (not shipped).
const preview = path.join(process.cwd(), "preview"); // local review renders, not shipped
fs.mkdirSync(preview, { recursive: true });
fs.writeFileSync(path.join(preview, "logo-256.png"), png(logo(), 256));
fs.writeFileSync(path.join(preview, "mono-256.png"), png(logoMono(), 256));
fs.writeFileSync(path.join(preview, "fav-16x8.png"), new Resvg(logo(), { fitTo: { mode: "width", value: 16 } }).render().asPng());
fs.writeFileSync(path.join(preview, "lockup.png"), new Resvg(lockup, { fitTo: { mode: "height", value: 96 }, background: "#f6fbfb" }).render().asPng());
console.log("wordmark viewBox", vb.join(" "), "lockup", lockW.toFixed(1), markH.toFixed(1));
