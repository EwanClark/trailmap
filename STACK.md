# Trailmap: stack and how it works

## The stack

**The app**
- **Expo (React Native) + TypeScript:** the app itself, for Android and iPhone
- **Expo Router:** the tabs and screens
- **react-native-maps:** the Google map and pins
- **Expo Image Picker and File System:** choosing photos and keeping them on your phone
- **TanStack Query:** keeps a copy on your phone for when there's no signal

**Your data**
- **Supabase:** accounts, places and photos

**Where the info comes from**
- **Google:** search, closest station, trains, bike and drive times
- **Open-Meteo:** weather
- **TfL:** where Oyster works

---

## 1. How it connects

```
                  YOU
                   │
             TRAILMAP APP
                   │
               SUPABASE
        (your account and places)
                   │
       ┌───────────┼───────────┐
     GOOGLE    OPEN-METEO     TFL
     places     weather      Oyster
     travel
```

The map itself comes straight from Google. Everything else goes through Supabase, which keeps the private Google key out of the app.

---

## 2. Moving around

```
MAP TAB
 ├─ Tap a pin ──── small card ──── pull up ──── full place
 ├─ Add ────────── new place
 └─ Filter ─────── choose which pins show

SETTINGS TAB
 ├─ Home stations
 └─ Place types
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
            Name and type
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
        Name, type, rating show
             straight away
                   ↓
     ┌─────────────┼─────────────┐
  WEATHER        TRAIN         DRIVE
  Dry or wet,    Time, plus    Time
  and why        the ride
```

---

## 5. Finding the train

```
     Find the closest station
                ↓
  Get trains from your home station  ←──────┐
                ↓                           │
        Replacement bus?  ── yes ──  Try the next
                │                   closest station
                no
                ↓
   Add the bike ride to the place
                ↓
   Check Oyster and which ticket
                ↓
             Show it
```

If you've picked a station yourself, it starts with that one.

---

## 6. What gets saved

```
YOUR ACCOUNT
 ├─ Places
 │   ├─ name, location, notes
 │   ├─ types, rating, ridden or not
 │   ├─ photos
 │   └─ mates it's shared with
 ├─ Home stations
 ├─ Place types
 └─ Planned rides
```

Weather and travel times are looked up fresh when you need them.
