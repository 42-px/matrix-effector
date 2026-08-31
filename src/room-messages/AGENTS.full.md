# room-messages — contracts

Short tier: [AGENTS.md](AGENTS.md).

## Map

- `domain.ts` — `messagesDomain = root.domain("messages")`.
- `public.ts` — declarations only: `$messages`, `$currentRoomUnreadMessageCount`, the four pagination stores, the events (`updateMessages`, `roomMessage`, `newMessagesLoaded`, `paginateForward`/`paginateBackward` and their `*Done` counterparts, `onUploadProgress`) and the message effects.
- `private.ts` — `paginateRoomFx` with its two `attach` wrappers `paginateBackwardFx`/`paginateForwardFx` (they inject `[$currentRoomId, $timelineWindow]` and the direction), `updateMessagesFx`, `updateCurrentRoomUnreadMessageCountFx`, and `setMessages` — the derived, race-filtered event described below.
- `types.ts` — pagination params, message payloads, `EventPermissions`, `UploadContentParams`/`UploadProgress`/`UploadContentResult`, `UrlPreview`.
- `init.ts` — store reducers, the `$paginateFilter` combine, all wiring, and every `.use` handler.
- `index.ts` — re-exports `public.ts` and `types.ts`; `private.ts` stays internal, so nothing outside can start a pagination effect except through `paginateForward`/`paginateBackward`.

## Where the message list comes from

- `setMessages` is the single writer of `$messages`, `$canPaginateForward`, `$canPaginateBackward` and of `room`'s `$isLive`. It is a derived event: a `sample` of `$currentRoomId` clocked by `loadRoomFx.done`, `paginateRoomFx.done` and `updateMessagesFx.done`, whose `filter` compares the current room id with `params.roomId` of the finished effect.
- That filter is the race elimination the module exists around: all three effects carry a `MessageResponse` for the room they were started for, and a room switch between start and resolution must not paint the previous room's messages over the new one. Any new source of messages must join this `sample`, not write `$messages` directly.
- `$isLive` is declared in `room` but reduced here, because only the timeline responses received in this module know whether the window can still paginate forward. `isLive` is exactly "cannot paginate forward".
- `$messages`, `$currentRoomUnreadMessageCount`, `$isLive` and the pagination stores all reset on `$currentRoomId`; `$canPaginate*` additionally reset on `loadRoom`, since a reload restarts the window.

## Pagination

- `$paginateFilter` = `$loadFilter` (room id and timeline window present) and none of `$paginateBackwardPending`, `$paginateForwardPending`, `$loadRoomFxPending`. Both `paginateForward` and `paginateBackward` are gated by it, so concurrent paginations and pagination during a room load are impossible — the shared `TimelineWindow` is stateful and does not tolerate overlapping `paginate` calls.
- The pending stores mirror the `attach` wrappers, not `paginateRoomFx`, which is what keeps the two directions distinguishable; `onPaginateBackwardDone`/`onPaginateForwardDone` come from the same wrappers' `.done`.
- `paginateRoomFx` translates the direction into the SDK's `EventTimeline.FORWARDS`/`BACKWARDS`, paginates, then re-reads the whole window through `getMessages`. Responses are full snapshots, never deltas.

## Live updates

- Incoming events arrive as `roomMessage` (fired by the `app` listener table) and are batched by `createRoomMessageBatch()` — `batchEvents` from `@42px/effector-extra`. Package initialization creates this batch with the current interval before consumers can call `createClient`, so it uses the default 500 ms; changing `messageBatchInterval` affects only batches created later.
- The batch drives `loadNewMessagesFx`, an `attach` over `paginateForwardFx` that paginates forward by exactly the batch size. `newMessagesLoaded` then fires with the batch's own messages (`params.messages`), not with the freshly paginated result — consumers that need the reconciled list read `$messages`.
- `updateMessages` (fired on `Room.localEchoUpdated` and on every `SYNCING → SYNCING` sync) is throttled to 800 ms and requires a non-null `$timelineWindow` before reaching `updateMessagesFx`, which re-reads the current window without paginating.
- Every `$messages.updates` with a non-null `$currentRoomId` refreshes `$currentRoomUnreadMessageCount` from the SDK's `getUnreadNotificationCount()`.
- `sendMessageFx.done`, debounced 500 ms, moves the read markers to the sent event, so sending a burst marks the room read once.

## Matrix SDK boundary

- Edits are sent as a normal message carrying `m.new_content` plus an `m.relates_to` replacement pointing at the original event, with an empty top-level `body`; the SDK has no edit call.
- `deleteMessageFx` redacts and returns only the redaction event id; the redaction comes back through the timeline like any other event.
- `uploadContentFx` is synchronous by design: it returns `{ promise, abort? }` so the caller can cancel an upload, and reports bytes through the `onUploadProgress` event. That callback is invoked from the SDK's progress handler outside the effect, so it escapes the Effector scope — do not rely on it inside a fork. Its options object is cast `as any` because the SDK's upload options do not include `rawResponse`/`onlyContentUri` in the typed overload used here.
- `getUrlPreviewFx` never rejects: it resolves `{ "og:url": url }` on failure and races the request against a timeout (5 s by default), because previews are decoration and must not fail a render.
- `checkEventPermissionsFx` derives `canRedact` from `maySendRedactionForEvent`, excluding `m.room.server_acl` (missing from the SDK types), and `canEdit` only for own, non-cancelled, non-redacted `m.text`/`m.emote` events with a string body.
- Nullable SDK lookups throw the shared errors: `RoomNotFound`, `EventNotFound`, `UserNotLoggedIn`, `ClientNotInitialized`, `TimelineWindowUndefined`.
