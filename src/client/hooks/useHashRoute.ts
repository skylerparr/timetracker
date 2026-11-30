import { useEffect, useState } from 'react';

export const ROUTES = ['timer', 'reports', 'clients', 'projects', 'tasks'] as const;
export type Route = (typeof ROUTES)[number];

const parse = (): Route => {
  const name = location.hash.replace(/^#\/?/, '');
  return (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'timer';
};

/** Tiny hash router: `#/clients` → 'clients'. */
export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const onChange = () => setRoute(parse());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export const href = (route: Route) => `#/${route}`;
