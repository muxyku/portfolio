## What It Does

- **Learn.** Seven beginner steps. Each one shows a picture of what to look for, the same state on the 3D cube, and the moves to run.
- **Algorithms.** 2-look OLL and PLL, all 41 F2L cases, all 57 OLL cases, all 21 PLL cases, 40 COLL cases and 472 ZBLL cases. Pick a case to see it on the cube, replay the moves, copy them and mark your progress. Each algorithm page lists solvers who use that stage, with their current WCA world rank.
- **Timer.** WCA-style inspection, ao5, ao12 and ao100, +2 and DNF, practice scrambles for OLL and PLL, and JSON and CSV export and import.

## How I Built It {#how-i-built-it}

1. **Plain code, no framework.** Vite, strict TypeScript and plain DOM code, built to static files. [cubing.js](https://js.cubing.net/cubing/) provides the 3D cube, the random-state scrambles and the cube maths, and idb-keyval keeps timer data in IndexedDB.
2. **Follow how cubers learn.** The layer-by-layer method comes first, then CFOP in stages. The algorithms come from widely published community lists, and the sources are credited in the README.
3. **Check the algorithms with code.** `npm test` runs every algorithm on a virtual cube. OLL and PLL tests confirm that each algorithm keeps the first two layers intact and that no two cases are the same. COLL and ZBLL are checked to keep the first two layers and the edge orientation.
4. **Draw pictures from the cube state.** The case thumbnails and Learn diagrams are SVG drawn from a virtual cube, so they load instantly and always match the 3D cube. Only the large cube uses WebGL, and there is one per page.
5. **Keep it light.** The 3D library loads on demand, scrambles are generated in a Web Worker, and thumbnails are drawn only when they scroll into view.

## F2L Coverage

F2L has 41 cases, one for each distinct arrangement of a corner and its edge, up to turns of the top layer. A test confirms that all 41 are covered and that each algorithm solves exactly one slot. Some F2L algorithms were found by a search over R, U and F turns, then verified the same way.

## Design

A light theme by default, with a dark theme you can switch to. It uses system fonts, one accent colour, and the cube's own colours as the only decoration. Colour letters can be turned on in the footer.

## Known Issues

- Solver ranks come from the official WCA API and are cached for 24 hours. If the request fails, the site shows a dated snapshot instead.
- The WCA doesn't record which method a competitor uses, so each solver entry links to a public source for the method claim.
