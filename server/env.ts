export const REQUIRED_DEMO_ENV_VARS = [
  'SESSION_SECRET',
  'ADMIN_BOOTSTRAP_PASSCODE',
] as const;

export interface EnvValidationResult {
  mode: 'demo' | 'aws_production';
  valid: boolean;
  requiredVariables: readonly string[];
  missingRequired: string[];
}

function isNonEmptyEnv(name: string): boolean {
  const val = process.env[name]?.trim();
  if (!val) return false;
  if (val.startsWith('MY_') && val.length < 32) return false;
  return true;
}

/**
 * Validates ONLY SESSION_SECRET and ADMIN_BOOTSTRAP_PASSCODE as required in Demo Mode.
 * AWS variables are completely excluded from required validation and never block startup or preview.
 */
export function validateDemoEnvironment(): EnvValidationResult {
  const missingRequired = REQUIRED_DEMO_ENV_VARS.filter((key) => !isNonEmptyEnv(key));

  const hasAwsProductionVars =
    isNonEmptyEnv('AWS_REGION') &&
    isNonEmptyEnv('AWS_ACCESS_KEY_ID') &&
    isNonEmptyEnv('AWS_SECRET_ACCESS_KEY') &&
    isNonEmptyEnv('AWS_S3_BUCKET');

  return {
    mode: hasAwsProductionVars ? 'aws_production' : 'demo',
    valid: missingRequired.length === 0,
    requiredVariables: REQUIRED_DEMO_ENV_VARS,
    missingRequired: [...missingRequired],
  };
}

export function getConfiguredSessionSecret(): string | null {
  return isNonEmptyEnv('SESSION_SECRET') ? process.env.SESSION_SECRET!.trim() : null;
}

export function getConfiguredBootstrapPasscode(): string | null {
  return isNonEmptyEnv('ADMIN_BOOTSTRAP_PASSCODE')
    ? process.env.ADMIN_BOOTSTRAP_PASSCODE!.trim()
    : null;
}
