import { matchesSearch } from './search.utils';

describe('matchesSearch', () => {
  it('ignora tildes, mayúsculas y espacios de más', () => {
    expect(matchesSearch('Ají de Limón', ' LIMON ')).toBe(true);
    expect(matchesSearch('José  Núñez', 'jose nunez')).toBe(true);
    expect(matchesSearch('Papa', '')).toBe(true);
    expect(matchesSearch('Papa', 'camote')).toBe(false);
  });
});
