<img src="assets/icon.png" width="96" alt="Trailmap icon">

# Trailmap

Your own map of the MTB places you find.

Save a spot, then see what it's like, whether it's dry, and how to get there.

## What it does

- **Save places:** search for one, or drop a pin on the map
- **Remember them:** add photos, notes, tags and a rating
- **Check the ground:** see if it's dry or wet, from the last week's rain
- **Get there:** the drive, the ride, or the closest station
- **Keep it safe:** export everything to one file

Everything is saved on your phone. There's no account.

## Run it

You'll need [Node](https://nodejs.org) and the Expo Go app.

```
npm install
npm start
```

Then scan the QR code with your phone.

## Build the Android app

Expo builds it online, so you don't need Android Studio. You'll need a free [Expo](https://expo.dev) account.

**First time only**

1. Sign in:

   ```
   npx eas-cli@latest login
   ```

2. Make the signing key, and say yes when it asks:

   ```
   npx eas-cli@latest credentials:configure-build -p android -e preview
   ```

3. In Google Cloud, make a key for **Maps SDK for Android**. Lock it to `com.ewanclark.trailmap` and the SHA-1 code from the Credentials page on Expo.

4. Give Expo the key:

   ```
   npx eas-cli@latest env:set preview --name GOOGLE_MAPS_KEY --visibility sensitive
   ```

**Every time**

```
npx eas-cli@latest build -p android -e preview
```

When it's done, open the link on your phone and install it.

Using your own copy? Change the app ID, `owner` and `projectId` in `app.json` to yours.

## More

- [What it does in detail](FEATURES.md)
- [How it's built](STACK.md)
- [What's free, and how long it lasts](USAGE.md)
