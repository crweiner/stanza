---
name: Stanza
description: A minimal personal block theme. Big confident typography on a calm canvas.
colors:
  background: "light-dark(#ffffff, #15171a)"
  foreground: "light-dark(#15171a, #ffffff)"
  secondary-text: "light-dark(#394047, rgba(255,255,255,0.86))"
  tertiary-text: "light-dark(rgba(0,0,0,0.60), rgba(255,255,255,0.64))"
  surface: "light-dark(#f1f3f4, rgba(255,255,255,0.06))"
  border: "light-dark(rgba(0,0,0,0.08), rgba(255,255,255,0.2))"
  brand-accent: "#f49200"
  accent-text: "light-dark(#8a5200, #ffbb55)"
  accent-hover: "#d97f00"
  accent-ink: "#15171a"
  white: "#ffffff"
  tag-clay: "#b05c2e"
  tag-mustard: "#b0871f"
  tag-sage: "#6e7a4a"
  tag-petrol: "#2f5a6f"
  tag-plum: "#6e4b6b"
typography:
  display:
    fontFamily: "Manrope, -apple-system, BlinkMacSystemFont, Segoe UI, Helvetica, Arial, sans-serif"
    fontSize: "clamp(2.5rem, fluid, 4.5rem)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0em"
  headline:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(2rem, fluid, 3.25rem)"
    fontWeight: 800
    lineHeight: 1.1
  title:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(1.5rem, fluid, 1.875rem)"
    fontWeight: 800
    lineHeight: 1.2
  body:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(1.0625rem, fluid, 1.25rem)"
    fontWeight: 450
    lineHeight: 1.7
  lead:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(1.125rem, fluid, 1.5rem)"
    fontWeight: 450
    lineHeight: 1.45
  label:
    fontFamily: "Manrope, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.2
  meta:
    fontFamily: "Manrope, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
  code:
    fontFamily: "JetBrains Mono, Menlo, Consolas, monospace"
    fontSize: "0.875rem"
    lineHeight: 1.65
rounded:
  none: "0"
  chip: "24px"
  button: "40px"
  pill: "72px"
spacing:
  "10": "4px"
  "20": "8px"
  "30": "12px"
  "40": "16px"
  "60": "24px"
  "80": "32px"
  "120": "48px"
  "160": "64px"
  "200": "80px"
components:
  button-primary:
    backgroundColor: "{colors.brand-accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.button}"
    padding: "0.5625rem 1.25rem"
    typography: "{typography.label}"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.accent-ink}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.button}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.button}"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "50%"
    size: "36px"
  code-block:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    padding: "{spacing.80}"
---

# Design System: Stanza

<!-- Scan-mode DESIGN.md, extracted from theme.json, style.css, assets/css/blocks/, blocks/ and the brand source in "Stanza Design System (Remix)/README.md". theme.json is the normative source; when this file and theme.json disagree, theme.json wins and this file is stale. -->

## Overview

**Creative North Star: "The Calm Canvas"**

Stanza is a single author's room. One big personality on the home page, one giant title at the top of a post, one invitation at the bottom to subscribe. The reader hears one voice, so the interface stays out of its way: a near-white (or near-black) canvas, heavy 800-weight Manrope headings, relaxed body text, and a single warm orange accent used sparingly.

Density is low and spacing does the work that borders and shadows do elsewhere. Cards have no border, no radius and no shadow; they are separated by generous gaps. Nothing is sticky except the author meta column on a post. Stanza never draws: no textures, patterns or illustrations. Imagery comes from the publisher and is full-bleed when used.

The whole design is expressed through WordPress primitives: theme.json presets, block supports, block style variations, per-block CSS in `assets/css/blocks/` and four build-less custom blocks. Hand-written CSS is budgeted, and every rule is listed in CSS-REPORT.md.

**Key Characteristics:**
- Weight 800 display type at fluid sizes up to 4.5rem, line-height 1.
- One accent (orange #f49200), mode-stable across light and dark.
- Light and dark mode through `light-dark()` palette values and `color-scheme`, never duplicated rules.
- Flat surfaces; shadows are opt-in for hover, menus and dialogs.
- Hover is signalled by opacity (0.7–0.8), 0.2s linear.

## Colors

A neutral canvas that inverts between modes, plus one warm accent and five muted earth tones reserved for tags.

### Primary
- **Ember Orange** (brand-accent): button fills, the left rule on quotes, pullquotes and code blocks, the content-link underline, text selection, and focus outlines on always-dark surfaces. Its contrast against white is low (about 2.3:1), so it is a fill and decoration colour, not a text colour on light backgrounds.
- **Ember Text** (accent-text): the accent wherever it must be read or seen against the canvas: small project labels and every focus ring (6.4:1 on white, 10.7:1 on the dark canvas). Surfaces that are always dark (the overlay header on imagery, covers, the open drawer) keep Ember Orange for focus.
- **Burnt Ember** (accent-hover): the button fill on hover.
- **Ink** (accent-ink): text on an orange fill, in both modes.

### Neutral
- **Canvas** (background): page background; white in light mode, #15171a in dark.
- **Ink Body** (foreground): headings, links, primary text.
- **Slate** (secondary-text): long-form post content, so headings stand out from body.
- **Whisper** (tertiary-text): dates, captions, citations, footer meta.
- **Mist** (surface): secondary buttons, code blocks, quiet panels.
- **Hairline** (border): every 1px rule, outline buttons, separators.

### Tag accents
**Clay, Mustard, Sage, Petrol, Plum**: starter fills for category pills, and per-category details only. The owner can assign them to any category in Appearance > Stanza. They are mode-stable and never used for UI chrome.

### Named Rules
**The One Accent Rule.** Orange is the only UI accent. It marks action (buttons), emphasis rules (quote and code borders) and focus. Tag colours never stand in for it. Where orange has to meet a contrast floor on the canvas (text, focus rings) it uses the darker Ember Text shade.

**The Mode-Stable Accent Rule.** Fill accents and tag colours do not change between light and dark mode; only the neutrals and Ember Text (darker on light, lighter on dark) shift.

## Typography

**Display Font:** Manrope (variable, 100–1000), with the system UI stack as fallback
**Body Font:** Manrope
**Label/Mono Font:** JetBrains Mono for code; style variations swap the whole stack to Libre Baskerville (serif.json) or JetBrains Mono (mono.json).

**Character:** A single confident geometric sans carries everything. Hierarchy comes from weight and size extremes, not from pairing.

### Hierarchy
- **Display** (800, up to 4.5rem, 1.0): hero headlines and the single-post title.
- **Headline** (800, up to 3.25rem, 1.1): h2, section openers, the typographic feed's titles.
- **Title** (800, up to 1.875rem, 1.2): h3 and card titles.
- **Body** (450, up to 1.25rem, 1.7): post content in a 760px column.
- **Lead** (450, up to 1.5rem, 1.45): standfirsts and quotes.
- **Label** (700, 0.9375rem): navigation, buttons, login link.
- **Meta** (500, 0.875rem): dates, captions, citations.

### Named Rules
**The Heavy Heading Rule.** Every heading is weight 800. A heading at 600 or 700 reads as a mistake in this system.

**The Fluid-Only Rule.** Type scales with `clamp()` through WordPress fluid presets; sizes never jump at a breakpoint.

## Layout

Content sits in a 760px column; wide alignments run to 1440px. Root padding is a fluid gap of `clamp(24px, …, 48px)` and root-padding-aware alignments are on. Spacing uses nine presets from 4px to 80px; feed sections use a 80–160px fluid gap. Single posts use a 12-column grid (meta sidebar in columns 1–3, sticky; body to the right) that collapses to one column below 992px. The header is a flex row: site title, centred desktop navigation, then icon buttons, CTAs and the drawer toggle. The navigation drawer replaces the desktop menu below 768px.

## Elevation & Depth

Flat by default. Depth comes from tonal contrast (Mist surface on Canvas) and spacing. Two shadow presets exist for hover lifts, menus and dialogs only.

### Shadow Vocabulary
- **Card** (`0 1px 2px rgba(0,0,0,0.04), 0 6px 18px -8px rgba(0,0,0,0.16)`): opt-in resting elevation.
- **Lift** (`0 4px 8px rgba(0,0,0,0.06), 0 14px 36px -12px rgba(0,0,0,0.22)`): hover and overlays.

### Named Rules
**The Spacing-Not-Lines Rule.** Feed cards have no border, radius or shadow; whitespace separates them.

## Shapes

Rectangular content, rounded controls. Buttons are fully rounded (40px), chips and tag pills 24px, the subscribe pill 72px, icon buttons circular. Borders are always 1px Hairline. Quotes, pullquotes and code blocks carry a 4px orange left rule as their signature mark.

## Components

### Buttons
- **Shape:** fully rounded (40px).
- **Primary:** Ember Orange fill, Ink text, 700 weight, 0.5625rem × 1.25rem padding, no wrapping.
- **Hover / Focus:** fill darkens to Burnt Ember; focus draws a 2px solid Ember Text outline offset 2px.
- **Outline:** transparent with a 1px Hairline border and Ink Body text.
- **Secondary:** Mist fill with Ink Body text.

### Category pills
- Solid fill in the category's color, chip radius (24px), no border. Default fill is Ember Orange.
- One fill in both modes. Text is white or #15171a, worked out from the fill to reach 4.5:1 (pure black for the few mid-tones where neither does).
- **Hover / Focus:** underline; focus adds the 2px Ember Text outline.
- On parallax cards, labels stay white outlines over the image.

### Icon buttons
- 48px circle, transparent, 20px stroked icon, hover opacity 0.7, 2px Ember Text focus outline. Used for search and the colour-mode toggle.

### Cards
- **Corner Style:** none.
- **Background:** Canvas.
- **Shadow Strategy:** none at rest (see Elevation).
- **Variants:** Classic (image right, text left, 16:9), Typographic (no image, headline-size title), Parallax (full-bleed image under a dark scrim, white text bottom-left, at least 480px tall).

### Inputs / Fields
- The subscribe form is a single pill: field and button sit inside one rounded surface. Comment and search fields use 1px borders.

### Navigation
- 700 weight at 0.9375rem, no underline, centred in the header on desktop. Below 768px a full-screen drawer (stanza/nav-drawer) shows the menu at a fluid `clamp(1.875rem, 8vw, 2.75rem)`. The footer repeats the menu at the small size.

### Overlay header
- On hero home templates the header sits over the image in white text (`stanza-header-overlay`), absolutely positioned; the hero scrim keeps it legible.

## Do's and Don'ts

### Do:
- **Do** express new styling through theme.json presets, block supports or block style variations first; hand-written CSS is a last resort and goes in CSS-REPORT.md.
- **Do** keep every heading at weight 800 and every size on a fluid preset.
- **Do** use palette slugs (`brand-accent`, `tertiary-text`) rather than raw values in markup.
- **Do** define any new mode-dependent colour with `light-dark()` in the palette.
- **Do** record deliberate visual changes in DRIFT-LOG.md.

### Don't:
- **Don't** set body or small text in Ember Orange on a light background; it fails contrast.
- **Don't** add borders, radii or shadows to feed cards.
- **Don't** make the header fixed or sticky.
- **Don't** add textures, patterns or illustrations; Stanza never draws.
- **Don't** use tag colours for buttons, links or other UI chrome.
