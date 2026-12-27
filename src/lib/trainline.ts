import { Linking } from 'react-native';

import { showDialog } from '../components/Dialog';
import { milesBetween } from './drive';
import type { FoundPlace, Spot } from './google';

const URL = 'https://www.thetrainline.com';

async function search(query: string): Promise<any[]> {
  const response = await fetch(`${URL}/api/locations-search/v2/search?locale=en-US&${query}`);
  if (!response.ok) throw new Error('Trainline search failed');
  return (await response.json()).searchLocations;
}

// Google misses some stations, like London Cannon Street, so they come from here instead
async function findStations(query: string): Promise<FoundPlace[]> {
  const found = await search(query);
  return found
    // Airports and stations abroad come up too. ATOC is Britain's train companies
    .filter(({ latitude, connections }) => latitude && connections?.includes('urn:trainline:connection:atoc'))
    .map(({ code, name, latitude, longitude }) => ({ id: code, name, address: '', latitude, longitude }));
}

// By name, best match first
export async function searchStations(name: string) {
  return (await findStations(`searchTerm=${encodeURIComponent(name)}`)).slice(0, 5);
}

// The closest few, nearest first
export async function getNearbyStations(spot: Spot, count = 4) {
  const stations = await findStations(`latitude=${spot.latitude}&longitude=${spot.longitude}`);
  return stations
    .sort((a, b) => milesBetween(spot, a) - milesBetween(spot, b))
    .slice(0, count);
}

// A home station saved in an older version came from Google
export const isFromTrainline = ({ id }: FoundPlace) => id.startsWith('urn:trainline:');

// Trainline has its own code for each station. It's matched by where it is, as there's more than one Newport
async function getCode(station: FoundPlace): Promise<string> {
  if (isFromTrainline(station)) return station.id;
  const found = await search(`searchTerm=${encodeURIComponent(station.name)}`);
  // Whole cities come up too, but without a location
  const match = found.find((result) => result.latitude && milesBetween(result, station) < 1);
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
