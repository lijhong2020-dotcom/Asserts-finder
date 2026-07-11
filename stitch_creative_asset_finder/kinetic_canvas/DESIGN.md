---
name: Kinetic Canvas
colors:
  surface: '#f9f9f9'
  surface-dim: '#dadada'
  surface-bright: '#f9f9f9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f3'
  surface-container: '#eeeeee'
  surface-container-high: '#e8e8e8'
  surface-container-highest: '#e2e2e2'
  on-surface: '#1a1c1c'
  on-surface-variant: '#464555'
  inverse-surface: '#2f3131'
  inverse-on-surface: '#f1f1f1'
  outline: '#777587'
  outline-variant: '#c7c4d8'
  surface-tint: '#4d44e3'
  primary: '#3525cd'
  on-primary: '#ffffff'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#c3c0ff'
  secondary: '#4348d5'
  on-secondary: '#ffffff'
  secondary-container: '#5d63ef'
  on-secondary-container: '#fffbff'
  tertiary: '#494848'
  on-tertiary: '#ffffff'
  tertiary-container: '#616060'
  on-tertiary-container: '#dddbdb'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#e1e0ff'
  secondary-fixed-dim: '#bfc1ff'
  on-secondary-fixed: '#03006d'
  on-secondary-fixed-variant: '#2b2ec0'
  tertiary-fixed: '#e4e2e1'
  tertiary-fixed-dim: '#c8c6c5'
  on-tertiary-fixed: '#1b1c1c'
  on-tertiary-fixed-variant: '#474747'
  background: '#f9f9f9'
  on-background: '#1a1c1c'
  surface-variant: '#e2e2e2'
  surface-white: '#FFFFFF'
  border-subtle: '#E2E8F0'
  text-muted: '#64748B'
typography:
  display:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  title-lg:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '500'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 0.5rem
  sm: 1rem
  md: 1.5rem
  lg: 2rem
  xl: 3rem
  gutter: 1.5rem
  margin-mobile: 1rem
  margin-desktop: 2.5rem
---

## Brand & Style

This design system is built for a creator-centric productivity environment that prioritizes speed, clarity, and inspiration. The brand personality is **modern, friendly, and empowering**, acting as a quiet but capable assistant that stays out of the way of the user's creative assets.

The visual style is **Soft Minimalism**. It utilizes heavy whitespace to reduce cognitive load and leverages subtle depth to organize complex creative workflows. By combining the precision of SaaS utility with the approachability of a consumer app, the interface feels professional yet inviting. Key characteristics include high-transparency overlays, generous internal padding, and a "lightweight" feel achieved through thin strokes and vibrant accents.

## Colors

The color palette is anchored by **Indigo**, used strategically for primary actions and brand presence. The interface relies heavily on a "layered white" approach, using `#FFFFFF` for elevated surfaces (like cards and menus) against a `#F8F8F8` background to create soft contrast without the harshness of heavy borders.

- **Primary Indigo (#4F46E5):** Used for call-to-action buttons, active states, and focus indicators.
- **Neutral Stack:** Tertiary (#2C2C2C) is reserved for high-contrast typography, while `#F8F8F8` provides the foundational canvas.
- **Functional Accents:** Secondary colors are used for subtle hover states and secondary interactive elements to maintain a monochromatic harmony with the primary brand color.

## Typography

The system utilizes **Inter** across all levels to ensure a systematic and utilitarian feel that remains highly legible. The hierarchy is established through weight and slight negative letter-spacing in larger headlines to give it a modern, editorial edge.

- **Headlines:** Use SemiBold (600) for structural clarity. Large displays use Bold (700) with tight tracking.
- **Body:** Standardized at 16px for comfortable reading of asset metadata and descriptions.
- **Labels:** Uppercase styling is applied to `label-md` for categorical headers and small UI descriptors to differentiate them from interactive text.

## Layout & Spacing

The layout follows a **fluid grid** model with strict margin rules to maintain the "clean" aesthetic. 

- **Desktop:** A 12-column grid with 24px (1.5rem) gutters. Content is typically contained within a max-width of 1440px.
- **Mobile:** A 4-column grid with 16px margins. 
- **Rhythm:** An 8pt spatial system is used for all internal component padding. Generous whitespace is preferred; when in doubt, increase padding between sections to allow the content to breathe. Use "Safe Zones" around asset previews to prevent visual clutter.

## Elevation & Depth

Hierarchy is communicated through **Tonal Layering** and **Ambient Shadows**. Instead of traditional dark shadows, this design system uses high-diffusion shadows with a hint of the primary indigo tint to keep the interface looking fresh.

- **Level 0 (Background):** `#F8F8F8` – The base canvas.
- **Level 1 (Cards/Sidebar):** `#FFFFFF` – Pure white surfaces with a subtle `1px` border in `#E2E8F0`.
- **Level 2 (Hover/Active):** Soft shadow (Y: 4px, Blur: 20px, 5% Opacity Black) to lift elements during interaction.
- **Level 3 (Modals/Popovers):** Deep shadow (Y: 12px, Blur: 30px, 10% Opacity Black) with a backdrop blur of 8px on the layer beneath.

## Shapes

The shape language is defined by **Soft Roundedness**. A base radius of `16px` (1rem) is the standard for cards and primary containers to evoke a friendly, tactile feel.

- **Small Elements (Buttons, Inputs):** 8px radius.
- **Medium Elements (Cards, Modals):** 16px radius.
- **Large Elements (Sections, Hero Masks):** 24px radius.
- **Interactive States:** Maintain consistent radii across all states; avoid changing corner sharpness on hover.

## Components

### Buttons
Primary buttons use the Indigo background with white text and 8px rounded corners. Secondary buttons use a transparent background with an Indigo border or a light grey tint for "Ghost" variations.

### Cards
Asset cards are the core component. They feature a 16px radius, a subtle border, and no shadow in their default state. On hover, they transition to a soft ambient shadow and a slight scale increase (1.02x) to provide tactile feedback.

### Search Inputs
Large, prominent search bars with a 12px radius. Use a light grey background (`#F1F5F9`) and a search icon prefix. The focus state should be a 2px Indigo outline with a soft glow.

### Chips & Tags
Pill-shaped with `100px` radius. Use low-saturation background tints derived from the primary color (e.g., Indigo at 10% opacity) for categorization without distracting from the main content.

### Icon Grids
Icons should be housed in 40x40px rounded containers. Use consistent line-weights (2px) to match the modern sans-serif typography.

### Lists
Clean, borderless lists with horizontal dividers only where necessary. Each item should have a generous 12px vertical padding to maintain the "airy" feel.