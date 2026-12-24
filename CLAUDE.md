# Trailmap

A phone app for keeping your own map of MTB places. Android first, iPhone too.

- `FEATURES.md`: what the app does, and what it doesn't
- `STACK.md`: what it's built with and how it fits together

These describe the finished app. They are not a to-do list, so don't build something just because it's in there.

## How to work

- **Small steps.** Build only what was asked for, then stop so it can be tried on a phone.
- **No extras.** Don't add features, screens, settings or packages that weren't asked for. Suggest them in a sentence instead.
- **Use the real tools.** Create and install things with the official commands (`npx expo install`, `npm`). Don't hand-write config or files that a command would generate, and don't edit `package.json` versions by hand.
- **Write code like a person would.** Simple and easy to read. No layers, helpers or folders until something needs them. Comment only when the reason isn't obvious.
- **Keep the design clean.** The map is the main thing. Show the short answer first and the detail on tap.
- **Explain things plainly.** Short answers, no jargon.
- **Never put keys or passwords in the code.** They go in `.env.local`, which git ignores.

## Git

- Commit after each small step, once it works. One step per commit.
- Short, plain messages in the style `feat: add pins to the map`. Use `feat`, `fix`, `docs` or `chore`.
- Work on `main` for now.
- Don't push unless asked.

## Commands

- `npm start`: run the app, then scan the QR code with Expo Go
- `npx expo install <package>`: add a package
- `npx tsc --noEmit`: check for type errors
- `npx expo-doctor`: check the project setup

Expo changes a lot between versions. This project is on SDK 58, so check https://docs.expo.dev/versions/v58.0.0/ before using an Expo API.
