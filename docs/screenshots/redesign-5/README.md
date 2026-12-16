# Redesign stage 5: the smaller fixes (2026-12-16)

"Before" is `main` at e3a6686 (stage 4, live). "After" is the tip of the
stage 5 branch named beside each picture.

All were taken from local production builds against a stand-in for Supabase,
signed in as a made-up seller. Every person and message shown is made up. No
MLS data and no client data is in these pictures.

Part 1 (`feat/titles-chat`). The new tab titles ("Messages | My portal |
Vabrato", "Leads | Vabrato Console") show in the browser's tab, which these
pictures do not include.

| File | What it shows |
|---|---|
| `1-messages-phone.jpg` | Messages at 390 px with 230 made-up messages. Before: the page showed the oldest 200 (it stops at "200 of 230") and the box to write in sits below the fold. After: the latest 200, opening at the newest ("230 of 230"), with the wiring banner at the top and the box and Send just above the tab bar |
| `2-messages-computer.jpg` | The same at 1440 px |
| `3-messages-short-phone.jpg` | A short conversation (3 messages) at 390 px, before and after |

Part 2 (`feat/smaller-fixes`), after only, signed in as a made-up buyer and seller:

| File | What it shows |
|---|---|
| `4-part-2-phone.jpg` | The price history at 320 px in its own sideways-scrolling area (dates and events fit; the price is a swipe away). What changed at 390 px with the shorter page header and the IDX mark beside "Listing courtesy of …" for another broker's listing. The end of Messages at 390 px: the agent card without a Message button, and the 24 px Privacy and Terms links |
