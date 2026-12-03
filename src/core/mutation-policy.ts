import { resolve } from 'node:path';
import { readJson, SOURCE_ROOT } from './json-file.js';
import { getRuntimeContext } from './runtime-context.js';

export function assertMutationAllowed(action: 'securityChange' | 'fundsMovement'): void {
  const { bank } = getRuntimeContext();
  const settings = readJson<{ mutationPermissions?: Record<string, boolean> }>(
    resolve(SOURCE_ROOT, 'config', 'banks', `${bank}.json`),
  );
  if (settings.mutationPermissions?.[action] !== true) {
    throw new Error(`Enable mutationPermissions.${action} only when this action is authorized`);
  }
}
