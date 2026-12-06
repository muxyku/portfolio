# Status

## Goal
Keep the portfolio site at https://muxyku.github.io/portfolio/ current. Projects are built from `projects/<slug>/project.json` and `content.md` with `node scripts/build-projects.mjs`.

## Decisions and reasons
- Recently Watched is built at deploy time by the workflow `.github/workflows/update-watched.yml`. The bot makes no commits, so git history stays small.
- `img/watched/` and `data/watched.json` stay in git as a fallback strip if Letterboxd fails.
- The site starts in light mode. The toggle switches to dark and the choice is saved.
- The CubeLab card preview is an animated WebP. It starts with 3 seconds on the home page hero, then shows the Algorithms page.
- Bold list headings have no full stop.
- Text avoids contrast phrasing and dashes (user preference).

## Open issues
- The user still has to set the global git email to the noreply address.
- The user still has to tick the two GitHub email privacy options.
- The CubeLab site has its own footer. It has no icon links yet.

## Verified facts
- Pages source is "GitHub Actions": `gh api repos/muxyku/portfolio/pages --jq .build_type` printed `workflow` on 2026-12-04.
- A manual run of the workflow saved 12 entries and deployed: `gh run view 47373454768 --log`.
- The CubeLab preview was recorded on 2026-12-06 from CubeLab commit 1f2a051 (built with `npx vite build` and driven with Chrome DevTools).
- The CubeLab README lists seven beginner steps, split into short parts: `README.md` line 9 in the cubelab repo.

## Unverified claims
- The live site shows the new CubeLab preview. I have not opened it after the push.
- Setting a global git email stops other repos using the Gmail address. The user has not run it yet.
