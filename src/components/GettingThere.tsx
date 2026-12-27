import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { ReactNode, useState } from 'react';
import { Image, LayoutAnimation, Linking, StyleSheet, Text, View } from 'react-native';

import { formatMiles, formatMinutes, milesBetween, useDrive } from '../lib/drive';
import type { FoundPlace, Route, Spot } from '../lib/google';
import { useLeaving } from '../lib/leaving';
import { useRide } from '../lib/ride';
import { useStations } from '../lib/stations';
import { Place, TravelMode, useApp } from '../lib/store';
import { isFromTrainline, openTrainline } from '../lib/trainline';
import { Leaving } from './Leaving';
import { SummaryItem, SummaryLine } from './SummaryLine';
import { Tappable } from './Tappable';

const TRAINLINE = require('../../assets/trainline.png');

const MODES = [
  { id: 'train', name: 'Train' },
  { id: 'drive', name: 'Drive' },
  { id: 'ride', name: 'Ride' },
] as const;

// Until you choose, anywhere this close to home is a ride. It's in a straight line, so a bit further by road
const RIDE_MILES = 5;
// And a station further than this from the place isn't worth getting the train to, in minutes
const LONGEST_STATION_RIDE = 45;
// Past this long a drive, in minutes, it doesn't guess the train either
const LONGEST_TRAIN_DRIVE = 120;

const grow = () => LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));

function guessModes(home: Spot | null | undefined, place: Place): TravelMode[] {
  return home && milesBetween(home, place) < RIDE_MILES ? ['ride'] : ['train', 'drive'];
}

// Only looks up the ways you usually get to this place
export function useTravel(place: Place) {
  const { homeAddress, homeStation } = useApp().settings;
  const guessing = !place.travel;
  let modes = place.travel ?? guessModes(homeAddress ?? homeStation, place);
  const drive = useDrive(place, modes.includes('drive'));

  // The drive decides if the train is worth looking up, so that waits for it
  const waiting = guessing && drive.from !== null && drive.route === undefined && !drive.failed;
  const longDrive = guessing && !!drive.route && drive.route.minutes > LONGEST_TRAIN_DRIVE;
  const train = useStations(place, modes.includes('train') && !waiting && !longDrive);

  const closest = train.stations?.[0];
  const noStation = guessing && !!train.stations && (!closest || (closest.ride?.minutes ?? 0) > LONGEST_STATION_RIDE);
  if (longDrive || noStation) modes = modes.filter((mode) => mode !== 'train');

  // With no train to get, you'd ride the whole way
  const showRide = modes.includes('ride') || (modes.includes('train') && train.closestIsHome);
  const ride = useRide(place, showRide);
  return { modes, showRide, train, drive, ride };
}

type Travel = ReturnType<typeof useTravel>;

// The short answers, for the small card. Without a home there's nothing to say about the drive or ride
export function TravelSummary({ modes, showRide, train, drive, ride }: Travel) {
  const showTrain = modes.includes('train') && !train.closestIsHome;
  const hasRide = showRide && !!ride.from;
  const hasDrive = modes.includes('drive') && !!drive.from;
  if (!showTrain && !hasRide && !hasDrive) return null;
  // All three only fit without the words, and the icons say the same
  const short = showTrain && hasRide && hasDrive;

  return (
    <SummaryLine>
      {showTrain && <SummaryItem icon="train" text={describeTrain(train)} />}
      {hasRide && <SummaryItem icon="bike" text={describeRoute('ride', ride, short)} />}
      {hasDrive && <SummaryItem icon="car" text={describeRoute('drive', drive, short)} />}
    </SummaryLine>
  );
}

function describeTrain({ stations, failed }: Travel['train']) {
  if (stations?.length) return stations[0].ride ? `${formatMinutes(stations[0].ride.minutes)} ride` : stations[0].name;
  if (failed) return 'Unavailable';
  return stations ? 'No station' : 'Checking...';
}

function describeRoute(name: string, { route, failed }: Travel['drive'], short: boolean) {
  if (route) return short ? formatMinutes(route.minutes) : `${formatMinutes(route.minutes)} ${name}`;
  if (failed) return 'Unavailable';
  return route === null ? `No ${name}` : 'Checking...';
}

export function GettingThere({ place, modes, showRide, train, drive, ride }: Travel & { place: Place }) {
  const { colours, settings } = useApp();
  const { leaving } = useLeaving(place.id);
  const spot = `${place.latitude},${place.longitude}`;

  return (
    <View style={styles.section}>
      <View style={styles.top}>
        <Text style={[styles.heading, { color: colours.text }]}>Getting there</Text>
        {(modes.includes('train') || modes.includes('drive')) && <Leaving placeId={place.id} />}
      </View>
      {modes.includes('train') && <Stations place={place} leaving={leaving} {...train} />}
      {showRide && (
        <RouteRow icon="bike" name="ride" {...ride}>
          <DirectionsButton label="Ride directions" params={{ destination: spot, travelmode: 'bicycling' }} />
        </RouteRow>
      )}
      {modes.includes('drive') && (
        <RouteRow icon="car" name="drive" note=", without traffic" {...drive}>
          <DirectionsButton
            label="Drive directions"
            params={{ destination: spot, travelmode: 'driving' }}
            timed={leaving && { leaving, from: settings.homeAddress ?? settings.homeStation, to: place, by: 'drive' }}
          />
        </RouteRow>
      )}
      <ModePicker place={place} modes={modes} />
    </View>
  );
}

type StationsProps = Travel['train'] & { place: Place; leaving: Date | null };

function Stations({ place, leaving, stations, closestIsHome, failed, retry }: StationsProps) {
  const { colours } = useApp();
  const [showNext, setShowNext] = useState(false);
  const muted = { color: colours.muted, fontSize: 14 };

  if (!stations?.length) {
    return (
      <Box icon="train" title="Train">
        {failed ? (
          <TryAgain text="Couldn't find the station." onPress={retry} />
        ) : (
          <Text style={muted}>{stations ? 'No station nearby' : 'Finding the closest station...'}</Text>
        )}
      </Box>
    );
  }

  const [closest, next] = stations;
  if (closestIsHome) {
    return (
      <Box icon="train" title={closest.name}>
        <Text style={muted}>The closest station is your home station</Text>
      </Box>
    );
  }

  return (
    <View style={[styles.box, styles.stations, { borderColor: colours.line }]}>
      <View style={styles.row}>
        <MaterialCommunityIcons name="train" size={24} color={colours.muted} />
        <Tappable
          style={[styles.words, styles.closest]}
          disabled={!next}
          accessibilityLabel={next && (showNext ? 'Hide the next closest station' : 'Show the next closest station')}
          onPress={() => {
            grow();
            setShowNext(!showNext);
          }}>
          <View style={styles.words}>
            <Text style={[styles.title, { color: colours.text }]}>{closest.name}</Text>
            {closest.ride ? (
              <Text style={muted}>{describeRide(closest.ride)}</Text>
            ) : (
              <TryAgain text="Couldn't get the ride time." onPress={retry} />
            )}
          </View>
          {next && <MaterialCommunityIcons name={showNext ? 'chevron-up' : 'chevron-down'} size={22} color={colours.muted} />}
        </Tappable>
        <TrainlineButton to={closest} leaving={leaving} />
        <TrainButton label="Train directions" to={place} leaving={leaving} params={{ destination: `${place.latitude},${place.longitude}` }} />
      </View>
      {next && showNext && (
        <View style={[styles.row, styles.next]}>
          <View style={styles.words}>
            <Text style={muted}>Next closest</Text>
            <Text style={[styles.title, { color: colours.text }]}>{next.name}</Text>
            {next.ride && <Text style={muted}>{describeRide(next.ride, closest.ride)}</Text>}
          </View>
          {/* Google picks the station itself, so going to the place would only give the closest one again */}
          <TrainlineButton to={next} leaving={leaving} />
          <TrainButton
            label={`Train to ${next.name}`}
            to={next}
            leaving={leaving}
            params={{ destination: `${next.latitude},${next.longitude}` }}
          />
        </View>
      )}
    </View>
  );
}

type TrainButtonProps = { label: string; to: Spot; leaving: Date | null; params: Record<string, string> };

// The train from your home station, or from where you are if you haven't added one
function TrainButton({ label, to, leaving, params }: TrainButtonProps) {
  const { homeStation } = useApp().settings;
  // Google only knows its own stations by name
  const from: Record<string, string> | null =
    homeStation &&
    (isFromTrainline(homeStation)
      ? { origin: `${homeStation.latitude},${homeStation.longitude}` }
      : { origin: homeStation.name, origin_place_id: homeStation.id });
  return (
    <DirectionsButton
      label={label}
      params={{ ...from, ...params, travelmode: 'transit' }}
      timed={leaving && { leaving, from: homeStation, to, by: 'train' }}
    />
  );
}

// The trains from your home station, to see the times and prices
function TrainlineButton({ to, leaving }: { to: FoundPlace; leaving: Date | null }) {
  const { homeStation, age } = useApp().settings;
  if (!homeStation) return null;

  return (
    <Tappable accessibilityLabel={`Trains to ${to.name} on Trainline`} hitSlop={4} onPress={() => openTrainline(homeStation, to, age, leaving)}>
      <Image source={TRAINLINE} fadeDuration={0} style={styles.logo} />
    </Tappable>
  );
}

// Google's own numbers for them
const GOOGLE_MODES = { train: 3, drive: 0 };

type DirectionsProps = {
  label: string;
  params: Record<string, string>;
  // For when you've chosen a time
  timed?: { leaving: Date; from: Spot | null; to: Spot; by: 'train' | 'drive' } | null;
};

// Opens Google Maps. Without an origin, it starts from where you are
function DirectionsButton({ label, params, timed }: DirectionsProps) {
  const { colours } = useApp();

  function open() {
    if (!timed) {
      const query = Object.entries(params).map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join('&');
      return Linking.openURL(`https://www.google.com/maps/dir/?api=1&${query}`);
    }

    // Google's normal links can't have a time in them, so this is the kind its website makes.
    // It wants the time on the clock where you are, as if that was UTC
    const { leaving, from, to, by } = timed;
    const time = leaving.getTime() / 1000 - leaving.getTimezoneOffset() * 60;
    const start = from ? `${from.latitude},${from.longitude}` : '';
    Linking.openURL(
      `https://www.google.com/maps/dir/${start}/${to.latitude},${to.longitude}/data=!4m6!4m5!2m3!6e0!7e2!8j${time}!3e${GOOGLE_MODES[by]}`,
    );
  }

  return (
    <Tappable style={[styles.button, { backgroundColor: colours.accent }]} accessibilityLabel={label} hitSlop={4} onPress={open}>
      <MaterialCommunityIcons name="directions" size={22} color="#fff" />
    </Tappable>
  );
}

// With the ride from another station, it also says how much longer this one takes
function describeRide(ride: Route, other?: Route) {
  const extra = other ? Math.round(ride.minutes) - Math.round(other.minutes) : 0;
  const time = `${formatMinutes(ride.minutes)} ride from station`;
  return extra > 0 ? `${time}\n${formatMinutes(extra)} longer · ${formatMiles(ride.miles)}` : `${time} · ${formatMiles(ride.miles)}`;
}

type RouteRowProps = Travel['drive'] & { icon: 'bike' | 'car'; name: string; note?: string; children?: ReactNode };

function RouteRow({ icon, name, note = '', route, from, failed, retry, children }: RouteRowProps) {
  const { colours } = useApp();
  const router = useRouter();
  const muted = { color: colours.muted, fontSize: 14 };

  return (
    <Box icon={icon} title={route ? `${formatMinutes(route.minutes)} ${name}` : `${name[0].toUpperCase()}${name.slice(1)}`} right={children}>
      {route && <Text style={muted}>{`${formatMiles(route.miles)} from ${from}${note}`}</Text>}
      {route === null && <Text style={muted}>No {name} found</Text>}
      {route === undefined && from && !failed && <Text style={muted}>Checking the {name}...</Text>}
      {failed && <TryAgain text={`Couldn't get the ${name} time.`} onPress={retry} />}
      {!from && (
        <Tappable hitSlop={10} onPress={() => router.navigate('/settings')}>
          <Text style={{ color: colours.accent, fontSize: 14, fontWeight: '600' }}>Add your home address</Text>
        </Tappable>
      )}
    </Box>
  );
}

function ModePicker({ place, modes }: { place: Place; modes: TravelMode[] }) {
  const { changePlace, colours } = useApp();

  function toggle(mode: TravelMode) {
    grow();
    changePlace(place.id, { travel: modes.includes(mode) ? modes.filter((m) => m !== mode) : [...modes, mode] });
  }

  return (
    <View style={styles.picker}>
      <Text style={{ color: colours.muted, fontSize: 14 }}>How you usually get here</Text>
      <View style={styles.modes}>
        {MODES.map(({ id, name }) => {
          const on = modes.includes(id);
          return (
            <Tappable
              key={id}
              style={styles.mode}
              hitSlop={8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => toggle(id)}>
              <MaterialCommunityIcons
                name={on ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={20}
                color={on ? colours.accent : colours.muted}
              />
              <Text style={{ color: on ? colours.text : colours.muted, fontSize: 15 }}>{name}</Text>
            </Tappable>
          );
        })}
      </View>
    </View>
  );
}

function Box({ icon, title, right, children }: { icon: 'train' | 'bike' | 'car'; title: string; right?: ReactNode; children: ReactNode }) {
  const { colours } = useApp();
  return (
    <View style={[styles.box, { borderColor: colours.line }]}>
      <MaterialCommunityIcons name={icon} size={24} color={colours.muted} />
      <View style={styles.words}>
        <Text style={[styles.title, { color: colours.text }]}>{title}</Text>
        {children}
      </View>
      {right}
    </View>
  );
}

function TryAgain({ text, onPress }: { text: string; onPress: () => void }) {
  const { colours } = useApp();
  return (
    <Tappable hitSlop={10} onPress={onPress}>
      <Text style={{ color: colours.muted, fontSize: 14 }}>
        {text} <Text style={{ color: colours.accent, fontWeight: '600' }}>Try again</Text>
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  // As tall as the time button, so nothing moves when it isn't there
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  heading: { fontSize: 16, fontWeight: '600' },
  box: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
  words: { flex: 1, gap: 2 },
  title: { fontSize: 15, fontWeight: '600' },
  stations: { flexDirection: 'column', alignItems: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  closest: { flexDirection: 'row', alignItems: 'center' },
  // Lines up with the words above, past the icon
  next: { paddingLeft: 36 },
  button: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  // The picture has white corners, so this hides them
  logo: { width: 40, height: 40, borderRadius: 10 },
  picker: { gap: 8, marginTop: 4 },
  modes: { flexDirection: 'row', gap: 22 },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
