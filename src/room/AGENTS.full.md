# room — contracts

Short tier: [AGENTS.md](AGENTS.md).

## Map

- `domain.ts` — `roomDomain = root.domain("room")`.
- `public.ts` — declarations only, plus the `DEFAULT_*_POWERLEVEL` constants and every derived store: `$currentJoinedRoomMembers`/`$currentRoomInvitedMembers` (filtered by membership), the six `$can*` comparisons, and `$loadFilter`. No handler, no wiring.
- `private.ts` — `initRoomFx`, `updatePowerLevelFx`, `updateRequiredPowerLevelForRoomFx`: the effects that only this module's own wiring may trigger.
- `types.ts` — params of the effects and events, `MappedRoomMember`, `MessageResponse`, `RoomPowerLevels`, `RoomPermissions`, and the `Visibility`/`Preset`/`InitialState` room-creation shapes.
- `init.ts` — the whole runtime: `attach` clones, the debounce, store reducers, `sample` wiring, and all `.use` handlers.
- `index.ts` — re-exports `public.ts` and `types.ts` only; `room-messages` reaches `$currentRoomId`, `$timelineWindow`, `$loadFilter`, `$loadRoomFxPending`, `$isLive` and `loadRoomFx` through it.

## Current room state

- `initRoom({ roomId })` is the entry point. It writes `$currentRoomId` and starts `initRoomFx`, which builds a fresh `TimelineWindow` over the room's unfiltered timeline set into `$timelineWindow`.
- `$currentRoomId` is the reset key of the module: `$timelineWindow`, `$currentRoomMembers`, `$myPowerLevel` and all six `$requiredPowerLevelFor*` stores reset on any change of it, so switching rooms cannot leave a stale window or stale permissions behind. `$currentRoom` and `$currentRoomId` themselves reset on `clearCurrentRoomState`, and `$typingMembers` on `clearTypingMember` — leaving a room is therefore two calls, not one.
- A non-null `$currentRoomId` drives three fan-outs: `getCurrentRoomFx` (an `attach` over `getRoomByIdFx`) fills `$currentRoom`, `getRoomMembers` fires, and `updatePowerLevelFx` plus `updateRequiredPowerLevelForRoomFx` refresh the levels.
- `onRoomInitialized` fires on `initRoomFx.done` with a `void` payload; consumers read `$timelineWindow` themselves rather than receiving it.
- `$typingMembers` is a `roomId -> RoomMember[]` map fed by `toggleTypingUser` (called from the `app` listener table). A member that stops typing while alone in the list is `delete`d from the previous state object before the copy is returned — the reducer mutates its input; nothing observes that today, but do not rely on the previous value elsewhere. A stop event for an unknown room returns `undefined`, which Effector treats as "no update".

## Load and timeline

- `loadRoomFx` is declared once and reached only through three `attach` clones — `loadInitialRoomFx`, `loadRoomMessageFx`, `toLiveTimelineFx` — one per entry point (`loadRoom`, `loadRoomMessage`, `toLiveTimeline`). The clones exist so that each path has its own `.done`, mapped to `onRoomLoaded`, `loadRoomMessageDone` and `liveTimelineLoaded` respectively. `$loadRoomFxPending` mirrors the shared parent's `pending`, so it is true for whichever clone is running.
- Each path is one `sample` over `[$currentRoomId, $timelineWindow]` clocked by its event and filtered by `$loadFilter` (both non-null). The `as string` / `as TimelineWindow` casts inside `fn` are only sound because of that filter — keep the filter when adding a path.
- Direction defaults to `BACKWARD`: `loadRoom` accepts an override, `loadRoomMessage` and `toLiveTimeline` hardcode it.
- `loadRoomFx` loads the window around `initialEventId`, and when it comes back with fewer events than `initialWindowSize` it paginates once more in the requested direction to fill the gap. It reports `isLive` as "cannot paginate forward", which is what `room-messages` writes into `$isLive`.

## Members and power levels

- Member refresh always goes through the `getRoomMembers` event, debounced 500 ms, then `getRoomMembersFx` (an `attach` over `getMembersByRoomIdFx`) with the current room id. Three sources trigger it: a new `$currentRoomId`, `onRoomMemberUpdate` whose member belongs to the current room, and `onRoomUserUpdate` for a user already present in `$currentRoomMembers`. The debounce is what keeps a burst of `RoomMember.*`/`User.*` SDK events from re-mapping the member list per event.
- `getMembersByRoomIdFx` throws `UserNotFound` when the SDK has a room member without a matching `User`, so a single unknown user fails the whole refresh.
- `updateRequiredPowerLevelForRoomFx` reads `m.room.power_levels` and substitutes the `DEFAULT_*_POWERLEVEL` constants for missing keys; the `$can*` stores are plain `$myPowerLevel >= required` comparisons, so they stay meaningful on rooms with a partial power-levels event.
- `getPermissionsByRoomIdFx` answers the same question for an arbitrary room id without touching the stores, and deliberately does not apply the defaults — a missing key yields `undefined` and therefore `false`. Use the stores for the current room and this effect only for other rooms.

## Matrix SDK boundary

- Handlers resolve `client()` at call time; nothing captures the client, because `createClient` replaces the singleton.
- Nullable SDK lookups are converted to thrown errors: `getRoom` → `RoomNotFound`, `getUserId`/`getMember`/`getUser` → `UserNotFound`, missing timeline window → `TimelineWindowUndefined`, absent client in `getRoomsWithActivitiesFx` → `ClientNotInitialized`. The one exception is `getRoomByIdFx`, which returns `null` for an unknown room so that `$currentRoom` can hold `null` instead of failing.
- `createDirectRoomFx` first looks through the `m.direct` account data for a room already containing the peer and returns it instead of creating a duplicate; on creation it marks `is_direct`, stamps `isDirect`/`creator` into `creation_content`, and writes `m.direct` through `setDirectRoom`. `createRoomFx`/`createDirectRoomFx` cast their options `as any` — the SDK's `ICreateRoomOpts` does not accept `creation_content` and the mapped `initial_state` shape.
- `inviteUserFx`/`inviteUsersFx` refuse direct rooms with `CantInviteUsers` and translate HTTP 403 into `NotEnoughPermissions`; `inviteUsersFx` invites sequentially and aborts on the first failure.
- `searchRoomMessagesFx` builds `MatrixEvent`s from the raw search results and back-fills `event.sender` from a per-call member cache, because search responses carry no sender member.
- `sendTypingFx` always passes `TYPING_SERVER_TIMEOUT` (5 s) as the server-side expiry; a consumer keeping the indicator alive must re-send before it lapses.

## Known gaps

- `inviteUserFx` swallows every non-403 error: the `catch` only rethrows for 403, so an unrelated failure resolves the effect as if the invite succeeded.
- `joinRoomFx` maps the joined room through `toRoomWithActivity` immediately; the activity fields are computed from whatever the sync has delivered at that moment.
