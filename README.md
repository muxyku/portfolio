# portfolio

my personal site. plain html and css, a few lines of js for the dark mode button, no build step.

## whats where

- `index.html` is the home page with the list of projects
- `projects/<name>/index.html` is one page per project
- `styles.css` is shared by every page
- `theme.js` is the dark mode toggle. it starts on whatever your system uses and remembers if you flip it
- `img/` has the screenshots and the animated thumbnails (animated webp, like a gif but way smaller)

## running it

open `index.html` in a browser. thats it.

## adding a project

1. copy one of the `<li class="entry">` blocks in `index.html` and change the text and link
2. copy a folder in `projects/` and rewrite the page
3. put a thumbnail in `img/`: an animated webp at 640x400, plus a still one for people who turn off animations

## putting it online

works on github pages as is: settings > pages > deploy from the `main` branch. it ends up at `https://muxyku.github.io/portfolio/`, which is the url the link previews (`og:image`) already point at.

## updating the watched strip

```bash
node scripts/update-watched.mjs <letterboxd-username> 12
```

pulls the latest diary entries from letterboxd's public rss, saves small posters to `img/watched/`, and writes the strip into `index.html`. the username is only passed in, never saved.

## animations

`motion.js` uses [motion](https://motion.dev) from a cdn for the scroll-in fades and the timeline bars. if it doesnt load, or reduced motion is on, the page just shows as normal.
