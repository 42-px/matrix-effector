# Matrix Effector — contracts

Short tier: [AGENTS.md](AGENTS.md).

## Map

- `src/index.ts` — package surface; re-exports feature APIs, shared types, selected SDK classes, client helpers, and imports the side-effect entrypoint.
- `src/init.ts` — single wiring entrypoint importing every feature `init.ts`.
- `src/root.ts` — parent Effector domain for all feature domains.
- `src/matrix-client.ts` — module-level `MatrixClient` lifecycle, queued listener registration, and batched live-message event.
- `src/mappers.ts` — SDK object normalization into exported room, user, member, message, and activity DTOs.
- `src/utils.ts` — timeline reads, authenticated MXC conversion, avatar helpers, upload credentials, and `m.direct` writes.
- `src/constants.ts` — Matrix event-name constants still shared by listener and mapper paths.
- `src/errors.ts` — package error classes used when SDK state violates effect preconditions.
- [src/](src/AGENTS.md) — feature modules and their local contracts.
- `package.json` — CJS/ES entrypoints and peer compatibility ranges.
- `rollup.config.mjs` — declaration-independent runtime bundles with peer packages externalized.

## Public API and initialization

- Importing package root executes `src/init.ts`. Feature `init.ts` files must remain idempotent at module-evaluation level; never call them from consumers or screens.
- Feature barrels expose `public.ts` and feature types only. Internal units remain in `private.ts` and may be imported only by same feature.
- `src/index.ts` is package compatibility boundary. Removing or narrowing an export requires migrating every consumer; do not add compatibility aliases.
- Package intentionally re-exports `Room`, `MatrixEvent`, and `RoomMember` from `matrix-js-sdk`; their types therefore track peer major 42.
- `MatrixLoginPayload.well_known` uses SDK `IClientWellKnown`; `MappedRoom.summary` remains nullable because SDK 42 may not have built summary state.

## Client lifecycle

- `createClient` destroys previous singleton, applies optional message batch interval, creates SDK client, then attaches every callback accumulated by `onClientEvent`.
- Feature effects call `client()` at execution time. Caller must create client before running Matrix commands; missing lifecycle setup is not hidden by a mock or fallback.
- `destroyClient` removes every SDK listener before invalidating singleton. Do not retain SDK listeners outside `onClientEvent`.
- Event names are stored as public string tuples, then narrowed to SDK `EmittedEvents` only at `client.on`; keep cast localized at that boundary.
- `createRoomMessageBatch` snapshots current batch interval when `room-messages/init.ts` evaluates. Package initialization runs before a consumer can call `createClient`, so the existing batch keeps the default `500ms`; changing `messageBatchInterval` currently affects only batches created later.

## Effector graph

- Feature stores, events, and base effects belong to a domain created from `root.domain(...)`; derived `attach`/`sample` units stay inside their owning feature.
- Declaration files contain units, types, and derived stores. `init.ts` contains effect handlers, store reducers, Matrix listeners, and graph wiring.
- Use object-form `sample({ source, clock, filter, fn, target })`. `forward`, `guard`, and positional `sample` are prohibited because Effector 23 deprecates old routing forms.
- Preserve clock payload when replacing routing: clock-only sample forwards clock value; source plus clock passes both values to `filter` and `fn`.
- Matrix callbacks enter Effector through events registered in app initialization. Keep callback bodies thin; mapping and SDK commands belong in mappers or effects.

## Matrix SDK boundary

- Matrix peer supports `matrix-js-sdk >=42.2.0 <43`, matching the tested `42.2.0` installed by this package and `matrix_demo`. Use SDK enums such as `EventType.Direct`, `MsgType`, and `RelationType`; do not reintroduce untyped event-key strings where SDK has a key.
- SDK 42 returns nullable user, room, member, summary, event id, and state-event values. Narrow them before use or throw an existing domain error when public DTO invariant requires a value.
- `RoomMember.powerLevelNorm` no longer exists. Exported `MappedRoomMember.powerLevelNorm` is retained for package compatibility and populated from `powerLevel`.
- Message event ids use deterministic fallback `${sender}-${timestamp}` when SDK event id is absent, matching consumer adapter behavior.
- `m.direct` reads and writes use `AccountDataEvents[EventType.Direct]`; room creator comes from `Room.getCreator()`, not removed create-event content.
- `RoomMessageEventContent` is type-imported from `matrix-js-sdk/lib/types` because SDK 42 does not export it from package root.

## Build and dependency contract

- Runtime peers remain external in both Rollup outputs: Babel runtime, Effector, Patronum, Matrix SDK, and both `@42px` packages.
- `@rollup/plugin-typescript` requires `tslib` during build; keep it in development dependencies.
- `npm run build` cleans `dist`, emits declarations, then writes `dist/matrix-effector.cjs.js` and `dist/index.mjs` with source maps. Distinct extensions keep Node from reparsing ES output as CommonJS.
- `dts-bundle-generator --no-check` does not replace `npm run check-types`; run both checks.
- ESLint uses flat config. `npm run lint` includes `--fix`, so inspect its source changes before delivery.
- No test script exists. Typecheck, lint, build, and CJS/ESM import smoke are required verification until behavioral tests are added.

## Documentation maintenance

- Root short tier provides navigation and repo-wide rules. This file owns cross-feature contracts and rationale.
- `src/AGENTS.md` indexes modules. Small modules keep map and contracts in one `AGENTS.md`; complex modules split into short `AGENTS.md` and complete `AGENTS.full.md`.
- Keep maps path-first and contracts behavior-first. Delete obsolete rules in same change that removes their code.
