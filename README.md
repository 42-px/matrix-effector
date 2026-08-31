# Data Access Layer for matrix-js-sdk

This implementation of DAL uses the effector state manager.

## Installation

```sh
npm install @42px/matrix-effector
```

## Usage

```js
import { IndexedDBStore } from 'matrix-js-sdk'
import {
  initStoreFx,
  loginByPasswordFx,
  prependClientParams,
  onInitialSync,
  newMessagesLoaded,
  initTimelineWindowFx,
  $currentRoomId, // Use these stores in your view
  $messages,
  initRoom,
  onRoomInitialized,
  loadRoom,
  paginateForward,
  paginateBackward,
  searchRoomMessagesFx,
  loadTimelineWindowFx,
  onCachedState,
  getRoomsWithActivitiesFx,
  createOnSyncThrottled,
  checkEventPermissionsFx,
  getUrlPreviewFx
} from '@42px/matrix-effector'
import { sample } from 'effector'
import {
  initApp,
  onLoadMoreBack,
  onLoadMoreFront,
  onSearch,
  onSearchInput,
  onSearchResultSelect,
  roomSelected,
} from './events'
import {
  $rooms,
  $searchInput,
  $searchResults,
  $currentUser,
} from './state'

const chatWindowSize = 20

$rooms.on(getRoomsWithActivitiesFx.doneData, (_, value) => value)
$searchInput.on(onSearchInput, (_, value) => value)
$searchResults.on(searchRoomMessagesFx.doneData, (_, messages) => messages)
$currentUser.on(getLoggedUserFx.doneData, (_, user) => user)

const store: IndexedDBStore = new IndexedDBStore({
  indexedDB: window.indexedDB,
  dbName: 'zuggat-cache',
})
prependClientParams({
  baseUrl: process.env.MATRIX_BASE_URL,
  store,
  timelineSupport: true,
  unstableClientRelationAggregation: true,
})

sample({
  clock: initApp,
  target: initStoreFx,
})
sample({
  clock: initStoreFx.done,
  fn: () => ({
    user: 'username',
    password: 'password',
  }),
  target: loginByPasswordFx,
})
sample({
  clock: loginByPasswordFx.done,
  target: getLoggedUserFx,
})
// new messages event (live timeline)
newMessagesLoaded.watch((messages) => console.log(messages))

// on back pagination complete
onPaginateBackwardDone.watch(() => console.log('paginated back in history'))

// explicit triger to load live timeline (for example: to get to the end of history)
toLiveTimeline()

liveTimelineLoaded.watch(() => console.log('room live timeline loaded'))

// events to go to message in current room
loadRoomMessage({ initialEventId: 'messageId' })

loadRoomMessageDone.watch(() => console.log('loaded timeline around message'))

// To select current room trigger initRoom - it will also create a TimelineWindow instance for it
sample({
  clock: roomSelected,
  fn: (roomId) => ({ roomId }),
  target: initRoom,
})
sample({
  clock: onRoomInitialized,
  target: loadRoom,
})
sample({
  source: [$searchInput, $currentRoomId],
  clock: onSearch,
  filter: ([term, roomId]) => Boolean(roomId) && Boolean(term),
  fn: ([term, roomId]) => ({ term, roomId, orderBy: 'recent' }),
  target: searchRoomMessagesFx,
})
sample({
  clock: onSearchResultSelect,
  filter: $currentRoomId.map((roomId) => Boolean(roomId)),
  fn: (eventId) => ({
    initialEventId: eventId,
    initialWindowSize: chatWindowSize,
  }),
  target: loadRoom,
})
sample({
  clock: onLoadMoreBack,
  filter: $currentRoomId.map((roomId) => Boolean(roomId)),
  fn: () => ({ size: 10 }),
  target: paginateBackward,
})
sample({
  clock: onLoadMoreFront,
  filter: $currentRoomId.map((roomId) => Boolean(roomId)),
  fn: () => ({ size: 10 }),
  target: paginateForward,
})
const onSyncThrottled = createOnSyncThrottled(500)
sample({
  clock: [onCachedState, onInitialSync, onSyncThrottled],
  target: getRoomsWithActivitiesFx,
})
sample({
  source: { roomId: $currentRoomId, hasRoom: $hasRoom },
  clock: $selectedMessage.updates,
  filter: ({ hasRoom }, messageId) => hasRoom && Boolean(messageId),
  fn: ({ roomId }, messageId) => ({
    roomId: roomId as string,
    eventId: messageId as string,
  }),
  target: checkEventPermissionsFx,
})
checkEventPermissionsFx.doneData.watch(({ canRedact, canEdit }) => console.log(canRedact, canEdit))
```



## Utils

### get RoomMember Avatar url / Room Avatar Url
```ts
import { getRoomMemberAvatarUrl, getSenderAvatarUrl, Message } from '@42px/matrix-effector'

...

 const dialogAvatar = getRoomMemberAvatarUrl({
  roomId: item.roomId,
  userId: item.directUserId,
  width: 40,
  height: 40,
  resizeMethod: 'crop',
})

const avatarUrl = getSenderAvatarUrl({
  sender: message.sender,
  width: 40,
  height: 40,
  resizeMethod: 'crop',
})

```

# API Reference

## Store

### $messages

```ts
const $messages = store<Message>()
```

> Store provides access to messages in opened room

### $currentRoomId 

```ts
const $currentRoomId = store<RoomWithActivity["roomId"] | null>(null)
```
> Store provides access to roomId in opened room

### $currentRoom

```ts
const $currentRoom = store<RoomWithActivity | null>(null)
```
> Store provides access to opened room

### $currentRoomMembers

```ts
const $currentRoomMembers = store<MappedRoomMember[] | null>(null)
```

> Store contains members of the selected room

## Events 

### **onRoomMemberUpdate**

```ts
const onRoomMemberUpdate = event<RoomMember>()
```

> The event occurs when a new member is invited, the member enters the room, starts typing, changes his name, the member's power level changes.

### **onRoomLoaded**

```ts
const onRoomLoaded = event<void>()
```

> Event emmits when room initialized and messages loaded in $messages.

### **roomCreated**

```ts
const roomCreated = event<Room>()
```

> Event emmits when you are invited to a new room.


```ts
const directRoomCreated = event<Room>()
```

> Event emmits when you are invited to a new direct room.

> New rooms come in the matrix "Room" event.

## Effects 

### **createDirectRoomFx**

```ts
const createDirectRoomFx = effect<CreateDirectRoomParams, { roomId: string }, Error>()
```

> Creates a direct room with private visibility and set yur m.direct account data
