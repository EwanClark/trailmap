# Trailmap: features and design

Your own map of every MTB place you've found. Open it, see your spots, tap one, and know what it's like, what the weather has been doing there and how to get there.

For Android and iPhone.

## Design rules

1. **The map is the main thing.** It's what opens first and gets the most space. Other tabs are fine when something needs its own page.
2. **Short answer first, detail on tap.** "Mostly dry" comes before the daily rain. The closest station comes before the next one along.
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
3. Dark, light or the same as your phone, and a main colour. It starts with your phone's theme and blue
4. How to add your first place

## The screens

### 1. Map
- Full-size Google map showing your places as pins
- Search bar at the top, with the filters in it. It finds your own places first, by name, town or tag, then Google's. Your last 10 searches show when you tap it, newest first, or your own places if there aren't any yet
- Add button and current location button, which you can turn off
- Pins are coloured dots that get slightly smaller as you zoom out, with names that fade in when you're close
- Places on top of each other join into one pin with a small number on it; tap it to zoom in and split them up
- Home always shows, then your station. A small number on the pin says how many others are under it
- When you're at home or your station, your blue dot moves to the corner of the pin so you can still see what it is
- Dot colour shows the first tag you picked for the place
- Your home station and home address have their own pins
- Tapping a place zooms in on it, however far out you are
- If you'd get the train there, its station shows with a dotted line between them, and the map centres on the middle of that line so both fit
- A go home button, which you can turn off
- A show all button that fits every place on the screen, or just the filtered ones. You can turn it off
- Arrows at the edge point to places off screen, sharing one when they're in the same direction. You can turn these off too
- Google's own light or dark map, to match the app

### 2. Place card
Tap a pin and a card slides up. The map stays visible behind it. It's one card: drag it up to see everything, down to make it small again, and down once more to close it. The top part always pulls it down, and so does the page once it's scrolled to the top.

**Small card, the quick look:**

> **Bull Track**
> Crowborough 🅿 · Open until 5pm
> Bike park · ★ 4
> Windy · Mostly dry
> 12 min ride from the station · 48 min drive

The numbers behind these, like the wind speed, the rain total and the station's name, are further down the full card. All of this stays at the top while you scroll.

**Pulled up, the full place:**
1. Photos
2. Short description and opening hours
3. Weather and conditions
4. Getting there
5. Rating and notes

Add photos from your gallery, or pick a video and slide to the frame you want, with arrows to go back or forward 1 or 10 frames. Only that picture is kept, not the video.

Tap a photo to see it full screen, and swipe for the next one. Hold a photo and drag it to change the order. The main photo is a faded backdrop behind the top of the card: it's the first one until you tap the icon on another. Tap the pen on it to see the whole photo, and drag the box over the part you want to show. Tap the name to change it. The three dots have its website, Google Maps, Trainline and delete. These all work without opening the card first.

### 3. Add a place
There are three ways in:
- **Search:** find it on Google Maps by name and tap the result. Its card opens with the photos, weather and how to get there, so you can look without adding it. Coordinates work too
- **Hold the map:** a pin drops where you hold, and holding somewhere else moves it
- **Pan and pin:** press the pin button, move the map under a fixed centre pin, then press "Add here"

Tap Add place when you want to keep it. Only a name and a tag are needed, and you can add a new tag right there. Notes, photos and a rating can wait. A new place starts as **not rated**, not 3 stars.

### 4. Filters
- Tags
- Ridden or not ridden
- Minimum rating

Swipe the filters up to close them. The map and the Places tab share the same filters. They're cleared when the app is closed.

### 5. Places
- Your home and home station at the top, if you've set them. Tap one to see it on the map
- A list of everything you've saved, with its star rating and a tick if you've ridden it. Tap one to open its full card, with the map centred on it behind, or delete it
- Search them by name, town or tag. The filters are in the search bar and work together with it, and it can carry on to the map if it's not there
- Put them in your own order by dragging the handles, or sort by nearest home, rating or name. The sorting is with the filters, and it's remembered
- My places and Tags at the top each show how many you have
- Add place at the top takes you to the search bar on the map
- Tags have the same search. Add with the button at the top, rename, remove, or tap its colour to change it. Pick a colour, mix your own or type its hex code. A new tag goes to the top, with a colour you haven't used yet. "Other" is always there

### 6. Settings
- Home station and home address, both optional. Search for them, or use your location to find them
- Your age, which is optional. Trainline uses it to show the right price, as under 16s pay less, and the setting says so
- If your leaving time is the same for all places, or each place has its own
- What the map opens on: your current location, or a set place. Set places are your home station, home address, where you left it, or a custom view you set on the map
- How zoomed in it opens
- Dark, light or the same as your phone, and a main colour
- The opening animation, which draws the logo. It plays the first time, then it's a still logo unless you turn it on
- Export everything to one file in Downloads: places, photos, tags and settings. Importing one replaces everything, and asks first
- Run the first-time setup again
- Reset the app, which deletes everything and starts again. It asks first

## The features

### Places
- Name, location, notes and photos
- Opening hours, two photos, a short description, the website and whether there's parking, all from Google if it has them. They're saved with the place and refreshed every 3 months. If you remove one of Google's photos, they're left alone after that. Hours don't show for places that are always open
- One or more tags, so a bike park can also be tagged Uplift. Starting set: bike park, uplift, trails, jumps, pump track, skate park, DJ recommended (good on a dirt jumper), urban feature, bike shop, entrance, exit, other
- Ridden or not ridden
- One star rating. Tap a star, or slide across them

### Weather and conditions
- What it's like now, and when it last rained
- Rain is shown as drops: 1 is light, 2 is moderate, 3 is heavy and 5 is a downpour
- Today and the next 3 days: the ground, wind, temperature and when any rain starts and stops
- The last 7 days in the same way, on tap, above now so it runs in order
- One plain verdict: **Dry**, **Mostly dry**, **Damp**, **Wet** or **Very wet**
- Always shows the reason, such as "4 mm in 3 days", and says if it's raining now or will later today
- The wind right now: speed, gusts and an arrow pointing the way it's blowing

### Getting there

**Leaving**
- Tap Set time beside Getting there to choose the day and time you're going, and Trainline and Google Maps open on it. Tap Now to leave now instead, and tap your time to switch back. It lasts until the time passes or the app closes. In settings, choose if it's the same for all places, or each place starts on Now and keeps its own

**Home station**
- Optional. Choose any station by searching for it, or pick from the closest ones to you
- Your location is only asked for when you pick something that needs it

**Home address**
- Optional, and private to you
- Drives and rides start from here

**Train**
- Shows which station to travel to, and how long the ride is from there. Trainline does the train times, changes and prices, and does them well
- Looks at the two nearest stations and shows the one with the shorter ride
- A small arrow shows the other station and how much longer the ride is, in case there's a replacement bus
- A button opens the whole journey to the place by public transport in Google Maps, starting from your home station. The one on the other station goes to that station
- A Trainline button opens it with the trains from your home station to that station, from now or the time you chose. It's in the three dots too, for the closest station. It only shows once you've added a home station
- If the closest one is your home station, it says so and gives you the ride from home instead

**Drive**
- Drive time from your home address, or your home station if you haven't added one. It doesn't count traffic
- A button opens the directions in Google Maps, starting from where you are and with live traffic. If you've chosen a time, it starts from home instead

**Ride**
- Ride time from your home address, or your home station if you haven't added one
- A button opens the ride in Google Maps, starting from where you are

**How you usually get here**
- Tick train, drive or ride for each place, and only those show
- Until you choose, it guesses: ride if it's within about 5 miles of home, otherwise train and drive. If the drive is over 2 hours, or the closest station is over a 45 minute ride from the place, just drive

## Not in the app
- Importing places from other apps. The map starts empty.
- Train times, changes and tickets. Trainline already does that
- A ready-made database of trails
- Maintenance or bike setup advice
- Visit log, separate ratings for flow or jumps, drainage settings, conditions-coloured pins, "rideable now" filter

## Maybe in the future

**Ideas**
- Share places with your mates
- Plan rides together
- Sign in and have your places on all your devices

**Make it better**
- Fewer taps for common things
- Smoother movement
- Watch someone use it for the first time, and fix what they get stuck on
