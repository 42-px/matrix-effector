# notifications

Matrix push rules: read the whole rule set, change a rule's actions, enable/disable it, delete it.

## Map

- `domain.ts` — `notificationDomain = root.domain("notification")`.
- `public.ts` — declarations only: `getNotificationRulesFx`, `setNotificationRuleActionFx`, `setNotificationRuleEnabledFx`, `deleteNotificationRuleFx`.
- `types.ts` — hand-written push-rule model: the `.m.rule.*` id unions per kind, `NotificationAction`, `NotificationRule<RuleType>`, `NotificationRulesResult`, and the three param types.
- `init.ts` — the four handlers over `getPushRules`/`setPushRuleActions`/`setPushRuleEnabled`/`deletePushRule`.
- `index.ts` — re-exports `public.ts` and `types.ts`.

## Contracts

- The module keeps no state: every effect hits the homeserver, and `getNotificationRulesFx` must be re-run to observe a change.
- `types.ts` does not reuse the SDK's push-rule types — `getPushRules()` is cast to `NotificationRulesResult`, and `payload.actions` is cast to `any` in `setNotificationRuleActionFx` because the SDK's `actions` type rejects the `set_tweak` object form the spec allows. Both casts are the reason these types exist; keep them in sync with the SDK when it is upgraded.
- `ruleId` unions stay open (`| string`): `room` and `sender` rules use a room id or user id as the rule id.
- Error behaviour differs per effect and consumers depend on it: `setNotificationRuleActionFx` and `deleteNotificationRuleFx` reject, while `setNotificationRuleEnabledFx` logs and swallows the error, so its `.fail` never fires.
- `setNotificationRuleEnabledFx` also fetches and `console.error`-dumps the rule set before writing — leftover debugging, not a contract; the extra request can be dropped.
