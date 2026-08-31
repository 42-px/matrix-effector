# src/

Effector bindings over `matrix-js-sdk`: every module declares its units and wires them to a single shared `MatrixClient`. `index.ts` is the package's public API, re-exporting all modules plus `Room`, `MatrixEvent`, `RoomMember` from the SDK, and importing `./init` for its side effects.

## Modules

- [app/](app/AGENTS.md) — client lifecycle: login, create/start/stop, sync-state fan-out, logged user.
- [room/](room/AGENTS.md) — current room, timeline window, members, power levels, room creation and typing.
- [room-messages/](room-messages/AGENTS.md) — message list of the current room: loading, pagination, send/edit/delete, uploads, read markers.
- [notifications/](notifications/AGENTS.md) — Matrix push rules: read, toggle, retarget, delete.
- [profile/](profile/AGENTS.md) — own display name and avatar.
- [types/](types/AGENTS.md) — shared mapped types and message-content unions; no units.

## Top-level files

- `root.ts`, `init.ts`, `index.ts` — root domain every module domain inherits from; the single side-effect entry point importing each module's `init.ts`; the package barrel.
- `matrix-client.ts` — module-level `MatrixClient` singleton (`createClient`/`client`/`destroyClient`), the listener registry `onClientEvent` replayed onto every new client, and `createRoomMessageBatch()`.
- `mappers.ts`, `utils.ts` — SDK objects to mapped types (`toMessage`, `toMappedRoom`, `toMappedUser`, `toRoomWithActivity`, …) and timeline/avatar/`m.direct` helpers.
- `constants.ts`, `errors.ts` — Matrix event-type and login-type strings; `@42px/custom-errors` classes thrown by effect handlers.

## Layer contracts

- Feature stores, events, and base effects are created through a module domain inherited from `root.ts` (`root.domain("<module>")` in `domain.ts`); derived `attach`/`sample` units stay inside the feature, and effect handlers are attached in `init.ts`.
- File roles: `domain.ts` domain, `types.ts` types, `public.ts` cross-module units, optional `private.ts` internal units, `init.ts` all wiring and `.use` handlers, `index.ts` barrel over `public.ts` and `types.ts` only — `private.ts` never leaves its module.
- Handlers call `client()` at call time; the singleton is replaced by `createClient`, so a captured client goes stale.
