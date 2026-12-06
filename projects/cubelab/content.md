## The Idea {#the-idea}

I built CubeLab as one place to learn the 3x3 cube, practise algorithms and time your solves. It has three pages: Learn, Algorithms and Timer. There are no accounts, and your times are saved in your browser.

## What It Does {#what-it-does}

- **Learn** Cube basics, move notation and seven beginner steps. Each step is split into short parts with one idea each. A part shows the same state on the 3D cube, highlights the pieces to look at, and lists the moves to run.
- **Algorithms** 2-look OLL and PLL, all 41 F2L cases, all 57 OLL cases, all 21 PLL cases, 40 COLL cases and 472 ZBLL cases. Pick a case to see it on the cube, replay the moves, copy them and mark your progress. Each algorithm page lists solvers who use that stage, with their current WCA world rank.
- **Timer** WCA-style inspection, ao5, ao12 and ao100, +2 and DNF, practice scrambles for OLL and PLL, JSON and CSV export and import, full screen, and undo after you delete a solve.

## How It's Built {#how-its-built}

CubeLab uses Vite, strict TypeScript and plain DOM code, and it builds to static files. [cubing.js](https://js.cubing.net/cubing/) provides the 3D cube, the random-state scrambles and the cube maths. idb-keyval stores the timer data in IndexedDB.

The structure follows how speedcubers learn: the layer-by-layer method first, then CFOP in stages. The algorithms come from widely published community lists, and the README credits every source.

## Checking the Algorithms {#checking-the-algorithms}

`npm test` runs every algorithm on a virtual cube.

- **OLL and PLL** Each algorithm has to keep the first two layers intact, and no two cases can be the same.
- **F2L** There are 41 cases, one for each distinct arrangement of a corner and its edge, up to turns of the top layer. A test confirms that all 41 are covered and that each algorithm solves exactly one slot. Some of the algorithms came from a search over R, U and F turns, and they went through the same checks.
- **COLL and ZBLL** Each algorithm has to keep the first two layers and the edge orientation, and no two cases can be the same.
- **Beginner algorithms** Each one has to leave the solved layers untouched.

## Pictures from the Cube State {#pictures}

The case thumbnails and the Learn diagrams are SVG drawn from a virtual cube, so they load instantly and always match the 3D cube. Only the large cube uses WebGL, and there is one per page.

## Speed {#speed}

The 3D library loads on demand, scrambles are generated in a Web Worker, and thumbnails are drawn only when they scroll into view.

## Known Issues

- Solver ranks come from the official WCA API and are cached for 24 hours. If a request fails, the site shows a dated snapshot.
- The WCA doesn't record which method a competitor uses, so each solver entry links to a public source for the method claim.
