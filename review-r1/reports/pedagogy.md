SCORE: 4/10
FIELD: pedagogy

## Summary (3 sentences)
The 29 lessons are clean explainers in natural Uzbek, with strong weak/strong comparisons and a sound arc from basics to API, agents, MCP, deploy, automation and evals. But the course doesn't do what it promises. No lesson after level 4 makes the learner build, run or debug anything: levels 7-8 end in "write a plan", labs pass on any text with the right keywords (I proved it on the capstone), and quizzes have a strong answer-position bias. About 6.3 hours of reading plus 116 mostly-recall checks is not enough practice to reach pro level at agents, automations, deploys and sites.

## Fixable issues (most important first)
1. [severity: high] All 10 labs, graded by `gradeLab` in src/lib/checks.ts:24-35. Grading is a keyword search, and the checklist ticks live as you type (Checks.tsx:289-296). My Playwright run passed three labs with junk:
   - `basics`: "hello about thank x x x…" (178 chars).
   - `agents`: "goal tool approval limit blah…".
   - `capstone`: "metric tool approval cost eval lorem ipsum…", which shows "To'g'ri" (work-pedagogy/shots/capstone-lab-junk.png).
   
   Most labs also grade Claude's output, not the learner's (`agents` lab step 2: "Ask it for an agent spec"). **Fix:** grade the learner's own artifact (their prompt or spec) with structural checks: a JSON-schema regex, `name:`/`description:` front-matter, a metric that is a number with a unit. Hide the checklist until the first submit.
2. [severity: high] Levels 7-8 (`api`, `agents`, `mcp`, `ship`, `automate`, `reliable`, `capstone`). The learner never writes or runs code, calls the API, runs an MCP server, deploys or runs an eval. `api`, `mcp`, `ship` and `reliable` have no lab; their practice is "write a plan". The `api` tip (block 12) says "Write the loop by hand once", but nothing scaffolds it. **Fix:** a guided build lab per lesson, with a starter snippet and a verifiable output to paste, graded by parsing, not keywords:
   - `api`: a response JSON with `stop_reason` and `usage`.
   - `agents`: a tool_use → tool_result transcript from a 40-line script.
   - `mcp`: MCP Inspector output listing their tool.
   - `ship`: a live `/health` URL the app fetches.
   - `automate`: an n8n export.
   - `reliable`: an eval table with ≥20 rows.
3. [severity: high] `capstone` (blocks 1 and 6). The task says "build a real, working system", but completion needs 4 checks, and the lab is the gameable design-doc paste. No repo, deploy, eval score or README is verified. **Fix:** a staged submission:
   - (a) design doc, rubric-graded;
   - (b) repo URL, auto-checked for README and `.env.example` with no `.env` committed;
   - (c) eval CSV with ≥20 rows and a pass rate;
   - (d) a deployed `/health` URL or a schedule log;
   - (e) a Claude-graded "explain your system" interview.
   
   Gate completion on all five.
4. [severity: high] Practice (Practice.tsx → /api/grade) is optional, is not stored, and doesn't affect completion. The only judgment of the learner's own work is therefore skippable, and it shows a full `improved` answer straight away, which invites copying. **Fix:** require a practice score ≥60 to finish Pro lessons when a key is set. Store the best score. Reveal "improved" only after a second attempt.
5. [severity: high] Answer-position bias in content/lessons/*.json:
   - 42 of 47 single-choice questions have `answer: 1` (option B).
   - 21 of 26 multi-select questions have the first N options correct (e.g. `agents` multi [0,1,2,4], distractors last).
   - Options are never shuffled; only `order` items are (Checks.tsx:25).
   
   **Fix:** shuffle choice/multi options with the existing seeded `shuffled()` and map indices back when grading. Rebalance positions, and add a checkProblems test that fails when more than 40% share one position.
6. [severity: high] Missing prerequisites. Terminal, installing Node/npm, git/GitHub (commit, branch, PR), environment variables, JSON and HTTP/webhooks are used from `code` (level 5) on but never taught. `api` block 4 jumps to `npm i @anthropic-ai/sdk`; `ship` assumes SSH, systemd and Caddy. **Fix:** add a level-5 "toolbelt" lesson ending in one curl request, and a "Before you start" line on every lesson from level 5.
7. [severity: medium] Wrong-answer feedback isn't diagnostic (Checks.tsx:150-168). It says "Hali emas", then after two tries shows the same `why` text a correct answer gets. Multi and order questions never say what is wrong, and retries are unlimited, so you can click your way through. **Fix:** per-distractor `whyWrong` text in the JSON. For multi, "N picks wrong / M missed"; for order, mark the first misplaced step. After three misses, point the learner to the lesson block the question tests (via the existing `focus` index).
8. [severity: medium] Recall over transfer. Every lesson has exactly 4 checks, many of them recall ("which are the three boosters from this lesson", `formula` check 3), trivia (`reliable` check 4, the Batch API %), or throwaway distractors ("Your password", "Claude's model weights", "Once your friends like it"). **Fix:** 6-8 checks per Pro lesson, at least half scenario-based ("find the flaw in this tool definition"), with misconception distractors, plus a cumulative review quiz at the end of each level for spaced retrieval.
9. [severity: medium] Time labels and volume. `mcp`, `ship` and `automate` are labelled 25 min but have about 700 words plus 4 checks (about 6 min of reading); if the learner really builds, 25 min is far too short. **Fix:** split each level-7/8 lesson into concept + guided build + independent exercise. State realistic times (60-120 min) and the course total on /learn.
10. [severity: medium] Objectives. Each `goal` is one sentence, often not measurable (`agents`: "design an agent you can trust"), and levels have no outcomes. **Fix:** 2-4 observable objectives per lesson, each mapped to a check or lab, and level outcomes shown on /learn.
11. [severity: medium] Level 6 lists the 5 field tracks (75 min) as ordinary lessons (desktop/learn.png), so a developer meets the education and finance tracks on the way to the API. **Fix:** mark them "pick 1-2", or choose a field at onboarding.
12. [severity: medium] Ustoz gives pacing and highlighting but little teaching. The `teach` steps mostly repeat the visible text (redundancy: subtitle and block side by side, shots/ustoz-step4.png), and Ustoz never asks, predicts or demonstrates. **Fix:** per script, 1-2 "pause and predict" steps using the check widgets (e.g. agents step 4: "what happens with no done criterion?") and one worked example walking through real code. Cut steps that only repeat the text.
13. [severity: low] `code`, `t-dev` and `ship` repeat CLAUDE.md, plan mode and tests at the same depth. **Fix:** later lessons extend earlier ones and link back.

## Blocked here (cannot be checked or fixed in this environment)
- Live Claude grading of Practice and the "Ustozdan so'rang" answers (no API key): feedback quality is unverified.
- Real learner outcomes (completion, time on task, capstone success): these need a pilot cohort.
- These do not cap the score (at most around 9 on their own). The fixable issues above are what hold it at 4.

## What is already good (short)
- The sequence is right, from prompting to the capstone.
- The weak/strong compares are excellent and local (1C, Telegram, tenders).
- Safety runs through the whole course: prompt injection, least privilege, server-side keys, human approval, idempotency, evals before launch.
- The `agents` "single request → workflow → agent" ladder is exactly the right mental model.
- The Uzbek reads naturally. Resume and the explanation after two tries are thoughtful.
- The capstone acceptance criteria are the right bar. They just aren't enforced.
