import { describe, expect, it } from 'vitest';
import { BY_NUMERIC, COUNTRY_CODES, flag, isCountry, recentCountries, searchCountries, visitedCountries } from './countries';
import type { Poop } from './types';

const poop = (userId: string, day: number, country?: string): Poop => ({
  id: `${userId}${day}`,
  userId,
  at: new Date(2026, 0, day),
  type: 4,
  size: 'M',
  place: 'home',
  country,
});

describe('country codes', () => {
  it('are unique two-letter codes', () => {
    expect(new Set(COUNTRY_CODES).size).toBe(COUNTRY_CODES.length);
    expect(COUNTRY_CODES.every((c) => /^[A-Z]{2}$/.test(c))).toBe(true);
    expect(BY_NUMERIC.get('250')).toBe('FR');
    expect(BY_NUMERIC.get('004')).toBe('AF');
  });
  it('checks codes', () => {
    expect(isCountry('FR')).toBe(true);
    expect(isCountry('fr')).toBe(false);
    expect(isCountry('ZZ')).toBe(false);
    expect(isCountry(undefined)).toBe(false);
  });
  it('makes flags', () => {
    expect(flag('FR')).toBe('🇫🇷');
  });
  it('searches by name, without accents, or by code', () => {
    expect(searchCountries('cote', 'fr').map((c) => c.code)).toContain('CI');
    expect(searchCountries('jp', 'en').map((c) => c.code)).toEqual(['JP']);
    expect(searchCountries('', 'en')).toHaveLength(COUNTRY_CODES.length);
  });
});

describe('recentCountries', () => {
  it('lists a user’s latest countries first, once each', () => {
    const poops = [poop('a', 1, 'FR'), poop('a', 2, 'JP'), poop('a', 3, 'FR'), poop('a', 4), poop('b', 5, 'US'), poop('a', 6, 'ES')];
    expect(recentCountries(poops, 'a')).toEqual(['ES', 'FR', 'JP']);
    expect(recentCountries(poops, 'a', 2)).toEqual(['ES', 'FR']);
  });
});

describe('visitedCountries', () => {
  it('counts logged entries and adds those from before', () => {
    const poops = [poop('a', 1, 'FR'), poop('a', 2, 'FR'), poop('a', 3, 'JP'), poop('b', 4, 'US'), poop('a', 5)];
    const m = visitedCountries(poops, 'a', ['IT', 'FR']);
    expect(Object.fromEntries(m)).toEqual({
      FR: { count: 2, before: true },
      JP: { count: 1, before: false },
      IT: { count: 0, before: true },
    });
  });
});
