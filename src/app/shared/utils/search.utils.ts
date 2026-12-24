/** Texto para comparar sin distinguir mayúsculas, tildes ni espacios repetidos. */
const fold = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');

/** Indica si `text` contiene lo buscado; una búsqueda vacía coincide con todo. */
export const matchesSearch = (text: string, search: string): boolean =>
  fold(text).includes(fold(search));
