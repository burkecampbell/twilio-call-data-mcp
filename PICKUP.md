# PICKUP — twilio-call-data-mcp
Updated: 2026-08-05

## Done this session
- Scaffolded complete MCP server with 6 read-only tools: `search_calls`, `get_call`, `get_recording`, `list_agents`, `get_agent_activity`, `call_summary`
- Implemented all 4 design decisions: dual-labeled duration fields, explicit timezone handling, honest pagination with truncation flag, exponential backoff with retry surfacing
- 39 tests passing (Vitest): duration field labeling, timezone/DST conversion, pagination cursor round-trip, 429 backoff, empty result handling
- TypeScript strict mode, clean `tsc --noEmit` and `npm run build`
- GitHub Actions CI for Node 20+22 on every push
- Full README with tool reference, talk-time section (42 vs 35 example), decision log (4 entries)
- MIT license, .gitignore, .env.example

## What's live
- Nothing deployed yet — local only at `C:\Users\fuzzy\OneDrive\Desktop\Claude\twilio-call-data-mcp`

## Next
1. `git init` and initial commit (use `burkecampbell` GitHub, NOT RSG accounts)
2. `gh repo create burkecampbell/twilio-call-data-mcp --public --source .`
3. Push — verify CI goes green on GitHub Actions
4. Set repo description: "MCP server for read-only Twilio call data with explicit duration semantics, timezone handling, and honest pagination"
5. Set topics: `mcp`, `twilio`, `contact-center`, `cdr`, `voice`
6. Add to MCP community server lists
7. Write the talk-time post (standalone from the dedup post)
8. Add link to resume variants and profiles

## Known issues
- `talk_seconds` from TaskRouter is only populated for `get_agent_activity` (via reservation timestamps). For `search_calls` and `get_call`, it returns `null` because TaskRouter data requires separate correlation by task SID — a future enhancement would cross-reference CDR calls with TaskRouter tasks to populate both fields for every call.
- `get_recording` constructs the signed URL from the standard Twilio recording path — in production, you may want to use Twilio's `getRecordingMedia()` for a proper time-limited signed URL.

## Key files
- `src/index.ts` — MCP server entry point, tool registration
- `src/lib/types.ts` — all type definitions (DurationField, TimestampField, etc.)
- `src/lib/twilio-client.ts` — Twilio SDK wrapper with retry
- `src/lib/timezone.ts` — timezone validation and conversion
- `src/lib/retry.ts` — exponential backoff with jitter
- `src/lib/pagination.ts` — cursor encoding and truncation flag
- `src/tools/*.ts` — one file per MCP tool
- `tests/*.test.ts` — 5 test files, 39 tests
- `README.md` — the product narrative
