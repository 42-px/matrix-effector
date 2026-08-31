# Matrix Effector

Effector data-access package over `matrix-js-sdk`. Provides Matrix client
lifecycle, room state, timeline pagination, messages, profiles, push rules,
mapped DTOs, and media helpers.

## Installation

```sh
npm install @42px/matrix-effector
```

## Quick start

Package root import wires every Effector feature. Configure graph before
triggering events:

```ts
import { MemoryStore } from "matrix-js-sdk"
import { sample } from "effector"
import {
    $messages,
    $currentRoom,
    createClientFx,
    initRoom,
    loadRoom,
    onRoomInitialized,
} from "@42px/matrix-effector"

sample({
    clock: onRoomInitialized,
    fn: () => ({ initialWindowSize: 20 }),
    target: loadRoom,
})

$messages.watch((messages) => {
    console.log(messages)
})

$currentRoom.watch((room) => {
    console.log(room)
})

await createClientFx({
    createClientParams: {
        options: {
            baseUrl: "https://matrix.example.org",
            accessToken: "MATRIX_ACCESS_TOKEN",
            userId: "@alice:example.org",
            deviceId: "DEVICE_ID",
            store: new MemoryStore(),
            timelineSupport: true,
        },
    },
    startClientParams: {
        initialSyncLimit: 20,
    },
})

initRoom({ roomId: "!room:example.org" })
```

`createClientFx` creates the SDK client, starts its store, registers listeners,
and starts sync. `initRoom` creates a `TimelineWindow`; `onRoomInitialized`
then clocks the initial `loadRoom`. Call `destroyClientFx` during application
logout or teardown.

## Sync and room list

SDK sync states enter Effector through three events:

- `onCachedState` — cached rooms became available.
- `onInitialSync` — first live sync completed.
- `onSync` — later live sync update.

Each carries `MappedRoom[]`. Convert it to activity-enriched rooms with
`getRoomsWithActivitiesFx`:

```ts
import { sample } from "effector"
import {
    createOnSyncThrottled,
    getRoomsWithActivitiesFx,
    onCachedState,
    onInitialSync,
} from "@42px/matrix-effector"

const onSyncThrottled = createOnSyncThrottled(500)

sample({
    clock: [onCachedState, onInitialSync, onSyncThrottled],
    target: getRoomsWithActivitiesFx,
})
```

## Main API

### Client and account

- `createClientFx` — create, initialize, and start client from an existing
  Matrix session.
- `destroyClientFx` — logout, clear store, stop sync, remove listeners.
- `loginByPasswordFx`, `loginByTokenFx` — login flows.
- `initStoreFx`, `startClientFx`, `stopClientFx`, `logoutFx` — lower-level
  lifecycle effects.
- `getLoggedUserFx`, `getProfileInfoFx` — mapped user reads.
- `client()`, `createClient()`, `destroyClient()` — imperative SDK boundary.

### Current room

- `initRoom`, `clearCurrentRoomState` — select or clear current room.
- `$currentRoomId`, `$currentRoom`, `$timelineWindow`, `$isLive` — current
  room state.
- `$currentRoomMembers`, `$currentJoinedRoomMembers`,
  `$currentRoomInvitedMembers`, `$typingMembers` — member state.
- `loadRoom`, `loadRoomMessage`, `toLiveTimeline` — timeline positioning.
- `createRoomFx`, `createDirectRoomFx`, `joinRoomFx`, `leaveRoomFx` — room
  lifecycle.
- `inviteUserFx`, `inviteUsersFx`, `kickUserRoomFx`, `renameRoomFx` — room
  administration.
- `getRoomsWithActivitiesFx`, `searchRoomMessagesFx`, `getRoomInfoFx` — room
  reads.
- `$canInvite`, `$canKick`, `$canBan`, `$canRedact`,
  `$canSendDefaultEvent`, `$canSetDefaultState` — current-room permissions.

### Messages

- `$messages` — full mapped snapshot of current timeline window.
- `paginateBackward`, `paginateForward` — request more events.
- `$canPaginateBackward`, `$canPaginateForward` and matching pending stores —
  pagination state.
- `newMessagesLoaded` — live incoming batch.
- `sendMessageFx`, `editMessageFx`, `deleteMessageFx` — message mutations.
- `readAllMessagesFx` — move room read markers.
- `checkEventPermissionsFx` — derive `canRedact` and `canEdit`.
- `uploadContentFx`, `onUploadProgress` — Matrix media upload.
- `getUrlPreviewFx` — URL preview with timeout fallback.

### Profile and notifications

- `updateDisplayNameFx`, `updateAvatarUrlFx` — own Matrix profile.
- `getNotificationRulesFx` — read push rules.
- `setNotificationRuleActionFx`, `setNotificationRuleEnabledFx`,
  `deleteNotificationRuleFx` — mutate push rules.

### Utilities

- `mxcUrlToHttp` — convert MXC URI through current client.
- `getSenderAvatarUrl`, `getRoomMemberAvatarUrl` — avatar URLs.
- `getUploadCredentials` — authenticated Matrix media upload endpoint.

```ts
import {
    getRoomMemberAvatarUrl,
    getSenderAvatarUrl,
} from "@42px/matrix-effector"

const roomMemberAvatar = getRoomMemberAvatarUrl({
    roomId: "!room:example.org",
    userId: "@alice:example.org",
    width: 40,
    height: 40,
    resizeMethod: "crop",
})

const senderAvatar = getSenderAvatarUrl({
    sender: message.sender,
    width: 40,
    height: 40,
    resizeMethod: "crop",
})
```

## Runtime contracts

- Importing package root has side effects: it installs feature handlers,
  reducers, SDK listeners, and `sample` wiring once.
- Create client before calling Matrix-backed effects.
- Room and message stores represent one globally selected room.
- Matrix SDK lookups are nullable. Effects reject when required room, user,
  event, or timeline state is absent.
- Direct rooms use `m.direct` account data instead of member-count heuristics.

## Development

```sh
npm ci
npm run check-types
npm run lint
npm run build
```

`npm run lint` applies fixes.
