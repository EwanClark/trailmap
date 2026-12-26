# Trailmap: features and design

Your own map of every MTB place you've found. Open it, see your spots, tap one, and know what it's like, what the weather has been doing there and how to get there.

For Android and iPhone.

## Design rules

1. **The map is the main thing.** It's what opens first and gets the most space. Other tabs are fine when something needs its own page.
2. **Short answer first, detail on tap.** "Mostly dry" comes before the daily rain. "1h 12m by train" comes before the list of changes.
3. **Everything about a place lives in that place.** Weather, trains, photos and rating are not scattered across the app.
4. **Anyone can use it first time.** It works like the apps people already know, with the same words, swipes and buttons.
5. **It feels smooth.** Things follow your finger and never jump or lag.
6. **Tap the thing to change it.** Tap a name and start typing, wherever you see it. No edit buttons.
7. **Empty things stay small.** With no photos there's no big empty photo box, just a way to add one.

## Tabs

- **Map**
- **Places**
- **Settings**

More can be added when a feature needs one.

## First time opening
A quick look at what the app does, then a short setup, one thing at a time. Every step can be skipped and changed later in Settings:
1. Home station
2. Home address
3. Dark or light, and a main colour
4. How to add your first place

## The screens

### 1. Map
- Full-size Google map showing your places as pins
- Search bar at the top, with the filters in it
- Add button and current location button
- Pins are coloured dots that get slightly smaller as you zoom out, with names that fade in when you're close
- Places on top of each other join into one pin with a number; tap it to zoom in and split them up
- Home always shows, then your station. A small number on the pin says how many others are under it
- When you're at home or your station, your blue dot moves to the corner of the pin so you can still see what it is
- Dot colour shows the type of place
- Your home station and home address have their own pins
- A go home button, which you can turn off
- Arrows at the edge point to places off screen, sharing one when they're in the same direction. You can turn these off too
- Google's own light or dark map, to match the app

### 2. Place card
Tap a pin and a card slides up. The map stays visible behind it. It's one card: drag it up to see everything, down to make it small again, and down once more to close it.

**Small card, the quick look:**

> **Bull Track** · Bike park · ★ 4
> Windy · 16 mph ↗, gusts 33 mph
> Mostly dry · 4 mm in 3 days
> Train 1h 12m + 14 min ride · Drive 48 min

**Pulled up, the full place:**
1. Photos
2. Weather and conditions
3. Getting there
4. Rating and notes

Tap a photo to see it full screen, and swipe for the next one. Tap the name to change it. The bin deletes the place, and both work without opening the card first.

### 3. Add a place
There are three ways in, and all end at the same short form:
- **Search:** find it on Google Maps by name, tap the result, add it
- **Hold the map:** a pin drops where you hold, and holding somewhere else moves it
- **Pan and pin:** press the pin button, move the map under a fixed centre pin, then press "Add here"

Only a name and type are needed, and you can add a new type right there. Notes, photos and a rating can wait. A new place starts as **not rated**, not 3 stars.

### 4. Filters
- Type
- Ridden or not ridden
- Minimum rating

The map and the Places tab share the same filters. They're cleared when the app is closed.

### 5. Places
- Your home and home station at the top, if you've set them. Tap one to see it on the map
- A list of everything you've saved. Tap one to open its full card, with the map centred on it behind, or delete it
- Types: add, rename, recolour, remove. "Other" is always there

### 6. Settings
- Home station and home address, both optional. Search for them, or use your location to find them
- What the map opens on: your current location, or a set place. Set places are your home station, home address, where you left it, or a custom view you set on the map
- How zoomed in it opens
- Dark or light, and a main colour
- Run the first-time setup again

## The features

### Places
- Name, location, notes and photos
- One or more types. Starting set: bike park, pump track, jumps, trails, bike shop, other
- Ridden or not ridden
- One star rating

### Weather and conditions
- When it last rained
- Rain is shown as drops: 1 is light, 2 is moderate, 3 is heavy and 5 is a downpour
- Today and the next 3 days: the ground, wind, temperature and when any rain starts and stops
- The last 7 days in the same way, on tap, above today so it runs in order
- One plain verdict: **Dry**, **Mostly dry**, **Damp**, **Wet** or **Very wet**
- Always shows the reason, such as "4 mm in 3 days", and says if it's raining now or will later today
- The wind right now: speed, gusts and an arrow pointing the way it's blowing

### Getting there

**Home station**
- Optional. Choose any station by searching for it, or pick from the closest ones to you
- Your location is only asked for when you pick something that needs it

**Home address**
- Optional, and private to you
- Drives start from here
- Adds the ride from home to your station, so train times are door to door

**Train**
- Uses the closest station to the place, according to Google
- Shows the journey from your home station: total time, each train and where you change
- Adds the bike ride from the station to the place
- No rail replacement buses. If there's one on the way, it uses the next closest station instead
- You can change the arrival station yourself
- Says where Oyster works and which ticket to buy

**Drive**
- Drive time from your home address, or your home station if you haven't added one. It doesn't count traffic
- A button opens the directions in Google Maps, starting from where you are and with live traffic

### Mates
- Share places with your mates
- Plan rides together

### Account
- Sign in and have your places on all your devices

## Not in the app
- Importing places. The map starts empty.
- A ready-made database of trails
- Maintenance or bike setup advice
- Visit log, separate ratings for flow or jumps, drainage settings, conditions-coloured pins, "rideable now" filter, backup and restore
