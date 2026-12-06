---
version: alpha
name: Local Coffee Shop Website Design System
description: "Warm, friendly design system for local coffee shops and neighborhood cafes: menu, online ordering, loyalty card and opening hours. Bottle green, espresso and caramel on oat-milk cream."
colors:
  primary: "#1F5A45"
  on-primary: "#FFFFFF"
  secondary: "#8A5A2B"
  on-secondary: "#FFFFFF"
  tertiary: "#D9A15B"
  tertiary-hover: "#CB8E45"
  on-tertiary: "#2A1A08"
  neutral: "#8F8378"
  soft: "#DDEBE3"
  on-soft: "#173F35"
  background: "#F6F1E7"
  on-background: "#2C211B"
  surface: "#FFFFFF"
  surface-alt: "#E9DFCF"
  on-surface: "#2C211B"
  on-surface-muted: "#5E5249"
  outline: "#E2D8C8"
  success: "#2F7D4F"
  on-success: "#FFFFFF"
  error: "#B3261E"
  on-error: "#FFFFFF"
typography:
  display:
    fontFamily: DM Serif Display
    fontSize: 56px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: DM Serif Display
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.015em
  headline-md:
    fontFamily: DM Serif Display
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: DM Serif Display
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.25
  body-lg:
    fontFamily: Figtree
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.7
  body-md:
    fontFamily: Figtree
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: Figtree
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label-lg:
    fontFamily: Figtree
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.2
  label-md:
    fontFamily: Figtree
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0.08em
  label-sm:
    fontFamily: Figtree
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0.04em
  stat:
    fontFamily: DM Serif Display
    fontSize: 32px
    fontWeight: 400
    lineHeight: 1.0
    letterSpacing: -0.01em
rounded:
  none: 0px
  sm: 8px
  md: 999px
  lg: 14px
  full: 9999px
spacing:
  base: 8px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  2xl: 64px
  3xl: 96px
  gutter: 24px
  max-width: 1200px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px 24px
    height: 48px
  button-accent:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px 24px
    height: 48px
  button-accent-hover:
    backgroundColor: "{colors.tertiary-hover}"
    textColor: "{colors.on-tertiary}"
  button-soft:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.on-soft}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px 24px
  button-link:
    backgroundColor: "{colors.background}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-lg}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 12px 16px
    height: 48px
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  card-alt:
    backgroundColor: "{colors.surface-alt}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  card-featured:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.headline-md}"
    rounded: "{rounded.lg}"
    padding: 32px
  eyebrow:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  chip:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.on-soft}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px 12px
  chip-accent:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px 12px
  stat:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.stat}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-muted}"
    typography: "{typography.body-sm}"
  nav:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-background}"
    typography: "{typography.label-lg}"
    height: 72px
  footer:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-sm}"
    padding: 64px 24px
  badge-success:
    backgroundColor: "{colors.success}"
    textColor: "{colors.on-success}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px 10px
  alert-error:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 16px
  divider:
    backgroundColor: "{colors.outline}"
    height: 1px
  icon-muted:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-muted}"
    size: 24px
---

# Local Coffee Shop Website Design System

## Overview

This system is for independent coffee shops, neighborhood cafes and small roasteries that want a website as welcoming as their counter: today's menu, online ordering for pickup, a simple loyalty card, opening hours and the way to the door. It should feel like a sunny corner table with a flat white: warm, relaxed and a little handmade, but tidy enough that ordering takes seconds on a phone.

Fonts were chosen with full Latin Extended coverage, so Polish, Czech and other Central European diacritics (ą, ę, ł, ż, ř, ů) render correctly in every weight.

## Colors

A calm, nature-based palette: one deep color for structure, one mid tone for accents and one warm color for action.

- **Bottle Green (#1F5A45):** primary. Order buttons, header, the floating cart button and dark feature bands with cream text.
- **Espresso Brown (#8A5A2B):** secondary. Eyebrows, links, prices and small editorial accents.
- **Caramel (#D9A15B):** tertiary. Loyalty stamps, "new on the menu" badges and rewards moments only, always with dark text.
- **Mint Foam (#DDEBE3):** soft tint for dietary chips (vegan, oat milk, gluten-free) and confirmation states.
- **Oat Milk (#F6F1E7):** page background; product cards are white and latte (#E9DFCF) separates sections.
- **Roast (#2C211B):** body text, a warm coffee brown instead of black.

## Typography

**DM Serif Display** for headlines and menu section titles: a warm, chalkboard-like serif that gives the page a cafe voice. **Figtree** for everything practical: menu items, prices, ingredients, buttons and opening hours. Use the serif sparingly, one or two moments per screen.

## Layout

Page rhythm alternates light and dark bands: oat-milk hero with a photo of the counter, white menu section, a bottle-green band with the loyalty card, a latte band with opening hours and map, and a bottle-green footer. The menu is a two-column list on desktop (item, short description, price) and one column on phones, grouped by category tabs (Coffee, Tea, Pastries, Brunch). A floating round order button sits bottom-right on mobile. Spacing is built on 8px.

## Elevation & Depth

Restrained, warm shadows: cards `0 2px 8px rgba(44, 33, 27, 0.08)`; the floating order button is the only strong elevation `0 8px 16px rgba(31, 90, 69, 0.28)`. Dark bands carry depth through color instead of shadow.

## Shapes

All buttons are full pills. Inputs are pills too; cards and photos use 14px corners. The floating order button is a 56px circle. Loyalty stamps are circles arranged in a row of ten.

## Components

- **Order button:** bottle-green pill with cream text: `Order for pickup`.
- **Menu item:** name in Figtree SemiBold, one-line description in muted text, price in espresso brown aligned right, dietary chips in mint foam.
- **Loyalty card:** bottle-green card with ten caramel stamp circles and the line `3 more coffees to a free one`.
- **Opening hours:** table on latte background; today's row highlighted in bold with an `Open now` chip.
- **Floating order button:** 56px bottle-green circle with a cup icon, bottom-right on mobile.

## Do's and Don'ts

- Do keep caramel for loyalty and new items only, never for main buttons.
- Do show opening hours and address on every page footer.
- Do use real photos of the counter, drinks and people, never stock-looking flat lays only.
- Don't use pure black text or pure white page backgrounds.
- Don't put white text on caramel or mint foam.
