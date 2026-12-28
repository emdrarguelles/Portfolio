# EdspertCoding (2026, in progress)

A coding practice app that runs on my own PC. It teaches mostly with real code from my own projects: read a piece of it, write it yourself, then explain it in your own words.

The full code is private because many lessons quote my [Laundry POS](../Laundry%20POS/README.md), which is built for a real business. The people and progress in the screenshots are made up.

![A Python lesson with its checks passed](screenshots/lesson-python.png)

## Why I made it

I learn best by repetition, and I wanted to understand the code in my own projects well enough to write and explain it without help. General exercises teach the syntax, but not why my own project is written the way it is. So I made an app that teaches from that code.

## What it does

* **79 lessons, from zero:** HTML and CSS, JavaScript and TypeScript, React, Next.js, backend, SQL, Python, Git, publishing, working with AI, and interviews
* **Code that runs in the lesson:** each step runs what you wrote and checks the result
* **A real terminal:** Git lessons use Git Bash in a practice folder
* **Skill levels:** Aware, Practiced, and Proficient, based only on finished lessons
* **Your record:** every finished try, with its date and whether help was used
* **Profiles:** several people can learn on one PC, each with their own progress

| Home | Skills |
|---|---|
| ![Home](screenshots/home.png) | ![Skills](screenshots/skills.png) |
| **A Git lesson** | **Your record** |
| ![A Git lesson in the terminal](screenshots/lesson-terminal.png) | ![Your record](screenshots/record.png) |
| **Profiles** | **Dark mode** |
| ![Who is learning?](screenshots/profiles.png) | ![Home in dark mode](screenshots/home-dark.png) |

The layout also adjusts to tablet and phone sizes:

<img src="screenshots/phone-home.png" alt="Home at phone size" width="260"> <img src="screenshots/phone-skills.png" alt="Skills at phone size" width="260">

## My part

The idea, the way it teaches, and the product decisions are mine. I review the screens and send back what isn't right. The code, the lessons, and the automated tests are written with AI assistance.

I built it to close that gap: the next step is to take the lessons from the start and rebuild parts of the app myself.

## Decisions I made

1. **Lessons come from real code.** They show where a piece of code is used and what problem it solves, not only its syntax.
2. **Finishing once isn't enough.** Proficient means doing the whole lesson again on a later day, without hints or answers.
3. **A percentage, not points.** Points show activity. I wanted to see how far I am in each skill.
4. **Practicing again is an option, not a reminder.** The app never sends reminders or counts streaks.
5. **One short page at a time.** The first version had everything on one page, and it was too much. Home now shows the next lesson and two small cards.
6. **Current code only.** Lessons teach what is recommended today. Older ways that are still common at work are listed separately, so I can recognize them.
7. **Profiles without passwords.** It runs on one PC, among people who know each other. Each person only needs their own progress.

## Code samples

Three short pieces, each behind one of the rules above. Some are shortened to fit.

### Proficient is earned on a later day, without help

```ts
if (!next.practicedOn) return { ...next, practicedOn: today };
if (!next.proficientOn && !attempt.usedHelp && startedOn > next.practicedOn) {
  return { ...next, proficientOn: today };
}
```

The first finished try earns Practiced. A later one earns Proficient only if it started on another day and no hint or answer was opened.

### A finished try can't disappear from the record

```ts
/** True if saving `next` over `current` would drop a finished try from the record */
export function losesTries(current: Progress, next: Progress): boolean {
  return Object.entries(current.lessons).some(
    ([id, lesson]) => (next.lessons[id]?.history?.length ?? 0) < (lesson.history?.length ?? 0),
  );
}
```

Before each save, this compares the saved progress with the new version. A save that would remove a finished try is refused.

### Only this app can open the terminal

```ts
export function mayConnect(origin, host, port, given, secret): boolean {
  if (origin !== APP || host !== `127.0.0.1:${port}` || given === null) return false;
  const [a, b] = [Buffer.from(given), Buffer.from(secret)];
  return a.length === b.length && timingSafeEqual(a, b);
}
```

A real terminal can run any command, so other websites must not reach it. A connection needs the app's own address, this PC, and a secret that is made new each time the app starts.

## Built with

Next.js · React · TypeScript · CSS Modules · Monaco Editor · xterm.js · Pyodide · SQLite

Over 200 automated tests check the lessons, the levels, and the terminal rules. Progress is saved in files on the PC, so there are no accounts and no hosting.
