/**
 * Service selection. Switching between the sample data and the real backend is
 * a one-line change: set VITE_DATA_SOURCE=api in .env, or change the default in
 * src/config/app.ts.
 */

import { DATA_SOURCE, type DataSource } from '../config/app';
import { ApiIndexService } from './ApiIndexService';
import { MockIndexService } from './MockIndexService';
import type { IndexService } from './IndexService';

export function createIndexService(source: DataSource = DATA_SOURCE): IndexService {
  return source === 'api' ? new ApiIndexService() : new MockIndexService();
}

export { ApiIndexService, MockIndexService };
export type { IndexService };
