# Roundbook

**Try a two-person handoff** · Have one workspace member assign a check and a second member record the finding. Reopen the card as the first member to verify the saved result.

Roundbook helps a small workshop answer three questions at shift change. Which machines need attention? Who owns each check? What did the technician find?

![Illustration of a workshop inspection with sample data](preview.svg)

## Try an inspection

1. Open the sample board and choose a machine. Set a due date and assign a technician.
2. Check the board summary for overdue work.
3. Complete the inspection with a written finding so the next shift can see the result.

The sample board resets on reload. Sign in with ChatGPT and create a workspace to save inspections. The owner can invite teammates by email. Assigning a technician by name only labels the work order. Private deployments also require site access.

## How it works

```mermaid
flowchart TD
  UI[React inspection board] -->|Sample| Local[Temporary browser data]
  UI -->|Workspace| API[Desk API]
  API --> Access{Member of this workspace?}
  Access -->|No| Reject[Reject request]
  Access -->|Yes| Store[Drizzle and Cloudflare D1]
```

The [board](app/page.tsx) talks to the [desk route](app/api/desk/route.ts). The route checks identity and workspace membership. Version checks prevent an older edit from overwriting a teammate’s newer finding.

## Shift Sprint

Open **Play Shift Sprint** for a five-round dispatch puzzle. Compare the walk time, check time and deadline, then choose the job with the smallest margin. Each run draws from generated practice scenarios. High scores stay on the current device.

The ten-pack sprint runs 7–16 December 2026 in India time. Run `node scripts/shift-sprint.mjs --check` to validate the deck. From a clean checkout, `node scripts/shift-sprint.mjs --release` adds missing rounds through today, one content commit per round. The generator caps the deck at 1,010 rounds.

## Run and deploy

Start with Node.js 22.13 or later. The [setup and operations guide](SETUP.md) covers dependencies, local database migrations, authentication, publishing and diagnostic commands.
