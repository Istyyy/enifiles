# FOOTER.md — Lucidao-style Footer

> Self-contained implementation reference. Source: one desktop screenshot (1192 × 743 px) of the footer.
> Label legend: **[V]** = measured/sampled directly from the screenshot pixels. **[E]** = visual estimate. **[R]** = recommendation, NOT observed in the reference.

---

## 1. Overview

A minimalist, typography-driven footer in two stacked zones:

1. **Top bar** — tiny monospace uppercase text: brand label at far left, three link columns, and a row of four social icons at far right.
2. **Wordmark** — a gigantic sans-serif wordmark (`LUCIDAO`) spanning the container width, anchored to the bottom. It is painted with a diagonal dark-navy → light-grey gradient and **fades out to transparent toward the right**, so the last letters ("A", "O") nearly dissolve into the background.

Between the two zones is a large empty band (~350 px at the captured viewport). There are no borders, cards, dividers, newsletter form, or copyright line visible in the capture.

Design direction: editorial / technical, monochrome, very low contrast background, extreme scale contrast between 12 px mono text and ~290 px wordmark.

Visual hierarchy: (1) giant wordmark → (2) link columns → (3) social icons / brand label.

---

## 2. Design Reference

| Item | Value |
|---|---|
| Screenshot size | 1192 × 743 px **[V]** |
| Viewport type | Desktop only |
| Scale factor | Unknown. All px values below are in screenshot pixels; treat as CSS px at ~1192 px viewport width |
| Footer bottom edge | Not visible (capture is cropped; wordmark baseline is 38 px above image bottom) |
| Mobile / tablet | **Not provided** — see §8 |

---

## 3. Footer Structure

Only elements actually visible:

| # | Element | Content | Position |
|---|---|---|---|
| 1 | Brand label | `LUCIDAO` (text, mono, uppercase) | Top-left, x=27 |
| 2 | Link column A | `LCD TOKENOMICS`, `GOVERNANCE`, `FAQS` | x=219 |
| 3 | Link column B | `PROPOSALS DISCUSSION`, `PROPOSALS VOTING` | x=507 |
| 4 | Link column C | `GITHUB`, `DISCLAIMER`, `WHITEPAPER`, `AUDIT` | x=796 |
| 5 | Social icons | X (Twitter), Medium, Discord, Telegram | Top-right, x≈1048–1158 |
| 6 | Wordmark | `LUCIDAO` giant, gradient + fade (letters L U C I D A visible; O fully faded) | Bottom, x=25 → ~container right |

**Not present in reference (do not add):** newsletter, address/contact block, copyright line, legal row, dividers, logo image.

**Order of reading / DOM order [R]:** brand → link columns A, B, C → social icons → wordmark (decorative).

---

## 4. Layout & Grid System

### Top bar
- Horizontal layout: brand + 3 link columns + socials.
- Link column left edges: **219, 507, 796** px **[V]** → column pitch ≈ **288.5 px** (≈ 24.2 % of 1192 px) **[V]**.
- Brand → column A gap is smaller (~192 px), so brand sits in a narrower first track **[V]**.
- Socials right-aligned; right edge of last icon at x=1158 → right inset ≈ **34 px** **[V]**.
- Left inset: brand text at x=27, wordmark at x=25 → ≈ **25 px** **[V]** (≈ 2.1 % of width).
- Container is effectively **full-width with ~25 px side padding**; no max-width centering observed (only one viewport). **[E]**

Suggested grid reproducing the measurements **[E]**:

```css
.footer-top {
  display: grid;
  grid-template-columns: 193px repeat(3, 288.5px) 1fr; /* brand | A | B | C | socials */
  column-gap: 0;
  padding: 51px 34px 0 25px;
}
/* Fluid alternative */
.footer-top--fluid {
  display: grid;
  grid-template-columns: 1fr repeat(3, 1.5fr) 1fr;
}
```

### Vertical
| Item | y (px) |
|---|---|
| Top of brand label glyphs | 51 **[V]** |
| Top of first link row glyphs | 56 **[V]** |
| Row pitch of link lists | ≈ 28.5 px **[V]** (rows at 56, 84.5, 113, 141) |
| Last link row (AUDIT) bottom | 148 **[V]** |
| Wordmark top (cap) | 498 **[V]** |
| Wordmark baseline | ≈ 702–705 **[V]** |
| Image bottom | 743 |

Gap between last link and wordmark top ≈ **350 px** **[V]** — likely driven by viewport height or fixed `min-height`; see §8.

Brand label baseline is ~5 px **higher** than the link rows' baseline (brand 51–59 vs links 56–64) **[V]** — keep this offset.

---

## 5. Color Palette

| Role | Value | Status |
|---|---|---|
| Background (top region, y < ~290) | `#E6E9F2` | **[V]** sampled |
| Background (lower region, y > ~292) | `#E9E9F3` | **[V]** sampled |
| Text / icons | `#000000` (pure black glyph pixels sampled) | **[V]** |
| Wordmark gradient — darkest (bottom of "U") | `#232637` | **[V]** |
| Wordmark — "C" mid | `#4B4E5F` | **[V]** |
| Wordmark — "L" bottom | `#5F6170` | **[V]** |
| Wordmark — "L" top | `#999BA8` | **[V]** |
| Wordmark — "D" | `#A9ABB7` – `#ADADB7` | **[V]** |
| Wordmark — "A" | `#CACCD8` and fading to bg | **[V]** |
| Link hover / focus / divider colors | none observable | — |

Notes
- The background has a **barely perceptible tonal step** (`#E6E9F2` → `#E9E9F3`) around y≈288–292 with no visible line. Likely a very subtle gradient/overlay boundary. Implement as an optional ±3-level shift; ignoring it is visually harmless. **[E]**
- Text appears pure black on near-white lavender: contrast ratio ≈ 18:1.

---

## 6. Typography

### Top-bar text
| Property | Value | Status |
|---|---|---|
| Family | Monospace, grotesque-style (resembles JetBrains Mono / IBM Plex Mono / Geist Mono) | **[E]** exact font unknown |
| Size | **12 px** | **[E]** from cap-height 8 px and advance ≈ 7.2 px/char (14 chars = 101 px) **[V]** |
| Weight | 400 (regular) | **[E]** |
| Transform | UPPERCASE | **[V]** |
| Letter-spacing | 0 / normal | **[E]** |
| Line-height / row pitch | ≈ 28.5 px (≈ 2.4 × font-size) | **[V]** pitch |
| Colour | `#000` | **[V]** |

### Wordmark
| Property | Value | Status |
|---|---|---|
| Family | Neo-grotesque / geometric sans, solid heavy-medium weight (Inter Display / Neue Montreal / Söhne-like) | **[E]** |
| Cap height | ≈ 205 px (498 → 703) | **[V]** |
| Font-size | ≈ 285–290 px (≈ **24vw** at 1192 px) | **[E]** (cap-height ≈ 0.71 em) |
| Weight | ~500–600 | **[E]** |
| Case | UPPERCASE: `LUCIDAO` | **[V]** (O inferred; fully transparent in capture) |
| Letter-spacing | Tight/default (≈ 0 to −0.01em) | **[E]** |
| Width behaviour | Full word spans container width (LUCIDA ≈ 925 px + O ≈ 200 px ≈ 1140 px ≈ container width) | **[E]** |
| Fill | Linear gradient + horizontal fade mask | see §7 |

---

## 7. Spacing & Dimensions

| Token | Value | Status |
|---|---|---|
| Side padding (left) | 25 px | **[V]** |
| Side padding (right) | ~34 px | **[V]** |
| Top padding to first text | ~51 px | **[V]** |
| Link row pitch | 28.5 px | **[V]** |
| Column pitch | 288.5 px | **[V]** |
| Social icon box widths | X ≈ 12×13, Medium ≈ 22×12, Discord ≈ 19×13, Telegram ≈ 13×11 px (glyph bboxes) | **[V]** |
| Social icon centre-to-centre | ≈ 32–33 px (centres ≈ 1054, 1087, 1120, 1152) | **[V]** |
| Social icon visual size | ≈ 16–18 px high container | **[E]** |
| Wordmark bottom margin | ≈ 38–40 px from bottom of captured frame | **[V]** (footer's own bottom padding unknown) |
| Top-bar → wordmark gap | ≈ 350 px | **[V]** |

### Wordmark gradient & fade **[E]**
Observed: darkest at the bottom of the left-centre letters (U), lighter toward the top of each letter and toward the right; "D" is mid-grey with a diagonal slice cut through it; "A" is very pale; "O" invisible.

```css
.footer-wordmark {
  font-size: 24vw;               /* ≈ 286px at 1192px viewport */
  line-height: 0.8;
  font-weight: 500;
  text-transform: uppercase;
  white-space: nowrap;
  background-image:
    linear-gradient(to top right, #232637 0%, #5F6170 35%, #A9ABB7 70%, #E9E9F3 100%);
  -webkit-background-clip: text;
          background-clip: text;
  color: transparent;
  /* horizontal fade to the right */
  -webkit-mask-image: linear-gradient(to right, #000 0%, #000 45%, transparent 85%);
          mask-image: linear-gradient(to right, #000 0%, #000 45%, transparent 85%);
}
```

**Diagonal cut:** the "D" has a thin diagonal gap through its stem/bowl (around x≈620–780) and the "A" appears sliced diagonally. This looks like a mask/animation effect (e.g., a moving diagonal slit or reveal) captured mid-state. Behaviour is **not verifiable** from one frame — treat as optional decoration (§9).

---

## 8. Responsive Behavior

**Only a desktop screenshot (≈1192 px) was provided. Nothing below is verified.**

### Desktop (≈1192 px) — **[V]/[E]** as documented above.

### Tablet (~768–1023 px) — **[R]**
- Keep brand + links on a grid; allow link columns to wrap: `grid-template-columns: repeat(3, 1fr)`, socials move to a second row, left-aligned.
- Wordmark stays `~24vw`, full width.

### Mobile (< 768 px) — **[R]**
- Stack: brand → link columns (2 columns or 1) → socials → wordmark.
- Keep 12 px mono text; row pitch ~28 px acceptable for touch (≥ 24 px target).
- Reduce side padding to ~16–20 px.
- Wordmark stays proportional to viewport width (`vw`-based) so the full word still fits; keep the right fade.
- Reduce the large vertical gap (350 px → ~64–120 px).

```css
@media (max-width: 1023px) {
  .footer-top { grid-template-columns: repeat(3, 1fr); row-gap: 32px; padding: 32px 20px 0; }
  .footer-brand { grid-column: 1 / -1; }
  .footer-social { grid-column: 1 / -1; justify-content: flex-start; }
}
@media (max-width: 599px) {
  .footer-top { grid-template-columns: repeat(2, 1fr); }
  .footer-wordmark-wrap { margin-top: 80px; }
}
```

The ~350 px gap in the reference likely comes from viewport-height-based sizing (footer filling the screen). **Unknown**; reproduce with `min-height: 100vh` on the footer with `display:flex; flex-direction:column; justify-content:space-between` if full-screen behavior is desired. **[R]**

---

## 9. Interactive Elements

**Observed:** none (static screenshot). No hover, focus, or active styles are visible. Links show no underline, no colour difference, no icons beside them.

**Recommended (not observed) [R]:**
- Links: `color: inherit; text-decoration: none;` with hover → underline or `opacity: .6` (150 ms ease).
- Social icons: open in new tab, `rel="noopener noreferrer"`, hover `opacity: .6`.
- Visible `:focus-visible` outline: `2px solid #000; outline-offset: 3px`.
- Optional: diagonal-slice animation on the wordmark (the cut visible in "D" / "A") — implement only if requested; it is unverified.
- Link targets are unknown; use placeholder `href="#"` or project-specific URLs. Link labels are as in §3.

---

## 10. Component Architecture

```
Footer
├── FooterContainer
│   ├── FooterTop
│   │   ├── FooterBrand            ("LUCIDAO" text label)
│   │   ├── FooterNav              (3 × FooterLinkColumn)
│   │   │   └── FooterLinkColumn   (ul > li > a)
│   │   └── FooterSocialLinks      (X, Medium, Discord, Telegram)
│   └── FooterWordmark             (decorative giant text, aria-hidden)
```

Only these components are justified by the reference. No `FooterBottom`, `Newsletter`, or `Copyright` component exists in the capture.

---

## 11. Implementation Guidelines

### Semantic HTML
```html
<footer class="footer">
  <div class="footer__container">
    <div class="footer__top">
      <p class="footer__brand">Lucidao</p>

      <nav class="footer__nav" aria-label="Footer">
        <ul class="footer__col">
          <li><a href="#">LCD Tokenomics</a></li>
          <li><a href="#">Governance</a></li>
          <li><a href="#">FAQs</a></li>
        </ul>
        <ul class="footer__col">
          <li><a href="#">Proposals Discussion</a></li>
          <li><a href="#">Proposals Voting</a></li>
        </ul>
        <ul class="footer__col">
          <li><a href="#">GitHub</a></li>
          <li><a href="#">Disclaimer</a></li>
          <li><a href="#">Whitepaper</a></li>
          <li><a href="#">Audit</a></li>
        </ul>
      </nav>

      <ul class="footer__social">
        <li><a href="#" aria-label="X (Twitter)">…svg…</a></li>
        <li><a href="#" aria-label="Medium">…svg…</a></li>
        <li><a href="#" aria-label="Discord">…svg…</a></li>
        <li><a href="#" aria-label="Telegram">…svg…</a></li>
      </ul>
    </div>

    <div class="footer__wordmark" aria-hidden="true">Lucidao</div>
  </div>
</footer>
```

### Base CSS (desktop, matches measurements)
```css
.footer {
  background: var(--footer-background);
  color: var(--footer-text);
  font-family: var(--footer-font-mono);
  font-size: var(--footer-font-size);
  text-transform: uppercase;
  overflow: hidden;
  min-height: 100vh;               /* [R] reproduces large gap */
  display: flex;
}
.footer__container {
  width: 100%;
  padding: 0 34px 38px 25px;
  display: flex; flex-direction: column; justify-content: space-between;
}
.footer__top {
  display: grid;
  grid-template-columns: 193px 1fr 34px;   /* simplified: brand | nav | socials */
  padding-top: 51px;
}
.footer__nav { display: grid; grid-template-columns: repeat(3, 288.5px); }
.footer__col { list-style: none; margin: 0; padding: 0; }
.footer__col li { line-height: 28.5px; }
.footer__col a, .footer__social a { color: inherit; text-decoration: none; }
.footer__brand { margin: 0; transform: translateY(-5px); }   /* brand sits ~5px above links */
.footer__social { display: flex; gap: 14px; list-style: none; margin: 0; padding: 0; align-items: center; justify-self: end; }
.footer__social svg { height: 16px; width: auto; fill: currentColor; }
```
(Use the `.footer__wordmark` gradient CSS from §7.)

### Notes
- Layout: CSS Grid for the top bar, Flexbox for socials and vertical distribution.
- Icons: inline SVG with `fill: currentColor` (solid, single-colour, monochrome glyphs: X, Medium "●●|", Discord, Telegram paper-plane).
- The wordmark must not cause horizontal scrolling → `overflow: hidden` on footer, `white-space: nowrap`.
- Fit-to-width: `font-size: 24vw` is an estimate; tune so "LUCIDA" ends ≈ 77 % of container width and "O" reaches the right edge before fading.
- No framework assumed.

---

## 12. Accessibility Guidelines

- Wrap footer navigation in `<nav aria-label="Footer">`; lists for link groups.
- Social links need `aria-label` (icon-only); mark SVGs `aria-hidden="true"`.
- Wordmark is decorative: `aria-hidden="true"` (the brand name already exists as text).
- Text contrast is high (black on `#E6E9F2`), but the faded "A"/"O" are intentionally low-contrast — decorative only.
- 12 px uppercase mono text is small; keep user-zoom enabled and use `rem` where possible (12 px = 0.75rem). Ensure link hit areas ≥ 24 × 24 px (row pitch 28.5 px helps).
- Provide visible `:focus-visible` states (not present in reference).
- Respect `prefers-reduced-motion` for any optional wordmark animation.

---

## 13. Design Tokens

```css
:root {
  /* Colors */
  --footer-background: #E6E9F2;          /* [V] top region */
  --footer-background-lower: #E9E9F3;    /* [V] below ~y=290, optional */
  --footer-text: #000000;                /* [V] */
  --footer-wordmark-dark: #232637;       /* [V] */
  --footer-wordmark-mid: #5F6170;        /* [V] */
  --footer-wordmark-light: #A9ABB7;      /* [V] */
  --footer-wordmark-faint: #CACCD8;      /* [V] */

  /* Typography */
  --footer-font-mono: "JetBrains Mono", "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace; /* [E] */
  --footer-font-sans: "Inter", "Helvetica Neue", Arial, sans-serif;                                        /* [E] */
  --footer-font-size: 12px;              /* [E] */
  --footer-link-row-pitch: 28.5px;       /* [V] */
  --footer-wordmark-size: 24vw;          /* [E] */
  --footer-wordmark-weight: 500;         /* [E] */

  /* Spacing */
  --footer-padding-left: 25px;           /* [V] */
  --footer-padding-right: 34px;          /* [V] */
  --footer-padding-top: 51px;            /* [V] */
  --footer-column-pitch: 288.5px;        /* [V] */
  --footer-brand-column: 193px;          /* [V] */
  --footer-social-gap: 14px;             /* [E] */
  --footer-social-icon-height: 16px;     /* [E] */
  --footer-wordmark-bottom-gap: 38px;    /* [V] */
}
```

---

## 14. Visual Fidelity Checklist

- [ ] Background is a flat, near-white lavender (`#E6E9F2`), no borders or dividers
- [ ] Top-bar text: 12 px monospace, uppercase, black, no underline
- [ ] Brand label at x≈25–27, sits ~5 px higher than link baselines
- [ ] Three link columns start at x≈219 / 507 / 796 (pitch ≈ 288 px)
- [ ] Link rows spaced ≈ 28.5 px; column lengths 3 / 2 / 4
- [ ] Four solid black social icons, right-aligned, ~32 px apart, order: X, Medium, Discord, Telegram
- [ ] Large empty vertical gap between link area and wordmark (~350 px at ~743 px viewport height)
- [ ] Wordmark `LUCIDAO` spans container width, cap-height ≈ 17 % of container width
- [ ] Diagonal dark-navy (bottom/left-centre) → light-grey gradient on the text
- [ ] Right-side horizontal fade: "A" very pale, "O" invisible
- [ ] Wordmark bottom is near the bottom of the footer (≈ 38 px margin)
- [ ] No extra sections added (no newsletter, no copyright, no cards)

---

## 15. Assumptions & Limitations

1. **Single viewport.** Only a ~1192 px desktop screenshot was available; tablet/mobile behaviour is recommendation only.
2. **Screenshot scale is unknown** (could be a scaled capture). Pixel values may need proportional scaling.
3. **Fonts not identifiable with certainty.** The mono and sans families are visual guesses; replace with the real fonts if the source is available.
4. **Cropped bottom.** The footer may continue below the capture (e.g., copyright/legal row). None was visible, so none is documented.
5. **Wordmark `O`** is inferred from the brand name `LUCIDAO`; it is fully faded in the reference.
6. **Diagonal cut in "D"/"A"** may be a transient animation frame or static masked effect; the behaviour is unknown.
7. **Subtle background step** at y≈290 (`#E6E9F2` → `#E9E9F3`) may be a page-section boundary rather than part of the footer.
8. **Hover/focus/active states, link URLs, and transitions** are not observable and are therefore not specified (see §9 recommendations).
9. Exact horizontal grid (e.g., 12-column) could not be confirmed; the column pitch is derived from measured left edges only.