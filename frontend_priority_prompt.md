# Frontend Priority Instructions (for Claude Code)

Paste this block into your project prompt, or drop it into `CLAUDE.md` so it applies to every session on this repo.

---

## Priority: the frontend is the primary deliverable

This project is being evaluated by an interviewer, and the frontend is what they will judge first and most heavily. Treat visual and interaction quality as a hard requirement, not a nice-to-have — a functionally correct app with a mediocre UI is a failing outcome here. A slightly less feature-complete app with an excellent, polished UI is the better outcome. Budget your effort accordingly: it's fine to spend more time on the frontend than the backend.

Stack: React + Tailwind CSS.

## Before writing any UI code: plan first

Don't start generating components immediately. First, output a short plan covering:

1. **Component architecture** — what components exist, how they're composed, what's a shared/reusable primitive (Button, Card, Input, Modal, etc.) vs. a page-specific component.
2. **Design tokens** — a consistent color palette (primary/neutral/semantic colors for success/error/warning), a type scale (2-3 font sizes for headings, one for body, one for captions), and a spacing scale. Use Tailwind's config or CSS variables so these are applied consistently rather than picked ad hoc per component.
3. **Key screens/states** — list every state each screen needs: loading, empty, error, populated, and (if relevant) a disabled/pending state during actions. Design all of them, not just the happy path.
4. **Responsive breakpoints** — confirm the layout strategy for mobile, tablet, and desktop before building, not after.

Show this plan before implementing so it can be sanity-checked.

## Non-negotiable frontend details

When implementing, make sure the following are actually present — these are the details that separate a "tutorial project" look from a polished one:

- **Every async state is handled.** Loading states use skeletons or spinners (not a blank screen), empty states have helpful copy and a clear next action, error states are specific and recoverable (not a raw error dump), and success actions have visible confirmation (toast, inline message, etc.).
- **Interactive elements have all their states styled**: default, hover, focus (visible focus rings — don't strip them for aesthetics), active/pressed, and disabled. Buttons and links should never feel "dead" when interacted with.
- **Transitions are purposeful and subtle** — short duration (~150-250ms), used for state changes (opening a modal, expanding a section, hover feedback), not decoration for its own sake. No animation is better than a janky or excessive one.
- **Spacing and alignment are consistent.** No eyeballed margins — pick values from the spacing scale and reuse them. Elements should align to a visible grid.
- **Typography hierarchy is clear** at a glance — a user should be able to tell what's a heading, what's a label, what's body text, and what's secondary/muted text without reading the words.
- **Responsive by default**, not as an afterthought — check narrow viewports (375px) and make sure nothing overflows, text stays readable, and touch targets stay usable.
- **Accessibility basics**: semantic HTML elements (not `<div>` for everything), alt text on images, labels on form inputs, sufficient color contrast, and keyboard navigability for interactive elements.
- **Copy matters.** Button labels, empty-state text, and error messages should sound like a real product, not placeholder text ("Submit" vs "lorem ipsum", "No projects yet — create your first one" vs "No data").

## Things to avoid

- Don't use default/unstyled browser form elements or alerts — style everything intentionally.
- Don't leave console errors or warnings in the browser console.
- Don't ship a UI that only works at one screen size.
- Don't over-animate — flashy motion reads as inexperienced, not polished.
- Don't skip empty/error states because "the demo data will always be there."

## Verification step

Before considering the frontend done: run the app, view it at desktop and mobile widths, and walk through every screen's loading/empty/error/populated states. If a headless browser or screenshot tool is available, take screenshots at both breakpoints and review them critically against the checklist above before calling the work finished.
