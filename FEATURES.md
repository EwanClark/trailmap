# Trailmap: features and design

Your own map of every MTB place you've found. Open it, see your spots, tap one, and know what it's like, what the weather has been doing there and how to get there.

For Android and iPhone.

## Design rules

1. **The map is the main thing.** It's what opens first and gets the most space. Other tabs are fine when something needs its own page.
2. **Short answer first, detail on tap.** "Mostly dry" comes before the daily rain. "1h 12m by train" comes before the list of changes.
3. **Everything about a place lives in that place.** Weather, trains, photos and rating are not scattered across the app.
4. **Empty things stay small.** With no photos there's no big empty photo box, just a way to add one.

## Tabs

- **Map**
- **Places**
- **Settings**

More can be added when a feature needs one.

## The screens

### 1. Map
- Full-size Google map showing your places as pins
- Search bar at the top
- Add button, filter button and "where am I" button
- Pins are coloured dots that grow as you zoom in, with names when you're close
- Dot colour shows the type of place; a small tick means you've ridden it
- Your home station and home address have their own pins
- A go home button, which you can turn off
- Arrows at the edge point to places off screen, sharing one when they're in the same direction. You can turn these off too
- Google's own light or dark map, to match the app

### 2. Place card
Tap a pin and a card slides up. The map stays visible behind it.

**Small card, the quick look:**

> **Bull Track** · Bike park · ★ 4
> Mostly dry · 4 mm rain in 3 days
> Train 1h 12m + 14 min ride · Drive 48 min

**Pulled up, the full place:**
1. Photos
2. Weather and conditions
3. Getting there
4. Rating and notes
5. Edit and delete

### 3. Add a place
There are two ways in, and both end at the same short form:
- **Search:** find it on Google Maps by name, tap the result, add it
- **Pan and pin:** move the map under a fixed centre pin, then press "Add here"

Only a name and type are needed. Notes, photos and a rating can wait. A new place starts as **not rated**, not 3 stars.

### 4. Filters
- Type
- Ridden or not ridden
- Minimum rating

### 5. Places
- A list of everything you've saved. Tap one to see it on the map, or delete it
- Types: add, rename, recolour, remove. "Other" is always there

### 6. Settings
- Home station and home address, both optional
- What the map opens on: home station, home address, where you left it, or a custom view you set on the map
- How zoomed in it opens on your station or address
- Dark or light, and a main colour

## The features

### Places
- Name, location, notes and photos
- One or more types. Starting set: bike park, pump track, jumps, trails, bike shop, other
- Ridden or not ridden
- One star rating

### Weather and conditions
- Rain, temperature and wind for the last 7 days, plus the next few days
- One plain verdict: **Dry**, **Mostly dry**, **Damp** or **Wet**
- Always shows the reason, such as "4 mm in 3 days, windy yesterday"

### Getting there

**Home station**
- Optional. Choose any station by searching for it; nothing is built in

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
- Drive time from your home address, or your home station if you haven't added one
- A button opens the directions in Google Maps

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
