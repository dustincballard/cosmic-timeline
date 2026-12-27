# The universe so far

An interactive, scrollable history of the universe, told strictly in order: from before the Big Bang, through 17 scenes, to today.

**[Open the live site](https://dustincballard.github.io/cosmic-timeline/)**

![The opening map of cosmic time](docs/map.jpg)

Press Play for an eight-minute tour with music, scroll at your own pace, or open the map and jump to any era.

| | |
|---|---|
| ![Inflation](docs/inflation.jpg) | ![Ripples that became galaxies](docs/ripples.jpg) |
| ![Matter and antimatter meeting](docs/matter.jpg) | ![Space turning clear](docs/clearing.jpg) |
| ![Earth](docs/earth.jpg) | ![The Milky Way today](docs/today.jpg) |

## What you can do

- Raise the contrast on the oldest light in the universe until its pattern appears.
- Reveal hidden hydrogen in the dark ages, then light some of the first stars.
- Start a sound wave in the early universe.
- Remove dark energy and watch the expansion curve change.

"Go deeper" panels give the evidence, how sure scientists are, the sources, and what is artistic license.

## Run it

```
npm install
npm run dev            # local site
npm test               # physics checks against published values
npm run build          # production site in dist/
npm run build:single   # one self-contained HTML file in dist-single/
```

## How it works

- **anime.js 5** turns scroll position into a small state object. `src/main.ts` holds the whole story in two tables: `CLOCK` and `TRACKS`.
- **three.js** draws whatever that state says (`src/stage.ts`, `src/shaders.ts`). Nothing is simulated step by step, so scrolling back, jumping and deep links all work.
- **`src/post.ts`** renders in high dynamic range, adds glow, and maps the result to the screen.
- **`src/cosmology.ts`** computes age, temperature, energy shares, growth and glow color from Planck 2018 values, and the first minutes from standard particle physics.
- **`src/structure.ts`** builds matter fields from the real power spectrum and moves them with the Zel'dovich approximation.
- **`src/music.ts`** plays an original score in four layers that follow the story. `tools/make_music.py` composes and renders it from real orchestra recordings.
- **`tools/make_cmb_patch.py`** generates the microwave background pattern with CAMB.

Artistic choices, such as the bell's shape and the doubled growth of structure, are listed under "What is illustrative here" in each "Go deeper" panel. Sources are in `src/deep.ts`.

## Credits

Inspired by the NASA/WMAP Science Team's timeline of the universe. Typeface: Archivo, SIL Open Font License. Instrument recordings: [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), public domain (CC0).

## License

MIT. See [LICENSE](LICENSE).
