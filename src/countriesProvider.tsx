import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { subscribeCountries } from './data';

/** Everyone's countries from before kkrdr, by user id. Empty while loading. */
const Ctx = createContext<Map<string, string[]>>(new Map());

/** The countries users pooped in before kkrdr (for the map), kept live. */
export function CountriesProvider({ children }: { children: ReactNode }) {
  const [countries, setCountries] = useState<Map<string, string[]>>(new Map());
  useEffect(() => subscribeCountries(setCountries, () => {}), []);
  return <Ctx.Provider value={countries}>{children}</Ctx.Provider>;
}

/** A user's countries from before kkrdr. */
export function usePastCountries(userId: string): string[] {
  return useContext(Ctx).get(userId) ?? [];
}
