
# This is a small AI slop test project

**Disclaimer:** Just a simple card game test, not worth playing, and any resemblance to any existing game must be purely coincidence.

![Screenshot](Screenshot.png)

### Post mortem

- Worked with AI focused editor and local (slow) AI model. Tool names irrelevant.
- Wanted to start small, more like learning piece by piece instead of getting things right.
- Didn't tell AI anything I was planning, just prompted to add UI zone by zone, functionality piece by piece.
- Prompted in a vague manner to see what AI comes up with, and it sure added random stuff to fill details.
- Wanted especially try drag & drop. Only one button in the game, rest is drag & drop play and timers.
- Rendered with React, but instead of proper component architecture, it is just one component in one file.
- AI also choose to code with Javascript - mistake - should have forced typescript and other rules.
- Tried to not look at code first, but later instructed to add named variables, so I could later explain logic.
- The aim was to try not to touch the code - which I failed. Had to debug code few times, but it is 95% AI.
- Card "graphics" as SVG images made by code prompting, instead of asking AI to create any real images.
- Removed version history, as a lot of experimentation and changes of directions irrelevant for end result.
- Computer player exists with simple logic to be played with. Plan was never to make it clever.
- Lets you cheat via the accessible debug buttons, so never fully finished as a real end product.

...but in the end, game works, and was a successful learning experience in small scale!


## How to Run (Development)

Install node (v26.7.0 used) and packages...

Start the development server:

```bash
cd house-bidding-ai-vibe-test-game
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173) in your browser.
