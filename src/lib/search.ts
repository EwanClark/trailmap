import type { Place, PlaceType } from './store';

// Your places with these words in their name, address or tags. The ones with it in their name go first
export function searchPlaces(places: Place[], types: PlaceType[], search: string) {
  const text = search.trim().toLowerCase();
  const has = (words: string) => words.toLowerCase().includes(text);
  const tagIds = types.filter((type) => has(type.name)).map((type) => type.id);
  return [
    ...places.filter(({ name }) => has(name)),
    ...places.filter(({ name, address, typeIds }) => !has(name) && (has(address) || typeIds.some((id) => tagIds.includes(id)))),
  ];
}
