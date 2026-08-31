import {
    AccountDataEvents,
    MatrixEvent,
    RoomMember,
    User,
    Room,
    EventType
} from "matrix-js-sdk"
import {
    ROOM_MESSAGE_EVENT,
    ROOM_REDACTION_EVENT
} from "./constants"
import { client } from "@/matrix-client"
import {
    EventNotFound,
    RoomNotFound,
    UserNotFound,
    UserNotLoggedIn
} from "./errors"
import { StateEventsContent } from "./app/types"
import { MappedRoomMember } from "./room"
import {
    Message,
    MessageEvent,
    MappedRoom,
    RoomInfo,
    MessageContent,
    MappedUser,
    Presence,
    RoomWithActivity,
    MatrixMembershipType,
    RoomPowerLevelsContent,
    UserRole
} from "./types"

export const toMessageSeen = (
    message: Message,
    myUserId: string,
    room: Room
): Message => {
    message.seen = room.getJoinedMembers().some((member) => {
        if (member.userId === myUserId) return false
        return room
            .hasUserReadEvent(member.userId, message.originalEventId)
    })
    return message
}

const getMappedContent = (event: MatrixEvent) => (
    event.getContent<MessageContent>()
)

const getEventId = (event: MatrixEvent): string => (
    event.getId() ?? `${event.getSender()}-${event.getTs()}`
)

export const getIsDirectRoomsIds = (): string[] => {
    const directRooms = client()
        .getAccountData(EventType.Direct)
        ?.getContent<AccountDataEvents[EventType.Direct]>()
    if (!directRooms) return []
    return Object.values(directRooms).flat()
}

export const checkIsDirect = (roomId: string): boolean => (
    getIsDirectRoomsIds().includes(roomId))

export function toMessageEvent(event: MatrixEvent): MessageEvent {
    const sender = event.sender
    if (!sender) throw new UserNotFound()
    const payload: MessageEvent = {
        eventId: getEventId(event),
        // если есть клиентская агрегация, то этот метод отдает последний контент
        content: getMappedContent(event),
        originServerTs: event.getDate(),
        roomId: event.getRoomId() as string,
        sender,
        type: event.getType(),
        redaction: event.isRedaction(),
        redacted: event.isRedacted(),
        editing: Boolean(event.isRelation()),
    }
    if (event.hasAssociation()) {
        payload.relatedEventId = event.getAssociatedId()
    }
    return payload
}

export function toMessage(
    event: MatrixEvent,
    originalEventId?: MatrixEvent["event"]["event_id"]
): Message {
    const relation = event.getRelation()
    const sender = event.sender
    if (!sender) throw new UserNotFound()
    return {
        originalEventId: originalEventId !== undefined ?
            originalEventId :
            getEventId(event),
        content: getMappedContent(event),
        sender,
        originServerTs: event.getDate(),
        edited: relation?.rel_type === "m.replace",
        redacted: event.isRedacted() || event.isRedaction(),
    }
}

export function toMappedRoom(room: Room): MappedRoom {
    return {
        roomId: room.roomId,
        name: room.name,
        summary: room.summary,
        myMembership: room.getMyMembership() as MatrixMembershipType
    }
}

export function mergeMessageEvents(
    acc: Message[],
    event: MatrixEvent
): Message[] {
    if (event.isRelation("m.replace") || event.isRedaction()) {
        return acc
    }
    acc.push(toMessage(event))
    return acc
}

export function toRoomInfo(room: Room): RoomInfo {
    return {
        roomMembersCount: room.getJoinedMemberCount()
    }
}

export const toMappedUser = (user: User): MappedUser => (
    {
        avatarUrl: user.avatarUrl,
        userId: user.userId,
        currentlyActive: user.currentlyActive,
        displayName: user.displayName,
        lastActiveAgo: user.lastActiveAgo,
        lastPresenceTs: user.lastPresenceTs,
        presence: user.presence as Presence,
    }
)

export function toMappedRoomMember(
    roomMember: RoomMember,
    user: User
): MappedRoomMember {
    let role = undefined
    if (roomMember.powerLevel === 100) {
        role = UserRole.admin
    } else if (roomMember.powerLevel === 50) {
        role = UserRole.moderator
    }
    return {
        membership: roomMember.membership,
        name: roomMember.name,
        powerLevel: roomMember.powerLevel,
        powerLevelNorm: roomMember.powerLevel,
        rawDisplayName: roomMember.rawDisplayName,
        roomId: roomMember.roomId,
        typing: roomMember.typing,
        user: toMappedUser(user),
        userId: roomMember.userId,
        role,
    }
}

export function toRoomWithActivity(
    room: MappedRoom, 
    maxHistory = 99
): RoomWithActivity {
    const cl = client()
    const matrixRoom = cl.getRoom(room.roomId)
    if (!matrixRoom) throw new RoomNotFound()
    const events = matrixRoom.getLiveTimeline().getEvents()
    const myUserId = cl.getUserId()
    if (!myUserId) throw new UserNotLoggedIn()
    const powerLevelsEvent = matrixRoom.currentState
        .getStateEvents(EventType.RoomPowerLevels, "")
    if (!powerLevelsEvent) {
        throw new EventNotFound(`Room ${room.roomId} has no power levels`)
    }
    const powerLevelsContent = powerLevelsEvent
        .getContent<RoomPowerLevelsContent>()

    const isDirect = Boolean(matrixRoom.currentState
        .getStateEvents(
            EventType.RoomCreate, 
            ""
        )?.getContent<StateEventsContent>()?.isDirect)

    let unreadCount = 0
    for (let i = events.length - 1; i >= 0; i--) {
        if (i === events.length - maxHistory) break
        const eventId = events[i].getId()
        const isReadUpTo = eventId !== undefined &&
            matrixRoom.hasUserReadEvent(myUserId, eventId)
        if (isReadUpTo) {
            break
        }
        unreadCount += 1
    }
    const mergedMessageEvents = events
        .filter((event) => [ROOM_MESSAGE_EVENT, ROOM_REDACTION_EVENT]
            .includes(event.getType()))

    const lastEvent = mergedMessageEvents[mergedMessageEvents.length - 1]
    let lastMessage = lastEvent ? toMessage(lastEvent) : undefined

    if (lastMessage) {
        if (lastMessage.sender.userId !== myUserId) {
            lastMessage.seen = matrixRoom
                .hasUserReadEvent(myUserId, lastMessage.originalEventId) 
        } else {
            lastMessage = toMessageSeen(
                lastMessage,
                myUserId,
                matrixRoom
            )
        }
    }
    const DMUser = isDirect
        ? matrixRoom.getMember(matrixRoom.guessDMUserId())
        : null

    // Если у тебя нет прав в комнате, то тебя не будет в списке юзеров. 
    const myPowerLevel = powerLevelsContent.users[myUserId] ?? 0
    return {
        ...room,
        unreadCount,
        lastMessage,
        isDirect,
        directUserId: DMUser?.userId,
        // ToDo: Разобраться, почему у для некоторых юзеров не прилетает объект user в DMUSER
        // Гипотеза 1: Шифрованные чаты как-то с этим могут быть связаны
        isOnline: DMUser
            ? Boolean(DMUser.user?.currentlyActive)
            : undefined,
        lastActivityTS: matrixRoom.getLastActiveTimestamp(),
        powerlevels: powerLevelsContent,
        myPowerLevel,
        canBan: myPowerLevel >= powerLevelsContent.ban,
        canKick: myPowerLevel >= powerLevelsContent.kick,
        canInvite: myPowerLevel >= powerLevelsContent.invite,
        canRedact: myPowerLevel >= powerLevelsContent.redact,
        canSendEvents: {
            canChangeHistoryVisivility: (
                myPowerLevel >= powerLevelsContent
                    .events[EventType.RoomHistoryVisibility]
            ),
            canChangeRoomAvatar: (
                myPowerLevel >= powerLevelsContent.events[EventType.RoomAvatar]
            ),
            canChangeRoomName: (
                myPowerLevel >= powerLevelsContent.events[EventType.RoomName]
            ),
            canChangeRoomPowerLevels: (
                myPowerLevel >= powerLevelsContent
                    .events[EventType.RoomPowerLevels]
            ),
            canChangeCanonicalAlias: (
                myPowerLevel >= powerLevelsContent
                    .events[EventType.RoomCanonicalAlias]
            ),
            canChangeRoomEncryption: (
                myPowerLevel >= powerLevelsContent
                    .events[EventType.RoomEncryption]
            ),
            canChangeRoomServerAcl: (
                myPowerLevel >= powerLevelsContent
                    .events[EventType.RoomServerAcl]
            ),
            canChangeRoomTobstone: (
                myPowerLevel >= powerLevelsContent
                    .events[EventType.RoomTombstone]
            )
        }
    }
}
