# Mahorat expert review, round 1: where it stopped (2026-12-23 19:02 UTC)

The owner asked expert agents to score Mahorat and change it until 10/10, then said "stop for now until I say resume" and "save it". Nothing below is tested, reviewed or merged. main is unchanged (ab41899).

## Round 1 scores (reports in reports/)
pedagogy 4, product 4, windows-app 5, design-ux 6, code-security 6, claude-accuracy 7, uzbek-language 7.

## Unfinished fix branches (each off main ab41899, one commit, NOT tested)
- wip/review-r1-content-a: lessons levels 1-4. Done in part: artifacts, basics, examples, files, formula, iterate, memory, projects, verify. Not started: research, extend, own-skill, connect. Generator scripts: content-a-tools/.
- wip/review-r1-content-b: lessons levels 5-8. Done in part: code, control, cowork, integrate, t-biz, t-mkt, new lesson toolkit (level 5, order 13). Not started: t-dev, t-edu, t-fin, api, agents, mcp, ship, automate, reliable, capstone, content/sources.json. The +1 order shift is half done (t-mkt and t-edu both 19; agents..capstone not shifted). Generator scripts: content-b-tools/.
- wip/review-r1-grading: server-side grading (answers no longer sent to the browser), schema fields (optionWhy, lab patterns/minWords/who), license key built in, revocation list, error pages, Claude error messages, CSP/proxy, DB migration 0001. State of tests/tsc unknown.
- wip/review-r1-desktop: main.cjs lifecycle/port/safeStorage, NSIS installer.nsh, loading page, after-pack trimming. Workflow and README not confirmed done.
- wip/review-r1-ui: 3D Ustoz removed and replaced (src/components/Ustoz.tsx), welcome, certificate and legal pages, pro offer, account key onboarding, plans.json/seller.json config. State of tests/tsc unknown.
The branches overlap in content/ui-site/*.json and src/app/learn/[id]/page.tsx; expect merge conflicts.

## Next steps on "resume"
1. Finish each fixer's list (FIXER.md is the shared brief; the reports say what to fix). Then merge the five branches into one branch, fix conflicts, run `npx tsc --noEmit`, `npx vitest run`, `npm run build:standalone`.
2. Run the Uzbek apostrophe normalisation (‘ → ʻ U+02BB in oʻ/gʻ, ’ → ʼ U+02BC) over uz text.
3. Fresh reviewers (not told earlier scores or the 10 target) score round 2 against the running app with screenshots (tools/serve.sh, tools/review-shoot.mjs; a local test license key pair must be made again, it is not saved here). Repeat until 10 or until only items blocked here remain.
4. One PR to main with scores before/after; merge and release stay the owner's steps.

## Owner decisions still open
Price and one-time vs yearly, purchase link or payment provider, seller and legal details (offer, privacy, refunds), support contact, online activation server (seat limits), code signing certificate, paid Uzbek voice (he said "not now" on Dec 18).
