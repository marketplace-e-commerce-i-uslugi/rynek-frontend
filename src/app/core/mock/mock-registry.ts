import type { HttpParams } from '@angular/common/http';
import type { HttpVerb } from '../api/endpoint-manifest';
import type { Problem } from '../api/models';
import type { MockDb } from './mock-db';

export interface MockRequest {
  params: Record<string, string>;
  query: HttpParams;
  /** Ciało żądania — handler wie, czego się spodziewać dla swojego endpointu. */
  body: any;
  db: MockDb;
}

/** Rzucony w handlerze → mock odpowiada błędem RFC 7807 (np. 404, 422). */
export class MockHttpError {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {}

  toProblem(instance: string): Problem {
    return { title: this.detail, status: this.status, detail: this.detail, instance };
  }
}

export type MockHandler = (req: MockRequest) => unknown;

export interface MockRoute {
  service: string;
  verb: HttpVerb;
  path: string;
  handler: MockHandler;
  regex: RegExp;
  keys: string[];
}

export function route(service: string, verb: HttpVerb, path: string, handler: MockHandler): MockRoute {
  const keys: string[] = [];
  const pattern = path
    .replace(/[.]/g, '\\.')
    .replace(/\{(\w+)\}/g, (_m, key: string) => {
      keys.push(key);
      return '([^/]+)';
    });
  return { service, verb, path, handler, regex: new RegExp(`^${pattern}$`), keys };
}

export interface MockMatch {
  route: MockRoute;
  params: Record<string, string>;
}

/** Dopasowanie metody i ścieżki; przy kilku trafieniach wygrywa trasa z najmniejszą liczbą parametrów (literał > {id}). */
export function matchRoute(routes: readonly MockRoute[], verb: string, url: string): MockMatch | null {
  let best: MockMatch | null = null;
  for (const r of routes) {
    if (r.verb !== verb) continue;
    const m = r.regex.exec(url);
    if (!m) continue;
    if (best && best.route.keys.length <= r.keys.length) continue;
    const params: Record<string, string> = {};
    r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
    best = { route: r, params };
  }
  return best;
}
