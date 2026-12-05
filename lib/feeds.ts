/**
 * Live-data adapter. Only manual entry is active. A licensed cricket feed later implements
 * `FeedAdapter` and is registered here. Nothing is pulled from third parties by default.
 */
export interface FeedAdapter { name: string; pull(externalId: string): Promise<{ score?: Record<string, unknown>; updates?: string[] }>; }
export const adapters: Record<string, FeedAdapter> = {};
