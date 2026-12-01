// Display order for apps on every screen: the order of apps.json (unknown ids go last, by id).
import appsJson from './apps.json';

const ORDER = (appsJson as { id: string }[]).map((a) => a.id);

export const appRank = (id: string) => {
  const i = ORDER.indexOf(id);
  return i < 0 ? ORDER.length : i;
};

export const byAppOrder = (a: string, b: string) => appRank(a) - appRank(b) || a.localeCompare(b);
