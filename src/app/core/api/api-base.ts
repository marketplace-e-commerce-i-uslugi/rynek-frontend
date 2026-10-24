import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  factory: () => environment.apiBaseUrl,
});

type QueryValue = string | number | boolean | null | undefined;

/** Buduje HttpParams, pomijając wartości puste (undefined, null, ''). */
export function query(values: object = {}): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values) as [string, QueryValue | QueryValue[]][]) {
    if (Array.isArray(value)) {
      const joined = value.filter((v) => v !== null && v !== undefined && v !== '').join(',');
      if (joined) params = params.set(key, joined);
    } else if (value !== null && value !== undefined && value !== '') {
      params = params.set(key, String(value));
    }
  }
  return params;
}

/** Klasa bazowa klientów mikroserwisów: wspólny HttpClient i prefiks `/api/v1`. */
export abstract class ApiClient {
  protected readonly http = inject(HttpClient);
  protected readonly base = inject(API_BASE_URL);

  protected url(path: string): string {
    return `${this.base}${path}`;
  }
}

export const enc = encodeURIComponent;
