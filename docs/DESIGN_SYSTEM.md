# Design system

Tokens: `scss/tokens.scss`. Brand: Navy #142D40, Teal #087F8C, Success #16A34A, Warning #D97706, Danger #DC2626,
BG #F1F5F9, Surface #FFFFFF, Text #142D40, Secondary #64748B, Border #E2E8F0. Spacing 4/8/12/16/24/32/48.
Fonts: IBM Plex Sans Arabic + Inter via `@fontsource` (SIL OFL 1.1), self-hosted; numbers use tabular figures.
Layout: logical properties only (RTL/LTR); sidebar collapsible ≥1024, compact 768–1023, drawer + bottom nav <768.
Dark theme via `data-hv-theme="dark"`. Reduced motion, forced colors and print styles included.
Charts: one axis, legend + table view; categorical palette validated with the dataviz validator
(light #00939f, #e5642a, #6a4ce2, #c98a00 — 4th colour below 3:1 so labels/table view are always present; dark #14a3b3, #e76624, #9887ef, #d28e05).
Status colours are reserved for state and always paired with an icon/label.
