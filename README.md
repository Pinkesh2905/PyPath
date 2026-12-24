# PyPath

An Android app that teaches Python, Django and AI, one small idea at a time. I made it for my own learning.

It has 34 short lessons on AI basics, LLMs, RAG, agents, Python and Django. After the install, the lessons need no
internet.

<p align="center">
  <img src="docs/screenshots/trail.png" width="24%" alt="The trail map: three lessons done, and Pip waits at the next one, Attention">
  <img src="docs/screenshots/look-inside.png" width="24%" alt="A 3D tower that shows attention: the query is compared with every key, and dog gets the highest score">
  <img src="docs/screenshots/exercise.png" width="24%" alt="A fill the blank exercise with the right answer and a short reason">
  <img src="docs/screenshots/ask-pip.png" width="24%" alt="Pip reads a question while its words go into a small neural network">
</p>

From left to right: the trail map, a look inside attention, an exercise, and Pip reading a question. The progress in
the pictures is sample data.

## What is inside

- **3D "Look inside" cards.** Every AI lesson has a tower you can turn with your finger. Each floor is one step inside
  the AI: words become tokens, tokens become numbers, attention links them, and the next word is picked.
- **Real Python on the phone.** Code runs offline with Pyodide, in a web worker with a 5 second limit.
- **A small game.** A trail map, stars, daily quests, checkpoints, and reviews of the questions you missed.
- **Interview practice.** Each lesson ends with an answer to say aloud. There are mock interviews too.
- **Ask Pip.** An optional AI tutor that uses your own NVIDIA key. The key is locked by the Android Keystore. It is
  never in the code, and everything else works without it.

No login, no ads, no analytics and no backend. Progress stays on the phone.

## How it is built

React, TypeScript, Vite, Tailwind CSS and Capacitor. The 3D towers are plain CSS 3D.

Lessons are JSON files in `content/`, checked by a strict schema. The tests run every Python example in Pyodide and
every Django example in real Django, and compare the output with the lesson. They also recalculate the AI maths in the
3D towers.

| Folder | What it holds |
| --- | --- |
| `content/` | Lessons and project ideas |
| `src/` | The app |
| `tests/` | Tests for lessons, game rules and the tutor |
| `android/` | The Android project and the key storage |

## Try it in the browser

You need Node 24 or newer.

```
npm ci
npm run dev
```

Then open http://localhost:5173. In the browser, Ask Pip shows only a sample answer.

To run the tests:

```
node scripts/get-django.mjs
npm run typecheck
npm test
```

## Build the Android app

The build script `pypath.ps1` is for Windows. `.\pypath.ps1 doctor` shows what is missing. The app is signed with my
own key, which is not in this repository, so you need your own key to build it. Phone setup is in
[docs/INSTALL.md](docs/INSTALL.md), and the status is in [docs/PLAN.md](docs/PLAN.md).
