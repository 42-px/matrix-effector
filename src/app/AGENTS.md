# app

Owns the Matrix client lifecycle — login, create/start/stop/destroy, logged-user lookup — and is the only place where SDK events enter Effector.

## Map

- `domain.ts` — `appDomain = root.domain("app")`.
- `public.ts` — declarations only: sync events `onCachedState`/`onInitialSync`/`onSync`, the `createOnSyncThrottled(ms)` factory (patronum `throttle` over `onSync`), and the login/client/profile effects.
- `types.ts` — login params, `AuthData`, `CreateClientParams`, and `StateEventsContent` (`IContent & { isDirect?: boolean }`) for reading the room-create event.
- `init.ts` — effect handlers plus the whole `onClientEvent([...])` listener table.
- `index.ts` — re-exports `public.ts` and `types.ts`.

## Contracts

- The listener table is the SDK-to-Effector bridge and calls other modules' events directly: `Room.timeline` → `roomMessage` (only `m.room.message`/`m.room.redaction`, only live non-backfill events), `Room` → `directRoomCreated`/`roomCreated` (ignored unless own membership is `invite` or absent; direct is decided by `isDirect` in the room-create content), `Room.localEchoUpdated` → `updateMessages`, `RoomState.members`/`RoomState.newMember`/`RoomMember.*` → `onRoomMemberUpdate` (typing also fires `toggleTypingUser`), `User.*` → `onRoomUserUpdate`.
- `sync` states map to three different events: `PREPARED` → `onCachedState`, `SYNCING` after `PREPARED` → `onInitialSync`, `SYNCING` after `SYNCING` → `updateMessages` then `onSync`. All three carry the full `client().getRooms().map(toMappedRoom)` snapshot, so consumers must diff themselves.
- The only wiring in the module: `loginByPasswordFx.done` starts the client with `{ initialSyncLimit: 20 }`. Token login and `createClientFx` are not wired — the consumer starts the client itself (`createClientFx` does `createClient` → `store.startup()` → `startClient`).
- `loginByTokenFx` bypasses the SDK and POSTs `/_matrix/client/r0/login` with `fetch`, renaming the snake_case response into `AuthData`.
- `getLoggedUserFx` returns `null` when the client, user id or `getUser()` is missing; it patches `avatarUrl`/`displayName` from `getProfileInfo` because `getUser()` does not deliver them. `getProfileInfoFx` instead throws `UserNotFound`.
- `destroyClientFx` logs out, deletes all store data, stops the client and drops the singleton; it returns silently if no client exists.
