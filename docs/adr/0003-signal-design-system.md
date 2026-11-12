# 0003 — Signal / Swiss-precision design system

- Status: accepted
- Date: 2026-11-09

## Context

Pomodoro apps commonly use tomato illustrations, rounded playful cards, and green/red gradients. Pomo is a working tool for estimating and measuring focus. It should feel calm, precise, and editorial rather than gamified.

## Decision

Use a Signal / Swiss-precision system:

- Warm paper surfaces with a single red signal accent.
- Instrument Sans for UI and Instrument Serif for display headings.
- Hairline rules, restrained radii, tabular numerals, and generous negative space.
- Mini timer rings and pip rails instead of tomato or garden metaphors.
- Tokens in `src/app/globals.css`; components do not hardcode colors except user-chosen project colors.
- `--signal` is for fills, borders, and icons. Small signal-colored text uses `--signal-strong` to meet AA contrast.

## Consequences

- The visual language stays consistent across Today, Tasks, Focus, Stats, and Settings.
- Dark mode is a token swap, not a separate design.
- Accessibility is part of the system: contrast, focus states, labels, and reduced motion are requirements.
- Project colors are the only per-user color input; the rest of the palette is fixed.
