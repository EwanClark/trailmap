# Trailmap: stack and how it works

## The stack

**The app**
- **Expo (React Native) + TypeScript:** the app itself, for Android and iPhone
- **React Compiler:** only redraws what changed, so taps feel instant
- **Expo Router:** the tabs and screens
- **react-native-maps:** the Google map and pins
- **Expo Image Picker and File System:** choosing photos and keeping them on your phone
- **TanStack Query:** keeps a copy on your phone for when there's no signal

**Your data**
- **Supabase:** accounts, places and photos

**Keeping the Google key private**
- **Vercel:** a small server that asks Google for the app. Its code is in `server`

**Where the info comes from**
- **Google:** search, opening hours, photos, parking, descriptions, websites, closest stations, bike and drive times
- **Open-Meteo:** weather

---

## 1. How it connects

```
                  YOU
                   │
             TRAILMAP APP
                   │
      ┌────────────┼────────────┐
  SUPABASE       VERCEL     OPEN-METEO
your account       │         weather
 and places      GOOGLE
             places, travel
```

The map itself comes straight from Google. Everything else from Google goes through Vercel, which keeps the private Google key out of the app.

---

## 2. Moving around

```
MAP TAB
 ├─ Tap a pin ──── small card ──── pull up ──── full place
 ├─ Add ────────── new place
 └─ Filter ─────── choose which pins show

PLACES TAB
 ├─ Tap a place ── full place
 ├─ Add place ──── search on the map
 └─ Tags

SETTINGS TAB
 └─ Home station and address
```

---

## 3. Adding a place

```
   SEARCH                 PAN AND PIN
   Find it on Google      Move the map under the pin
   Tap the result         Press "Add here"
        │                      │
        └──────────┬───────────┘
                   ↓
            Name and tag
                   ↓
                 Save
                   ↓
           Pin is on the map
```

No signal? It saves on your phone and uploads later.

---

## 4. Opening a place

```
               Tap a pin
                   ↓
        Name, tags, rating show
             straight away
                   ↓
     ┌─────────────┼─────────────┐
  WEATHER        TRAIN         DRIVE
  Dry or wet,    Station,      Time
  and why        and the ride
```

---

## 5. Finding the station

```
   Find the two nearest stations
                ↓
   Work out the ride from each one
                ↓
 Show the shorter one, and the other on tap
```

---

## 6. What gets saved

```
YOUR ACCOUNT
 ├─ Places
 │   ├─ name, location, notes
 │   ├─ tags, rating, ridden or not
 │   ├─ photos
 │   └─ mates it's shared with
 ├─ Home stations
 ├─ Tags
 └─ Planned rides
```

Weather is looked up fresh when you need it. Everything from Google is saved on the phone and refreshed every 3 months: place details, photos, stations and travel times.
