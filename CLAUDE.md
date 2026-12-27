# Trailmap

A phone app for keeping your own map of MTB places. Android first, iPhone too.

- `FEATURES.md`: what the app does, and what it doesn't
- `STACK.md`: what it's built with and how it fits together
- `USAGE.md`: what Google and the others give for free, and how much the app uses

`FEATURES.md` isn't a to-do list, so don't build something just because it's in there, especially anything under "Maybe in the future".

## How to work

- **Small steps.** Build only what was asked for, then stop so it can be tried on a phone.
- **No extras.** Don't add features, screens, settings or packages that weren't asked for. Suggest them in a sentence instead.
- **Use the real tools.** Create and install things with the official commands (`npx expo install`, `npm`). Don't hand-write config or files that a command would generate, and don't edit `package.json` versions by hand.
- **Write code like a person would.** Simple and easy to read. No layers, helpers or folders until something needs them. Comment only when the reason isn't obvious.
- **Use what's already made.** If Google, Expo or a library has a proper version of something, use that. Don't hand-make a copy, like picking map colours one by one.
- **Keep the design clean.** The map is the main thing. Show the short answer first and the detail on tap.
- **Typing should just work.** When a button adds or changes something you type, put the cursor in the box straight away. If it's left empty, keep the old value, or don't add anything if it's new. Closing the keyboard or changing tab counts as finishing.
- **I like the shadcn look.** shadcn/ui itself is web only; React Native Reusables is the phone version. Only bring it in when a component is really needed, and ask first.
- **Explain things plainly.** Short answers, no jargon.
- **Never put keys or passwords in the code.** They go in `.env.local`, which git ignores.

## How it should feel

Working isn't enough. It should feel as good to use as the best apps people already have.

- **Anyone can use it first time.** Someone who has never seen it should know what to do without being told.
- **Work like other apps do.** Before building something, think how Google Maps or a similar app does it, and do that. Cards drag up and down, swiping down closes them, and back goes back.
- **Things grow and move, they don't get swapped.** Opening a card makes that card bigger. It never brings up a different one.
- **Smooth, always.** Movement follows your finger, starts straight away and never jumps. Aim for 120 fps.
- **Fewer taps.** Don't make someone press a button when a swipe or a good default would do.
- **Tap the thing to change it.** Tap a name to rename it. No separate edit button, and no having to open something else first.
- **Use the words other apps use.** Short and professional: "Current location", not "Where I am".
- **Don't go over the top.** Clean and quick beats fancy.

## Git

- **Never commit or push unless told to.** A yes covers that one change only.
- After a small change has been tried and I'm happy with it, ask if I want it committed and pushed.
- One step per commit.
- Short, plain messages in the style `feat: add pins to the map`. Use `feat`, `fix`, `docs` or `chore`.
- Work on `main` for now.

## Commands

- `npm start`: run the app, then scan the QR code with Expo Go
- `npx expo install <package>`: add a package
- `npx tsc --noEmit`: check for type errors
- `npx expo-doctor`: check the project setup

Expo changes a lot between versions. This project is on SDK 58, so check https://docs.expo.dev/versions/v58.0.0/ before using an Expo API.
