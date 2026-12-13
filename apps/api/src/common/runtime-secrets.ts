import * as crypto from 'crypto';

/**
 * In-memory cache for ephemeral development/test secrets so multiple services
 * within the same process share a consistent secret when env vars are unset.
 */
const ephemeralSecretStore = new Map<string, string>();

/**
 * Resolves a secret from `process.env` or generates a cryptographically random
 * ephemeral 256-bit secret for non-production environments.
 * Throws immediately in production if the required variable is missing.
 */
export function resolveRuntimeSecret(envVarName: string): string {
  const configured = process.env[envVarName];
  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(`Missing required production environment secret: ${envVarName}`);
  }

  let ephemeral = ephemeralSecretStore.get(envVarName);
  if (!ephemeral) {
    ephemeral = crypto.randomBytes(32).toString('hex');
    ephemeralSecretStore.set(envVarName, ephemeral);
  }
  return ephemeral;
}
