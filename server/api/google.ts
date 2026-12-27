// Runs on Vercel, between the app and Google, so the Google key is never inside the app.
// It only does what the app needs, so nobody can use the key for anything else.
const PLACES = 'https://places.googleapis.com/v1';
const KEY = process.env.GOOGLE_KEY ?? '';

type Ask = { url: string; fields?: string; body?: object };

const isId = (value: unknown) => typeof value === 'string' && /^[\w-]{1,300}$/.test(value);
const isSpot = (value: any) => Number.isFinite(value?.latitude) && Number.isFinite(value?.longitude);
const latLng = ({ latitude, longitude }: any) => ({ latitude, longitude });

// What to ask Google, or nothing if the app wouldn't have sent it
function getAsk(sent: any): Ask | null {
  switch (sent?.ask) {
    case 'search':
      if (typeof sent.text !== 'string' || !sent.text || sent.text.length > 200) return null;
      return {
        url: `${PLACES}/places:autocomplete`,
        body: {
          input: sent.text,
          regionCode: 'GB',
          ...(sent.onlyStations === true && { includedPrimaryTypes: ['train_station', 'transit_station'] }),
        },
      };

    case 'location':
      if (!isId(sent.id)) return null;
      return { url: `${PLACES}/places/${sent.id}`, fields: 'location' };

    case 'info':
      if (!isId(sent.id)) return null;
      return {
        url: `${PLACES}/places/${sent.id}`,
        fields: 'regularOpeningHours.periods,photos.name,parkingOptions,editorialSummary,websiteUri',
      };

    case 'stations':
      if (!isSpot(sent.near)) return null;
      return {
        url: `${PLACES}/places:searchNearby`,
        fields: 'places.id,places.displayName,places.shortFormattedAddress,places.location',
        body: {
          includedTypes: ['train_station'],
          maxResultCount: sent.count === 2 ? 2 : 4,
          rankPreference: 'DISTANCE',
          regionCode: 'GB',
          // 50 km is the furthest Google allows
          locationRestriction: { circle: { center: latLng(sent.near), radius: 50000 } },
        },
      };

    case 'route':
      if (!isSpot(sent.from) || !isSpot(sent.to) || !['DRIVE', 'BICYCLE'].includes(sent.travelMode)) return null;
      return {
        url: 'https://routes.googleapis.com/directions/v2:computeRoutes',
        fields: 'routes.duration,routes.distanceMeters',
        body: {
          origin: { location: { latLng: latLng(sent.from) } },
          destination: { location: { latLng: latLng(sent.to) } },
          travelMode: sent.travelMode,
        },
      };

    default:
      return null;
  }
}

const fail = (status: number, message: string) => Response.json({ error: { message } }, { status });

// Google's own error can mention the account, so it only goes in Vercel's logs
async function failFromGoogle(response: Response) {
  console.error(response.status, await response.text());
  if (response.status === 429) return fail(429, 'Too many searches for now. Try again later.');
  if (response.status === 404) return fail(404, "Google can't find that place any more.");
  return fail(502, "Google isn't answering right now. Try again later.");
}

export async function POST(request: Request) {
  const ask = getAsk(await request.json().catch(() => null));
  if (!ask) return fail(400, 'Not something Trailmap asks for.');

  const response = await fetch(ask.url, {
    method: ask.body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
      ...(ask.fields && { 'X-Goog-FieldMask': ask.fields }),
    },
    body: ask.body && JSON.stringify(ask.body),
  });
  if (!response.ok) return failFromGoogle(response);
  return Response.json(await response.json());
}

// Photos. Google gives back an address for the picture without the key in it, and the app downloads it from there
export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get('photo') ?? '';
  if (!/^places\/[\w-]+\/photos\/[\w-]+$/.test(name)) return fail(400, 'Not something Trailmap asks for.');

  const response = await fetch(`${PLACES}/${name}/media?maxWidthPx=1600&skipHttpRedirect=true`, {
    headers: { 'X-Goog-Api-Key': KEY },
  });
  if (!response.ok) return failFromGoogle(response);
  const { photoUri } = await response.json();
  return Response.redirect(photoUri, 302);
}
