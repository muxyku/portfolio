## The Idea {#the-idea}

I wanted it to look like an old PS2 game. Kind of Silent Hill 2, but cosy instead of scary: a dark cabin, foggy windows, a grainy picture and chunky pixel fire.

## Drawing It Like a PS2 {#drawing-it-like-a-ps2}

There's no Three.js or game engine. It's one WebGL2 context and one animation loop that I wrote myself, and each room is a list of "put a box here, put a log there", built from boxes and cylinders in code. That's why everything is low-poly. It's meant to be.

- **448 lines.** The scene renders 448 pixels tall, the PS2's own frame height, then gets scaled up to your screen. On a portrait phone it keeps the short side at the same density, so it doesn't turn to mush.
- **Sharp upscaling.** The upscale is "sharp bilinear": blocky pixels with only one pixel of softening at their edges, so it looks chunky without looking jagged.
- **Old TV effects.** Red smears slightly to the right like composite video, a little grain stops the fog from banding, and the dither is finer than the PS2's so the pattern doesn't show.
- **Dirty colours.** Anything that isn't strongly lit and warm is pulled towards a near-monochrome brown-grey. Only the fire keeps its colour, which is what makes it feel like the light source.

## No Image Files {#no-image-files}

The site ships with zero images. Every texture (stone, wall boards, floorboards, bark, charred logs, coals, even the rainy forest outside the window) is painted by code when the page loads, at a deliberately small size.

The stone wall uses Worley noise: for each pixel, find the two nearest stone centres, which gives rounded stones with mortar between them. The top half of each stone is lit and the bottom falls into shadow, then ridged noise adds hairline cracks. The charred logs use their alpha channel to mark the glowing cracks, so the ember shader knows where to glow.

One thing I learned: fine detail looks bad at 448 lines. Thin dark lines in the wood grain turned into crawling stripes as the camera moved, so the grain and grooves are kept coarse on purpose.

## The Fire {#the-fire}

The fire is made of particles, but drawing them straight to the screen would look like a pile of orange sprites. Instead, they're added up into a separate "heat" buffer first. That buffer is then coloured in a few hard bands from dark red to yellow, like a blackbody ramp. Because the heat adds up before it's coloured, overlapping sprites merge into one body of fire instead of separate blobs.

- The flames are grouped into "tongues": a tall core in the middle and shorter ones around it that shrink towards the edges, all rising off a low bed so the base stays joined. Particles pull in towards their tongue's axis as they rise, which tapers them to a point.
- The flames only update 15 times a second. Old games used flipbook fire like that, and it just looks right. The light and sparks stay smooth.
- Every so often a log "settles", sending up a burst of sparks and a quick flare.
- The heat buffer shares the scene's depth, so the stove door and logs hide the flames properly.

## Making It Never Repeat {#making-it-never-repeat}

The whole point is that you can leave it on all night, so nothing can visibly loop. The fire's brightness comes from layered noise at speeds that don't line up with each other, so the pattern never comes round again. The same goes for the ember glow, which follows two random walks that keep changing direction instead of scrolling one way.

Shadows are calculated once when a scene loads, since nothing in the room moves. But the light position wobbles slightly with the fire, and the shadows are looked up from that moving position, so every shadow in the room seems to breathe.

## The Audio {#the-audio}

This took the longest. I didn't want AI-sounding audio, so each track is an hour of real recordings that people shared for free: Radio Aporee, Freesound uploads mirrored on archive.org, Wikimedia Commons and a Dutch sound archive called Beeld en Geluid.

A Node.js script builds each hour with FFmpeg:

1. Download everything (around 2 GB). Each file is only ever read by FFmpeg as data.
2. Throw out bumps and dropouts by looking for sudden jumps in loudness and gaps.
3. Screen out voices. Speech gets louder and quieter 3 to 7 times a second, unlike crackle or steady rain, so anything pulsing like that is flagged. Crickets and wind swell at similar rates, so those recordings are marked and screened differently. It's a screen, not a guarantee, so it's still worth listening through.
4. Level each take against the others and pull each recording's tone partway towards the group average, so a change of microphone doesn't sound like a different room.
5. Shuffle the takes and arrange them in a circle with equal-power crossfades, so the last one fades straight into the first. If there isn't a full hour of usable audio, it stops instead of repeating anything.

In the browser, the hour is streamed through an audio element instead of being decoded into memory. A second element only exists for the moment the hour wraps around, to hide the gap while the first one restarts.

Every recording and its creator are listed in a JSON file, and the site has a credits page, because many of them are CC BY and need attribution.

## Leaving It on All Night {#leaving-it-on-all-night}

- It's capped at 30 fps, which suits the era and halves the GPU work on 60 Hz+ screens.
- It stops drawing completely when the tab is hidden, and picks up where it left off.
- If a device can't keep up, it steps the resolution down. It never steps back up, so it doesn't keep flipping between the two.
- There's a "keep screen awake" toggle using the Wake Lock API. It only says "on" while it actually holds a lock, so it can't mislead you if the browser drops it on low battery.

## Known Issues

- If you listen closely, you can hear some of the joins between recordings.
- "Keep screen awake" depends on your browser. Some don't support it, and the settings menu says so.
- Without WebGL2, you get a soft orange glow instead of the room. The sound still works.
- The MP3s are large (the fire track is 144 MB), so it needs hosting that supports range requests. It isn't online yet.
