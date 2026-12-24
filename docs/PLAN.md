# Plan and status

## Phase 1: base (built, waiting for your test on the phone)

- [x] Setup: React, TypeScript, Vite, Tailwind, Capacitor 9
- [x] Strict lesson schema, and tests that run every Python example
- [x] Offline Python runner with a 5 second limit
- [x] Lesson player with swipeable cards and all 5 exercise types
- [x] 3 lessons: name tags, clay and stone, `==` or `is`
- [x] Signing key, APK build, and one install script
- [ ] Installed and tested on your phone

## Added early, because you asked: more lessons and a game (built, waiting for your test)

- [x] Django, module "Request flow": 4 lessons, checked with real Django 6.1
- [x] AI basics, module "How machines learn": 5 lessons
- [x] Trail map home with one big button, steps, ranks, stars, streak, 10 minute goal, badges
- [x] A checkpoint for each module: 5 questions, 3 lanterns
- [x] APK 0.2.0 built
- [ ] Tested on your phone

## Version 0.3.0: the road to AI engineer (built, waiting for your test)

- [x] 22 new AI lessons: LLMs (11), RAG (6), agents (5). Now 34 lessons in total
- [x] Every lesson has "At work", 3 interview points and 2 follow-up questions
- [x] Reviews: missed questions come back after 1, 3, 7 and 14 days
- [x] Mock interviews with 3 rounds, daily quests, skills map, new badges
- [x] 4 projects to build on the laptop, with steps to tick
- [x] Save and load progress as a file
- [x] New look: three tabs, Pip the guide, the "Ink and violet" colours
- [ ] Tested on your phone (also: "Save file" and "Load file", they use Android's own windows)

## Version 0.4: Ask Pip, the AI tutor (done)

- [x] A chat in every lesson. Pip knows the lesson and the card you are on
- [x] Quick questions, hints that do not give the answer away, help with interview answers
- [x] Your NVIDIA key, typed only on the phone and locked by Android. Two models: Fast and Smarter
- [x] 0.4.1: when NVIDIA has not opened a model for your key, another one answers (Ultra gave this error)
- [x] Tested on your phone with your real key: Nemotron 3.5 Super answered (24 December 2026)

## Version 0.5: 3D lessons and a livelier look (built, waiting for your test)

- [x] "Look inside" in all 27 AI lessons: a 3D tower you can turn with your finger. Each floor is one step inside the AI
- [x] The real numbers in the towers are recalculated by a test
- [x] Ask Pip looks like a class: your words go into a small network, and Pip writes the answer word by word
- [x] Moving lights on the trail, cards that turn in 3D, sparks, and a hint button after a wrong answer
- [ ] Tested on your phone

## Phase 2: what is left

- [ ] Search and bookmarks

## Phase 3: labs

Python stepper, Django ORM-to-SQL, a bigger agent lab. Small versions of tokens, temperature, chunks and search are
already inside the lessons.

## Phase 4: extras

One reminder notification, final polish.

## Good to know

- Python in the app is 3.14 (Pyodide 314.0.8). The tests use the same one.
- A new lesson is one new JSON file in `content/python/` (or another path folder). No app code changes are needed
  unless it needs a new kind of visual.
