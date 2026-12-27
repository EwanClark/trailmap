# How it's built

Trailmap is made with **Expo** and **React Native**, so one app works on Android and iPhone.

There's no account. Your places and photos are saved on your phone.

## What it talks to

- **Google Maps:** the map
- **Google, through Vercel:** searches, photos, opening hours and travel times
- **Trainline:** finding train stations. It isn't an official service for other apps, so it could stop working one day
- **Open-Meteo:** the weather

## Why Vercel?

Google searches need a private key. If the key was in the app, someone could take it out and use it.

So the app asks a small server on Vercel, and the server asks Google. The key stays on the server.

The map has its own key. That one is in the app, but it only works in Trailmap.

## Where things are

- `src/app`: the three tabs
- `src/components`: the parts on the screen, like the place card
- `src/lib`: the workings, like saving and weather
- `server`: the bit that runs on Vercel
