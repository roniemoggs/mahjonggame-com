---
version: alpha
name: 1win Analysis & Web Design Guidelines
description: An analysis of 1win's design language combined with modern web design & accessibility guidelines — a high-contrast, near-black casino & sportsbook aesthetic built on Inter and Japanese web-safe font stacks, vivid action green and electric blue accents, dense game-tile carousels, and strict WCAG 2.1 AA/AAA compliance for touch targets, contrast ratios, and keyboard navigation.

colors:
  primary: "#00b24b"
  primary-accessible: "#008f3c"
  secondary: "#0075ff"
  on-primary: "#ffffff"
  on-primary-dark: "#000000"
  canvas: "#141415"
  surface: "#2e3035"
  surface-hover: "#383a40"
  surface-active: "#25272b"
  hairline: "#2d2f33"
  hairline-focus: "#0075ff"
  ink: "#f0f2f5"
  muted: "#9aa1b1"
  faint: "#53575f"
  black: "#000000"
  focus-ring: "#0075ff"

typography:
  display:
    fontFamily: Inter, "Noto Sans JP", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Meiryo", sans-serif
    fontSize: 33px
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: 0
  heading:
    fontFamily: Inter, "Noto Sans JP", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Meiryo", sans-serif
    fontSize: 20px
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: 0
  title:
    fontFamily: Inter, "Noto Sans JP", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Meiryo", sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0
  body:
    fontFamily: Inter, "Noto Sans JP", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Meiryo", sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: 0
  ui:
    fontFamily: Inter, "Noto Sans JP", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Meiryo", sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0
  caption:
    fontFamily: Inter, "Noto Sans JP", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Meiryo", sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 10px
  xl: 12px
  card: 16px
  full: 999px

spacing:
  xxs: 2px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  xxl: 24px
  xxxl: 32px
  touch-min: 44px

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    minHeight: "{spacing.touch-min}"
    hoverBrightness: "1.1"
    focusRing: "2px solid {colors.focus-ring}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    minHeight: "{spacing.touch-min}"
    hoverBrightness: "1.1"
    focusRing: "2px solid {colors.primary}"
  button-tertiary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "8px 16px"
    minHeight: "{spacing.touch-min}"
    hoverBackground: "{colors.surface-hover}"
    focusRing: "2px solid {colors.focus-ring}"
  button-ghost:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
    minHeight: "{spacing.touch-min}"
    hoverBackground: "{colors.surface-hover}"
    focusRing: "2px solid {colors.focus-ring}"
  pill-badge:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  pill-outline:
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.title}"
    rounded: "{rounded.full}"
    padding: "6px 14px"
    minHeight: "{spacing.touch-min}"
  top-nav:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    padding: "8px 16px"
    minHeight: "56px"
  sidebar-rail:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.muted}"
    padding: "8px"
  game-tile:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    aspectRatio: "3/4"
  hero-banner:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "24px"
  promo-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
  feature-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.card}"
    padding: "16px"
  feature-card-elevated:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
    boxShadow: "0 8px 24px -4px rgba(0,0,0,0.45)"
  bet-odds-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    minHeight: "{spacing.touch-min}"
  betslip-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
  text-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    placeholderColor: "{colors.muted}"
    borderColor: "{colors.hairline}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    minHeight: "{spacing.touch-min}"
    focusBorderColor: "{colors.focus-ring}"
  footer:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.muted}"
    borderColor: "{colors.hairline}"
    padding: "32px 16px"

  # ─── Illustrative Vertical Examples ───
  ex-pricing-tier:
    description: "Default Pricing tier card. Re-uses feature-card chrome with brand canvas-soft surface."
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.card}"
    padding: "{spacing.lg}"
  ex-pricing-tier-featured:
    description: "Featured/highlighted tier — polarity-flipped surface."
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-primary-dark}"
    rounded: "{rounded.card}"
    padding: "{spacing.lg}"
  ex-product-selector:
    description: "What's Included summary card."
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "{spacing.lg}"
  ex-cart-drawer:
    description: "Subscription summary drawer."
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "{spacing.lg}"
    item-divider: "{colors.hairline}"
  ex-app-shell-row:
    description: "Sidebar nav row inside the App Shell example. Active state uses brand primary."
    backgroundColor: "{colors.canvas}"
    activeIndicator: "{colors.primary}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm} {spacing.md}"
    minHeight: "{spacing.touch-min}"
  ex-data-table-cell:
    description: "Default data-table th + td chrome."
    headerBackground: "{colors.surface}"
    headerTypography: "{typography.caption}"
    bodyTypography: "{typography.body}"
    cellPadding: "{spacing.sm} {spacing.md}"
    rowBorder: "{colors.hairline}"
  ex-auth-form-card:
    description: "Sign-in / sign-up card."
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "{spacing.lg}"
  ex-modal-card:
    description: "Modal dialog surface with elevated shadow."
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "{spacing.lg}"
  ex-empty-state-card:
    description: "Empty-state illustration frame."
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "{spacing.xxl}"
    captionTypography: "{typography.body}"
  ex-toast:
    description: "Toast notification surface."
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "{spacing.md} {spacing.lg}"
    typography: "{typography.body}"

---

## Overview

1win's design system is an ultra-modern, high-density product surface engineered for gaming, betting, and immersive entertainment. It operates on a near-black foundation (`{colors.canvas}` — #141415), letting vibrant game thumbnails, promotion banners, and live odds deliver high visual energy without turning the chrome into a sensory overload. The interface chrome remains disciplined and restrained: dark slate-grey surfaces (`{colors.surface}` — #2e3035), hairline boundaries (`{colors.hairline}` — #2d2f33), and crisp off-white text (`{colors.ink}` — #f0f2f5).

Two action colors carry the interactive hierarchy:
1. **Action Green** (`{colors.primary}` — #00b24b): Reserved for primary calls-to-action (Registration, Confirm, Bet, Agari/Win triggers).
2. **Electric Blue** (`{colors.secondary}` — #0075ff): Used for secondary actions (Log In, Navigation Pills, Active Tabs, Interactive Odds, and Informational Highlights).

To ensure this system succeeds on the modern web, this specification pairs 1win's high-energy aesthetic with **international web design guidelines**: WCAG 2.1 AA/AAA contrast ratios, resilient multilingual font stacks (including Japanese CJK support), minimum 44px mobile touch targets, accessible keyboard focus rings, and responsive layout scaling.

---

## Web Design Guidelines & Accessibility Standards (WCAG 2.1)

Web design guidelines dictate that an interface must be **Perceivable, Operable, Understandable, and Robust**. Dark high-density gaming interfaces frequently suffer from poor contrast, cramped touch targets, and missing keyboard navigation states. The following rules govern all implementations:

### 1. Contrast Ratios & Color Accessibility Matrix

| Foreground Color | Background Surface | Contrast Ratio | WCAG Compliance Level | Usage Guideline |
|---|---|---|---|---|
| **Ink** (`#f0f2f5`) | **Canvas** (`#141415`) | **16.42 : 1** | **Passes AAA** (≥ 7:1) | Primary text, titles, headings |
| **Ink** (`#f0f2f5`) | **Surface** (`#2e3035`) | **11.77 : 1** | **Passes AAA** (≥ 7:1) | Card headings, table values, input text |
| **Muted** (`#9aa1b1`) | **Canvas** (`#141415`) | **7.11 : 1** | **Passes AAA** (≥ 7:1) | Secondary body, metadata, footer links |
| **Muted** (`#9aa1b1`) | **Surface** (`#2e3035`) | **5.10 : 1** | **Passes AA** (≥ 4.5:1) | Input placeholders, captions, subtitles |
| **Faint** (`#53575f`) | **Canvas** (`#141415`) | **2.54 : 1** | *Fails for text* | **Strictly non-text:** borders, dividers, disabled states |
| **Dark Ink** (`#000000`) | **Action Green** (`#00b24b`) | **7.47 : 1** | **Passes AAA** (≥ 7:1) | **Recommended for buttons:** small/regular text on green CTAs |
| **White** (`#ffffff`) | **Action Green** (`#00b24b`) | **2.81 : 1** | *Requires bold/display* | Allowable **only** on large bold headings (≥ 18pt) or extrabold CTAs |
| **Accessible Green** (`#008f3c`)| **White** (`#ffffff`) | **4.52 : 1** | **Passes AA** (≥ 4.5:1) | Accessible alternate when white text on green is strictly required |
| **White** (`#ffffff`) | **Electric Blue** (`#0075ff`)| **4.21 : 1** | **Passes AA (Large)** | Secondary buttons, badges, chips (weight 600+) |

> [!IMPORTANT]
> **Primary Button Text Contrast Rule:** Standard white text on `#00b24b` yields 2.81:1 contrast, falling below WCAG AA for normal body copy. For web compliance, use dark text (`#000000` / `#090d12`) on primary green buttons (yielding 7.47:1 AAA contrast), or ensure text is heavy bold (weight 800) at 16px+ size.

---

### 2. Interactive Affordances & Keyboard Navigation

Every interactive element (`<a>`, `<button>`, `<input>`, `<select>`, `<summary>`) must provide distinct visual feedback across all states:

1. **Default**: Clean surface and clear typographic hierarchy.
2. **Hover (`:hover`)**:
   - Surface cards / buttons: lighten background to `{colors.surface-hover}` (`#383a40`) or apply `filter: brightness(1.08)`.
   - Green / Blue action buttons: apply `filter: brightness(1.1)` with a smooth transition (`transition: filter 150ms ease-out`).
3. **Active / Pressed (`:active`)**:
   - Immediate feedback: `transform: scale(0.98)` or `filter: brightness(0.95)`.
4. **Focus-Visible (`:focus-visible`)**:
   - **Never remove focus outlines without an accessible replacement!**
   - Provide an unobstructed 2px ring with 2px offset:
     ```css
     :focus-visible {
       outline: 2px solid #0075ff;
       outline-offset: 2px;
     }
     ```
   - On green action elements, use `:focus-visible { outline: 2px solid #00b24b; }`.
5. **Disabled (`:disabled`, `[aria-disabled="true"]`)**:
   - `opacity: 0.4`, `cursor: not-allowed`, `pointer-events: none`.

---

### 3. Touch Targets & Mobile Ergonomics (WCAG 2.5.5 / 2.5.8)

1. **Minimum Touch Area**:
   - All interactive controls on touchscreens must maintain a minimum hit area of **44 × 44 pixels**.
   - If a visual pill or chip is styled compactly (e.g., 28px height), expand the clickable area using negative margins, padding, or `min-height: 44px; display: inline-flex; align-items: center;`.
2. **Thumb Zone Architecture**:
   - Critical game controls, actions (Riichi, Chi, Pon, Kan, Ron, Tsumo), and navigation bars must reside within easy thumb reach on mobile viewports (bottom sheet / bottom action dock).
3. **Spacing Between Targets**:
   - Maintain at least 8px (`{spacing.sm}`) between adjacent touch targets to eliminate accidental taps.

---

### 4. Typography & International / Japanese CJK Support

The typography system pairs **Inter** with **Noto Sans JP** to ensure flawless multilingual rendering for Japanese and English:

- **Primary Web Font Stack**:
  ```css
  font-family: 'Inter', 'Noto Sans JP', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Hiragino Sans', 'Meiryo', sans-serif;
  ```
- **Display & Tile Accent Stack**:
  ```css
  font-family: 'Zen Maru Gothic', 'Inter', 'Noto Sans JP', sans-serif;
  ```
- **Font Display**:
  - Always use `font-display: swap` in `@font-face` or Google Fonts URLs to prevent Flash of Invisible Text (FOIT).
- **Line Heights for CJK**:
  - Japanese typography requires slightly more vertical breathing room than Latin scripts. Body copy must use `line-height: 1.5` to `1.6` (`{typography.body}`).
- **Line Length (Measure)**:
  - Prose paragraphs (such as Mahjong guides, rules, and encyclopedia explanations) must be capped between **50ch to 75ch** (~650px - 780px) to prevent reader fatigue.

---

### 5. Semantic HTML & Screen Reader Landmarks

Web standards mandate accessible DOM structure:
- Use landmark elements: `<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<aside>`, `<footer>`.
- Distinguish links and buttons:
  - Use `<a>` (with valid `href`) for page navigation and URL routes.
  - Use `<button type="button">` for internal actions, toggles, game actions, and modal dialogs.
- Provide descriptive `aria-label` attributes on icon-only buttons (e.g. `aria-label="Sound settings"` or `aria-label="Close modal"`).
- Mark decorative SVG icons with `aria-hidden="true"`.

---

### 6. Performance & Motion Guidelines (Core Web Vitals)

1. **Reduced Motion**:
   - Respect user operating system preferences:
     ```css
     @media (prefers-reduced-motion: reduce) {
       *, *::before, *::after {
         animation-duration: 0.01ms !important;
         animation-iteration-count: 1 !important;
         transition-duration: 0.01ms !important;
         scroll-behavior: auto !important;
       }
     }
     ```
2. **Cumulative Layout Shift (CLS) Prevention**:
   - Every `game-tile`, promo card, and avatar must declare an explicit `aspect-ratio` (`aspect-[3/4]`, `aspect-video`, or `aspect-square`) and image dimensions (`width` and `height`).
3. **Asset Delivery**:
   - Serve modern image formats (WebP, AVIF) with `loading="lazy"` and `decoding="async"` for non-hero items.

---

## Colors Specification

### Brand & Action Accents
- **Action Green** (`{colors.primary}` — `#00b24b`): The primary action color — Registration, Confirm, Call/Agari action, Game Win signal.
- **Accessible Green** (`{colors.primary-accessible}` — `#008f3c`): AA-compliant variant for cases where white text on green is required.
- **Electric Blue** (`{colors.secondary}` — `#0075ff`): Secondary action color — Log In, text links, active tabs, filters, live odds, and information badges.
- **On Primary** (`{colors.on-primary}` — `#ffffff`): Crisp white text for blue actions and high-visibility badges.
- **On Primary Dark** (`{colors.on-primary-dark}` — `#000000`): Maximum contrast (7.47:1) text for green primary buttons.

### Surfaces & Backgrounds
- **Canvas** (`{colors.canvas}` — `#141415`): Deep, neutral near-black base canvas for pages, headers, and navigation bars.
- **Surface** (`{colors.surface}` — `#2e3035`): Elevated cards, tile containers, modal windows, betslips, and input fields.
- **Surface Hover** (`{colors.surface-hover}` — `#383a40`): Interactive hover feedback tone.
- **Surface Active** (`{colors.surface-active}` — `#25272b`): Depressed/active feedback tone.
- **Hairline** (`{colors.hairline}` — `#2d2f33`): Subtle 1px boundary lines separating content tiers without heavy shadow.

### Text Hierarchy
- **Ink** (`{colors.ink}` — `#f0f2f5`): 16.4:1 contrast on canvas. Headings, titles, high-emphasis text.
- **Muted** (`{colors.muted}` — `#9aa1b1`): 7.1:1 contrast on canvas. Subtitles, body labels, secondary descriptions.
- **Faint** (`{colors.faint}` — `#53575f`): Restricted to disabled text, placeholder hints, and non-text borders.

---

## Typography Hierarchy

| Token | Size | Weight | Line Height | Letter Spacing | Purpose |
|---|---|---|---|---|---|
| `{typography.display}` | 33px | 800 | 1.2 | 0 | Hero banners, score announcements, page titles |
| `{typography.heading}` | 20px | 800 | 1.3 | 0 | Section headers, modal titles, card headlines |
| `{typography.title}` | 16px | 600 | 1.4 | 0 | Game titles, section subheadings, pill buttons |
| `{typography.body}` | 14px | 600 | 1.5 | 0 | Default body text, primary action button labels |
| `{typography.ui}` | 13px | 600 | 1.4 | 0 | Compact table data, odds chips, game metadata |
| `{typography.caption}` | 12px | 600 | 1.4 | 0 | Status badges, footnotes, copyright, counter pills |

---

## Layout & Responsive Breakpoints

### Spacing System (8px Grid)
- **Base Unit**: 8px.
- **Scale**: `2px` (`xxs`), `4px` (`xs`), `8px` (`sm`), `12px` (`md`), `16px` (`lg`), `20px` (`xl`), `24px` (`xxl`), `32px` (`xxxl`).
- **Touch Target Floor**: `44px` (`touch-min`).

### Responsive Breakpoints
| Breakpoint | Viewport Width | Layout Behavior |
|---|---|---|
| **Mobile** | `< 640px` | Single-column fluid stack; horizontal swipeable carousels; bottom docked action bar / betslip; 44px min tap targets |
| **Tablet** | `640px – 1023px` | 2-column card grids; condensed sidebar; collapsible panels |
| **Laptop** | `1024px – 1439px` | Full navigation sidebar rail + multi-column game rails + docked betslip |
| **Desktop** | `≥ 1440px` | Max-width content boundary (`max-w-7xl` / `1440px`) with centered layout to prevent excessive text line lengths |

---

## Component Specifications

### 1. Buttons

**`button-primary`** — Main Call-to-Action (Confirm, Register, Agari / Win)
- **Background**: `{colors.primary}` (`#00b24b`)
- **Text Color**: `{colors.on-primary-dark}` (`#000000`) for WCAG AAA contrast, or `{colors.on-primary}` (`#ffffff`) at weight 800 (16px+)
- **Typography**: `{typography.body}` (14px, weight 600 or 800)
- **Border Radius**: `{rounded.lg}` (10px)
- **Padding**: `8px 16px` (ensuring `min-height: 44px` for touch)
- **States**:
  - Hover: `filter: brightness(1.1);`
  - Active: `transform: scale(0.98);`
  - Focus-visible: `outline: 2px solid #0075ff; outline-offset: 2px;`

**`button-secondary`** — Secondary Action (Log In, Navigation Pill, Show More)
- **Background**: `{colors.secondary}` (`#0075ff`)
- **Text Color**: `{colors.on-primary}` (`#ffffff`)
- **Typography**: `{typography.body}`
- **Border Radius**: `{rounded.lg}` (10px)
- **Padding**: `8px 16px` (min-height: 44px)
- **States**:
  - Hover: `filter: brightness(1.12);`
  - Active: `transform: scale(0.98);`
  - Focus-visible: `outline: 2px solid #00b24b; outline-offset: 2px;`

**`button-tertiary`** — Neutral Utility Control (Filters, View More, Action Bars)
- **Background**: `{colors.surface}` (`#2e3035`)
- **Text Color**: `{colors.ink}` (`#f0f2f5`)
- **Border**: `1px solid {colors.hairline}`
- **Border Radius**: `{rounded.xl}` (12px)
- **Padding**: `8px 16px` (min-height: 44px)
- **States**:
  - Hover: `background-color: {colors.surface-hover};`
  - Focus-visible: `outline: 2px solid {colors.secondary}; outline-offset: 2px;`

**`button-ghost`** — Inset Control for Dense Toolbars
- **Background**: `transparent` or `{colors.surface}`
- **Text Color**: `{colors.ink}`
- **Border Radius**: `{rounded.lg}`
- **Padding**: `8px 12px` (min-height: 44px hit box)

---

### 2. Navigation & Shell

**`top-nav`** — Sticky Header
- **Background**: `{colors.canvas}` with subtle backdrop blur (`backdrop-blur-md bg-[#141415]/90`)
- **Border Bottom**: `1px solid {colors.hairline}`
- **Text Color**: `{colors.ink}`
- **Padding**: `8px 16px`
- **Height**: Minimum 56px

**`sidebar-rail`** — Icon Navigation Rail
- **Background**: `{colors.canvas}`
- **Icon / Text**: `{colors.muted}`
- **Active State**: `{colors.primary}` indicator bar or icon tint with `{colors.surface}` active pill
- **Padding**: `8px`
- **Hit Target**: Each nav item minimum 44×44px

---

### 3. Cards & Game Containers

**`game-tile`** — Interactive Game / Rule Card
- **Background**: `{colors.surface}` (placeholder before asset load)
- **Border Radius**: `{rounded.card}` (16px)
- **Aspect Ratio**: `3/4` or `16/9`
- **Image**: Full-bleed edge-to-edge, `overflow: hidden`, `loading="lazy"`
- **Interaction**: On hover, scale image subtly (`transform: scale(1.04); transition: transform 200ms ease;`) with an inset highlight

**`feature-card`** — Elevated Information Surface
- **Background**: `{colors.surface}`
- **Border**: `1px solid {colors.hairline}`
- **Text Color**: `{colors.ink}`
- **Border Radius**: `{rounded.card}` (16px)
- **Padding**: `{spacing.lg}` (16px) to `{spacing.xxl}` (24px)

---

### 4. Forms & Inputs

**`text-input`** — Text Field & Search
- **Background**: `{colors.surface}` (`#2e3035`)
- **Border**: `1px solid {colors.hairline}` (`#2d2f33`)
- **Text Color**: `{colors.ink}` (`#f0f2f5`)
- **Placeholder**: `{colors.muted}` (`#9aa1b1` — passes 5.10:1 contrast)
- **Typography**: `{typography.body}`
- **Border Radius**: `{rounded.md}` (8px)
- **Padding**: `10px 14px` (min-height: 44px)
- **Focus**: `border-color: {colors.focus-ring}; outline: 2px solid {colors.focus-ring};`

---

## Do's and Don'ts

### Do
- **Do** prioritize action green (`{colors.primary}` — `#00b24b`) for primary confirmations and game victory triggers.
- **Do** ensure accessible contrast on green CTAs: use `{colors.on-primary-dark}` (`#000000`) for text under 16px or heavy extrabold type.
- **Do** preserve the multi-tier web font fallback with Japanese support (`Inter` + `Noto Sans JP`).
- **Do** maintain minimum 44×44px touch targets on mobile touch devices.
- **Do** include visible `:focus-visible` focus outlines on all interactive elements for keyboard accessibility.
- **Do** let rich game artwork, mahjong tiles, and promo banners provide saturation, keeping surrounding chrome dark and restrained.
- **Do** support `@media (prefers-reduced-motion: reduce)` across all transitions and animations.

### Don't
- **Don't** use faint grey (`#53575f`) for readable body text or critical labels (it fails WCAG AA at 2.54:1).
- **Don't** remove `:focus` or `:focus-visible` outlines without supplying a high-contrast replacement ring.
- **Don't** create touch buttons with hit targets smaller than 44px on mobile screens.
- **Don't** introduce third saturated chrome colors (keep the structural chrome strictly green + blue + dark monochrome).
- **Don't** omit explicit image dimensions or aspect ratios on game tiles and cards (prevents layout shifts).
- **Don't** use pure black `#000000` for the page background (use `#141415` to maintain soft surface depth).
