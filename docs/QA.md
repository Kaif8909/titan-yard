# QA results

Tested locally in Chromium on Windows on 15 December 2026. This report describes checks actually performed against the rendered site.

## Build and integrity

- `npm run build`: passed; four HTML pages, compiled Tailwind CSS and static `dist/` export.
- `npm test`: passed; 163 local references, four unique H1 headings, unique element IDs, page metadata and demonstration configuration checks.
- All page images loaded and decoded successfully. No broken image references were found.
- Browser interaction suite: **27 assertions passed**, with no JavaScript page errors.
- Dependency audit after the Sharp update: **0 vulnerabilities**.

## Responsive review

Every page was checked at **360, 390, 768, 1024, 1280, 1440 and 1920px**: 28 page/width combinations. None had document-level horizontal overflow. The comparison table intentionally scrolls inside its own labeled, keyboard-focusable region.

Actual rendered screenshots at 390px mobile, 768px tablet and 1440px desktop were reviewed. Files are in `docs/screenshots/`. A full-height Home screenshot was also reviewed. The browser's vertical scrollbar occupies 15px on this environment, so available document width is 15px less than the configured viewport.

Refinements following visual inspection included tablet pricing typography/button spacing, training-panel text width, a dedicated sharp portrait hero image, tablet hero positioning, variable Manrope loading and form-first mobile contact layout.

## Interactions

The browser suite in `scripts/browser-checks.js` tested:

- Monthly prices of $39 / $69 / $109 and annual monthly equivalents of $32.50 / $57.50 / $90.83.
- Correct full-year disclosure and selected plan/billing/enquiry type on Contact.
- Required name, email and message errors; invalid email and optional-phone validation; focus on the first invalid control.
- Valid demonstration submission with an explicit unsent result, no POST request and no browser storage.
- FAQ opening/closing, expanded state and inactive-panel focus exclusion.
- Mobile menu opening, initial focus, Tab containment, Escape closing, focus restoration and navigation.
- Reduced-motion behavior and absence of browser JavaScript errors.

## Accessibility

axe-core WCAG A/AA checks (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) reported **zero violations on all four pages at both 390px and 1440px**. Color-contrast findings were corrected. A Lighthouse heading-order finding on Membership was corrected with an appropriate section heading.

The site includes a skip link, semantic landmarks, unique page titles, descriptive image alternatives, labeled fields, associated errors, visible focus, modal focus management, native buttons, live status announcements and reduced-motion support.

No claim is made of a full manual WCAG certification. Screen-reader testing and physical-device testing were not performed.

## Lighthouse

Local CLI audits used headless Chromium with the default simulated-mobile configuration. JSON reports are included in this directory.

| Page | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Home | 94 | 100 | 100 | 100 |
| Membership | 91 | 100 | 100 | 100 |
| About | 96 | 100 | 100 | 100 |
| Contact | 100 | 100 | 100 | 100 |

Scores can vary with machine load, browser version, hosting and network conditions. The development server intentionally does not configure production compression or long-lived caching; configure those at the deployed host.

## Remaining boundaries

- All pricing, facilities, coaching and membership conditions are demonstration/proposed information.
- No real contact details, map, social accounts, trainer credentials, testimonials or business schema are published.
- The enquiry form is frontend-only by default. The integration adapter exists but real service delivery was not tested because no service was supplied.
- Relative Open Graph images must be converted to absolute URLs when a real deployment domain is known.
- Chromium was tested; Safari, Firefox, screen readers and physical mobile devices were not available in this validation pass.
- The build is ready for static hosting, but no public deployment was requested or performed.
