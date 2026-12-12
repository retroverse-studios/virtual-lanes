# How VirtualLanes is made

VirtualLanes is made with the help of generative AI models. This page says what they do, what Michael Borck does, and how the work is checked.

## Who does what

Michael is a bowler with an idea for an app, not an expert programmer, and he doesn't claim to be one. His work happens at a higher level. He:

- comes up with the ideas: what the app is for, which modes it has, and what a bowler needs on league night
- brainstorms and talks each feature through with the AI, sometimes over several rounds, before any code is written
- directs the work: what to build next, what to change, and what to leave out
- tries the app on his phone and at the lanes, and reports what feels wrong
- reviews, edits and approves what goes in, and makes the call where the AI recommends something

Generative AI models write most of the code, the tests, and most of the text (the README, the plans in `docs/`, the landing page, the in-app help and this page), working under his direction.

It is still a lot of work. It is just done by describing, questioning and deciding rather than by typing code.

## How the work is checked

AI output is not trusted because it looks right. On every push, GitHub Actions runs:

- **Type checks** (`pnpm check`) across the whole app.
- **Tests** (`pnpm test`) for scoring, the rival simulation, Trace's ball tracking, the roll simulator, the journal, history and saved data. Scoring is checked against the original Python `virtual_lanes` library, kept in `reference/`.
- **A production build** (`pnpm build`).

When a bug is found, a test that fails on the old code comes with the fix. `AUDIT.md` records the reviews done so far.

The roll simulator and the rival simulation are estimates built on simple physics and rules of thumb. The app says so wherever they appear.

## What is marked

Commits made with an AI's help end with a `Co-Authored-By` trailer that names the model. Most of the project's commits carry one. Older commits do not, so the trailers are not a complete record.

## Your data

The app does not use any AI service, and nothing you enter leaves your device.
