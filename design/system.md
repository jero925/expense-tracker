# Lunar – Lavanda design system

Use one semantic token set in light and dark mode. Dark preserves the approved dashboard palette. Light reuses the same hierarchy and components with lavender-tinted neutrals and a deeper violet accent. This is the design baseline; it does not change the current dashboard prototype or connect to app data.

## Quick start

1. Open [the component board](system.html) and compare both themes.
2. Import [the semantic tokens](system.css) at the application root when integrating the frontend. Use `var(--lunar-…)` rather than a component-level hex value.
3. Default to the operating-system preference. Let the person explicitly choose `light` or `dark`, and preserve that choice locally. Use `data-theme="system"` (or no attribute) to follow the device. Use the same tokens on desktop and mobile.

## Colors

Token values are listed in light, dark order. The dark palette is sourced from [the approved artboard](lunar-lavender/01-lunar-lavender.html); focus and control borders extend the original palette for accessibility. The light palette is the matching design proposal, not an inversion. The token stylesheet is the canonical source for both.

| Token | Value | Use | Source |
| --- | --- | --- | --- |
| `--lunar-canvas` | `light-dark(#F6F4FB, #12111A)` | App canvas | `design/system.css` |
| `--lunar-navigation` | `light-dark(#F0EDF8, #171620)` | Sidebar and compact navigation | `design/system.css` |
| `--lunar-panel` | `light-dark(#FFFCFF, #1D1B28)` | Cards, dialogs and fields | `design/system.css` |
| `--lunar-surface` | `light-dark(#EBE6F5, #2E2B3B)` | Tonal inset, hover and secondary buttons | `design/system.css` |
| `--lunar-accent` | `light-dark(#5F429E, #C8B5FF)` | Primary action and featured balance | `design/system.css` |
| `--lunar-text` | `light-dark(#201935, #F4F1FC)` | Default text and monetary values | `design/system.css` |
| `--lunar-text-muted` | `light-dark(#605874, #A5A0B8)` | Secondary labels, dates and supporting text | `design/system.css` |
| `--lunar-on-accent` | `light-dark(#FFFCFF, #201935)` | Text and icons on the primary accent | `design/system.css` |
| `--lunar-border` | `light-dark(#D8CFE6, #343143)` | Decorative separators and card outlines | `design/system.css` |
| `--lunar-selected` | `light-dark(#E9DFFB, #302944)` | Selected navigation and confirmation surface | `design/system.css` |
| `--lunar-income` | `light-dark(#226742, #97DEB1)` | Income and success, with a sign or a label | `design/system.css` |
| `--lunar-expense` | `light-dark(#9C345F, #EF9DB9)` | Expense amounts and error text, with a sign or a label | `design/system.css` |
| `--lunar-focus` | `light-dark(#6641A3, #C8B5FF)` | Visible keyboard focus on neutral surfaces | `design/system.css` |
| `--lunar-control-border` | `light-dark(#76688D, #827A9A)` | Visible input and control boundaries (not decorative) | `design/system.css` |
| `--lunar-chart-lavender` | `light-dark(#5F429E, #C8B5FF)` | Chart series 1 | `design/system.css` |
| `--lunar-chart-violet` | `light-dark(#7858AF, #967BDE)` | Chart series 2 | `design/system.css` |
| `--lunar-chart-blue` | `light-dark(#405A9A, #5C73B5)` | Chart series 3 | `design/system.css` |
| `--lunar-chart-pink` | `light-dark(#A34978, #DE98BE)` | Chart series 4 | `design/system.css` |
| `--lunar-chart-gray` | `light-dark(#67627E, #655F83)` | Chart series 5 | `design/system.css` |

- Reserve the accent for the main action, the current selection indicator, or a genuinely featured balance. Most cards remain neutral.
- Keep decorative borders subtle. Use the separate control-border token for a control whose boundary identifies it. On an accent background, use the on-accent color as the focus outline.
- Pair income and expense colors with a sign and readable text. Pair status color with a status name. Give every chart series or category a visible label or a values table; use line styles when comparing two series. Show ARS, USD and BTC separately; never add unlike currencies.

## Typography

| Token | Value | Use | Source |
| --- | --- | --- | --- |
| `--lunar-font-family` | `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` | App text and amounts | `design/system.css` |
| `--lunar-text-sm` | `.8125rem` | Dates, labels and secondary copy | `design/system.css` |
| `--lunar-text-md` | `1rem` | Body text and controls | `design/system.css` |
| `--lunar-text-lg` | `1.125rem` | Card titles | `design/system.css` |
| `--lunar-text-xl` | `1.75rem` | Page title | `design/system.css` |
| `--lunar-text-balance` | `2.25rem` | Primary balance | `design/system.css` |
| `--lunar-leading-body` | `1.5` | Body and controls | `design/system.css` |
| `--lunar-leading-heading` | `1.15` | Titles and balance | `design/system.css` |
| `--lunar-weight-label` | `600` | Action and emphasis | `design/system.css` |
| `--lunar-weight-title` | `750` | Primary headings and monetary totals | `design/system.css` |

Use tabular numerals for amount columns and right-align comparable amounts. Keep body text in the system sans.

## Spacing

| Token | Value | Use | Source |
| --- | --- | --- | --- |
| `--lunar-space-1` | `4px` | Icon or label micro-gap | `design/system.css` |
| `--lunar-space-2` | `8px` | Rows and compact control gaps | `design/system.css` |
| `--lunar-space-3` | `12px` | Compact panel padding | `design/system.css` |
| `--lunar-space-4` | `16px` | Panel gaps and standard padding | `design/system.css` |
| `--lunar-space-6` | `24px` | Larger sections and layout padding | `design/system.css` |
| `--lunar-space-8` | `32px` | Generous page spacing | `design/system.css` |
| `--lunar-target` | `44px` | Preferred minimum hit area | `design/system.css` |

## Radius

| Token | Value | Use | Source |
| --- | --- | --- | --- |
| `--lunar-radius-control` | `10px` | Field, button and selector | `design/system.css` |
| `--lunar-radius-panel` | `18px` | Cards and dialogs | `design/system.css` |
| `--lunar-radius-pill` | `999px` | Small status indicator | `design/system.css` |

## Shadows

| Token | Value | Use | Source |
| --- | --- | --- | --- |
| `--lunar-shadow-panel` | `none` | Tonal Bento card; use a border, not a shadow | `design/system.css` |

## Motion

| Token | Value | Use | Source |
| --- | --- | --- | --- |
| `--lunar-motion-quick` | `140ms` | Short hover or selection color change | `design/system.css` |
| `--lunar-ease-ui` | `ease-out` | Simple interaction feedback | `design/system.css` |

With reduced motion, `--lunar-motion-quick` resolves to `0ms`. No decorative scroll or load animation.

## Components

| Block | Variants, states and behavior |
| --- | --- |
| `.button` | Primary uses accent + on-accent; secondary uses surface + text. Show focus, hover and disabled states. Keep one primary action per panel. |
| `.form-field` | Use a visible label, an example or hint only where useful, and a text error associated with the control. Use a neutral field boundary and never depend on red alone. |
| `.card` | Default uses panel + subtle border; only the featured balance uses accent + on-accent. Prefer tonal depth instead of shadows. |
| `.nav-link` | Selected uses the selected surface and `aria-current`; distinguish focus from selection. Desktop sidebar can become labeled bottom navigation on mobile. |
| `.status` | Income, expense and error require a readable context and sign or label. Keep ordinary supporting copy neutral. |
| `.movement-table` | Date and description stay legible; align numeric values. On narrow displays let descriptive text wrap rather than losing the amount or unit. |
| `.recurring` | Use a neutral card, date and amount per item, grouped as subscriptions, taxes, utilities or insurance. Keep example data visibly marked in prototypes. |

Compose the dashboard with these reusable BEM blocks: a wider Bento grid on desktop, a vertical reading order on phones with balance and **Cargar gasto** first. Keep private and shared concepts separate; the current dashboard prototype is personal only.

## Update the board

When a token changes, update this table and the inline token block in `system.html` to match `system.css`. Check contrast in both themes, keyboard focus, 320 px reflow, and the applicable success, error and disabled states before integrating a new component.
