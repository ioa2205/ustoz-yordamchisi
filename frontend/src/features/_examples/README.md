# `_examples/`

Canonical hook shapes for the four common cases. Copy-paste into a feature
folder, rename, and edit. The four are:

| Pattern                                 | File                                       |
| --------------------------------------- | ------------------------------------------ |
| Cursor-paginated infinite list          | [useClassrooms.ts](./useClassrooms.ts)     |
| Single-resource read                    | [useClassroom.ts](./useClassroom.ts)       |
| Optimistic mutation with rollback       | [useFavoriteToggle.ts](./useFavoriteToggle.ts) |
| Pessimistic mutation + job-status poll  | [useGenerateLesson.ts](./useGenerateLesson.ts) |

Rules of thumb:

- Hooks contain the API call and `useQuery`/`useMutation` glue. **No business
  logic** (computing derived values, side effects beyond cache touches).
- The page composes hooks. If you find yourself orchestrating three hooks
  inside one hook, that's a sign the page should do it instead.
- Always type the return via the schema (`Classroom`, `Paginated<T>`).
- For server components: import `api` from `@/lib/api/client` and call
  `api.GET(...)` directly — there's no hook needed for one-shot SSR fetches.
