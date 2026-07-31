import { describe, expect, it } from 'vitest';
import { shouldRequestLocalNetworkAccess } from './networkRequest';

describe('local-network request detection', () => {
  it.each([
    'http://localhost:8000/v1',
    'http://127.0.0.1:8000/v1',
    'http://192.168.1.23:8000/v1',
    'http://100.100.89.60:8000/v1',
    'https://macbook-air.tailnet-name.ts.net/v1',
  ])('marks %s as a local-network target', (baseUrl) => {
    expect(shouldRequestLocalNetworkAccess(baseUrl)).toBe(true);
  });

  it.each([
    'https://openrouter.ai/api/v1',
    'https://api.deepseek.com/v1',
    'https://example.com/v1',
    'https://fcloud.example/v1',
  ])('leaves %s as a public-network target', (baseUrl) => {
    expect(shouldRequestLocalNetworkAccess(baseUrl)).toBe(false);
  });
});
