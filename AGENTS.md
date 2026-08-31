# Matrix Effector

Effector data-access package over `matrix-js-sdk`: client lifecycle, rooms, timelines, messages, profiles, and notifications. Package exports SDK-backed effects, events, stores, DTOs, and selected helpers.

Detailed package map and contracts: [AGENTS.full.md](AGENTS.full.md) — read it before changing public API, client lifecycle, build output, or cross-feature wiring.

## Source map

- [src/](src/AGENTS.md) — feature index and shared Matrix/Effector boundaries.

## Other files

- `package.json` — public entrypoints, peer dependency contract, and verification scripts.
- `rollup.config.mjs` — CJS and ES bundles; peers stay external.
- `.babelrc` — target transforms, Effector Babel plugin, and runtime helpers.
- `eslint.config.mjs` — flat ESLint config for JavaScript and TypeScript.
- `tsconfig.json` — strict source typecheck and `@/` alias.
- `tsconfig.declarations.json` — declaration bundle input.
- `README.md` — consumer installation and usage example.

## Architecture rules

- External consumers import only package root; feature `index.ts` files expose their public surface.
- Every feature creates units from its domain under `src/root.ts`.
- `public.ts` declares exported units, `private.ts` declares internal units, and `init.ts` owns handlers, reducers, listeners, and `sample` wiring.
- `src/index.ts` imports `src/init.ts`; importing package wires every feature once.
- Matrix SDK objects stay at client, mapper, and feature-effect boundaries. Exported DTOs live in `src/types/` or feature `types.ts`.
- Use object-form `sample`. Do not add deprecated Effector `forward`, `guard`, or positional `sample`.
- Reuse existing errors for missing client, room, event, timeline, or user invariants.
- Development dependencies are exact-pinned for reproducible builds. Peer dependencies use tested major ranges so consumers can share compatible app versions; upgrades update `package.json`, lockfile, README, and this contract together.
- No source comments unless surrounding code requires consistency; put non-obvious constraints in AGENTS docs.

## Doc rules

- Reading path: root map, `src/AGENTS.md`, module doc, optional `AGENTS.full.md`.
- Short `AGENTS.md` files navigate. Split modules keep map and contracts only in sibling `AGENTS.full.md`.
- Update docs with any changed lifecycle, event flow, public contract, or build invariant.
- Every new feature doc must be linked from `src/AGENTS.md`.

## Checks

- `npm ci`
- `npm run check-types`
- `npm run lint`
- `npm run build`
- Smoke both package entrypoints after build: CommonJS `require('.')` and ESM package import.
