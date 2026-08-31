# profile

Own-user profile mutations: display name and avatar URL.

## Map

- `domain.ts` — `d = root.domain("profile")`; exported under the short name `d`, unlike the other modules' `<name>Domain`.
- `public.ts` — declarations only: `updateDisplayNameFx`, `updateAvatarUrlFx`.
- `init.ts` — the two handlers, thin wrappers over `setDisplayName`/`setAvatarUrl`.
- `index.ts` — re-exports `public.ts`; the module has no types file.

## Contracts

- No stores, no events, no wiring: the module is a pair of effects, and reading the profile back belongs to `app` (`getLoggedUserFx`, `getProfileInfoFx`).
- `updateAvatarUrlFx` takes an `mxc://` URL, not an HTTP one — upload through `uploadContentFx` in `room-messages` first.
- Neither handler refreshes any store; a consumer that shows the profile has to re-read it after the effect resolves.
