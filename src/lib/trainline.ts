import { Linking } from 'react-native';

import { showDialog } from '../components/Dialog';
import { milesBetween } from './drive';
import type { FoundPlace } from './google';

const URL = 'https://www.thetrainline.com';

// Trainline has its own code for each station. It's matched by where it is, as there's more than one Newport
async function getCode(station: FoundPlace): Promise<string> {
  const response = await fetch(`${URL}/api/locations-search/v2/search?locale=en-US&searchTerm=${encodeURIComponent(station.name)}`);
  if (!response.ok) throw new Error('Trainline search failed');
  const { searchLocations } = await response.json();
  // Whole cities come up too, but without a location
  const match = searchLocations.find((found: any) => found.latitude && milesBetween(found, station) < 1);
  if (!match) throw new Error(`Trainline doesn't have ${station.name}`);
  return match.code;
}

// The trains between two stations, from now unless you've chosen a time. This is the link Trainline has for other apps to use,
// so it opens in theirs if you have it
async function getLink(from: FoundPlace, to: FoundPlace, age: number | null, leaving: Date | null) {
  const [origin, destination] = await Promise.all([getCode(from), getCode(to)]);
  const now = new Date();
  const query = Object.entries({
    origin,
    destination,
    // Sweden writes it like this too, such as 2027-01-09 10:30:00
    outboundTime: (leaving ?? now).toLocaleString('sv').replace(' ', 'T'),
    outboundType: 'departAfter',
    // Their app wants a birthday, written exactly like this. Anyone born on 1 January has already turned their age
    ...(age && { 'passengers[]': JSON.stringify([{ dob: `${now.getFullYear() - age}-01-01T00:00:00.0000000Z` }]) }),
  }).map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`);
  return `${URL}/dpi/universal/mcp?${query.join('&')}`;
}

export async function openTrainline(from: FoundPlace, to: FoundPlace, age: number | null, leaving: Date | null) {
  try {
    await Linking.openURL(await getLink(from, to, age, leaving));
  } catch {
    showDialog({ title: "Couldn't open Trainline", message: `It couldn't find the trains to ${to.name}. Check your connection and try again.` });
  }
}
