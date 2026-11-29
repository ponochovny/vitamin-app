# Copilot project instructions

## Project

Vitamin is a Ukrainian-language Nuxt 4 health diary. It uses Vue 3 Composition API,
TypeScript, Tailwind CSS 4, Supabase, Vitest and Playwright.

Before changes, read the relevant project documentation:

- Product and roadmap: `docs/product-roadmap.md`
- Product language and privacy decisions: `docs/product-decisions.md`
- UI colors, layouts and interaction rules: `docs/design-system.md`
- `README.md` for local setup and verification commands

Do not change established product meaning or copy silently. Health observations
must stay clearly distinguishable from diagnoses and allergies.

## Architecture

- Keep FSD-style boundaries:
  - `src/pages` — routes and page composition
  - `src/widgets` — cross-feature page sections
  - `src/features` — user workflows
  - `src/entities` — domain models and API operations
  - `src/shared` — reusable UI, utilities and typed API access
- Keep server-only secrets and API-key work in `server/` or Supabase functions.
- Never expose service-role keys or private environment variables to the browser.
- Use the aliases and Nuxt conventions already present in `nuxt.config.ts`.
- Prefer focused composables and pure utilities over a universal page controller.
- Use props down, events up, typed `defineProps`/`defineEmits`, and `defineModel`
  for true two-way component contracts.

## Vue and TypeScript

- Use Vue 3 Composition API with `<script setup lang="ts">`.
- Keep scripts, templates and component-scoped styles in the SFC.
- Keep source state minimal and derive display values with `computed`.
- Use plain functions for pure domain calculations and composables for stateful behavior.
- Use stable keys in `v-for`; do not combine `v-for` and `v-if` on one element.
- Never render untrusted content with `v-html`.
- Preserve strict TypeScript. Do not add `any`, unsafe casts or suppressed type errors.
- Handle loading, empty, success and actionable error states.

## UI and UX

- Follow `docs/design-system.md`; reuse shared UI components and design tokens.
- Keep the primary locale Ukrainian (`uk-UA`) and timezone behavior compatible with
  `Europe/Kyiv`; refer to `docs/product-decisions.md` for domain terminology.
- Use result-focused labels, short actionable errors and Sonner for status messages.
- Keep touch targets at least 44 px, respect reduced motion and keep dialogs
  centered with no position-shifting transition.
- Do not use guilt, diagnoses or alarmist treatment of missing goals.
- Check desktop and mobile behavior for UI changes.

## Supabase and data

- Load `supabase-postgres-best-practices` before schema, RLS, migration or SQL work.
- Put schema changes in a new dated migration under `supabase/migrations/`.
- Keep RLS enabled and user-owned data accessible only to its owner.
- Use generated or checked-in database types in `src/shared/api/database.ts`.
- Keep migrations and policies consistent with existing seed/test expectations.
- Run `supabase db reset` and `supabase test db` for database changes.
- Add or update RLS tests under `supabase/tests/` for authorization changes.

## Tests

- Add focused Vitest coverage for changed domain logic and request mutations.
- Update or add Playwright coverage for changed user workflows and visual behavior.
- Use visual fixtures for UI-only work; do not let Playwright tests depend on real
  user accounts or data.
- For bug fixes, prefer a regression test that fails without the fix.
- Run the smallest relevant test first, then `npm run verify` for substantive changes.

## Verification

- Development: `npm run dev`
- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Unit tests: `npm test`
- Full local verification: `npm run verify`
- Browser tests: `npx playwright install chromium`, then `npm run test:e2e`
- Supabase: `supabase db start`, `supabase db reset`, `supabase test db`

Do not claim that checks passed unless they were actually run.
