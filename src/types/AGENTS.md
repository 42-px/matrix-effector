# types

Shared vocabulary of the package: the mapped shapes every module exchanges instead of raw SDK objects, plus the `m.room.message` content unions.

## Map

- `index.ts` — mapped entities (`MappedUser`, `MappedRoom`, `RoomWithActivity`, `Message`, `MessageEvent`), enums (`Presence`, `MatrixMembershipType`, `UserRole`), power-level content (`RoomPowerLevelsContent`), the params types of the `utils.ts` helpers, `CreateClientOptions`, `MatrixLoginPayload`, and the `EventListener` tuple consumed by `onClientEvent`. Re-exports `./content`.
- `content.ts` — `MsgType`, `Relation`, one content type per msgtype (`TextContent`, `ImageContent`, `FileContent`, `AudioContent`, `VideoContent`, `LocationContent`, `EmoteContent`, `NoticeContent`, `BadEncryptedContent`) and their `MessageContent` union.

## Contracts

- The only runtime output of the module is its enums: no domain, no units, no `init.ts`. Everyone imports it as `@/types`, which is `index.ts` plus its re-export of `content.ts`.
- Mapped types are deliberately narrower than the SDK's: `MappedUser` `Pick`s the six `User` fields the package needs and adds `presence`, so an SDK `User` never reaches a store. `Message.sender` is the exception — it keeps the live `RoomMember`.
- `Message` is the merged view (original event id, edited/redacted/seen flags) and `MessageEvent` the per-event view; `mappers.ts` produces both, and `mergeMessageEvents` folds events into `Message`.
- Content types come in formatted/unformatted pairs so that `format` and `formatted_body` are either both present or both `undefined`; keep the pair when adding a msgtype, and add the new type to `MessageContent`. `Record<string, never>` in that union covers redacted and unknown content.
- `EncryptedFile` is `any` — encrypted attachments are unmodelled.
