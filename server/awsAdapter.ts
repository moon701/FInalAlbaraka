import fs from 'fs';
import path from 'path';
import type { AwsConfigPublic, VerificationStatus } from '../src/types/platform.ts';
import { runSmartReceiptSimulation, type SimulatedOcrOutput } from './verification.ts';

/**
 * Checks whether optional production AWS credentials are present in server-side
 * environment variables. When absent (Demo Mode), the platform boots cleanly
 * using local private receipt storage and Smart Verification Simulation.
 */
export function isAwsConfigured(): boolean {
  const key = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secret = process.env.AWS_SECRET_ACCESS_KEY?.trim();
  const region = process.env.AWS_REGION?.trim();
  const bucket = process.env.AWS_S3_BUCKET?.trim();

  if (!key || !secret || !region || !bucket) return false;

  // Reject unfilled template placeholders
  const placeholders = new Set([
    'MY_AWS_ACCESS_KEY_ID',
    'MY_AWS_SECRET_ACCESS_KEY',
    'MY_AWS_REGION',
    'MY_AWS_S3_BUCKET',
  ]);
  return !placeholders.has(key) && !placeholders.has(secret) && !placeholders.has(region) && !placeholders.has(bucket);
}

/**
 * Synchronizes non-secret AWS metadata with server-side environment variables.
 * Never exposes AWS_ACCESS_KEY_ID or AWS_SECRET_ACCESS_KEY to the client.
 */
export function getAwsRuntimeStatus(baseConfig: AwsConfigPublic): AwsConfigPublic {
  const credentialsConfigured = isAwsConfigured();
  const sanitizePlaceholder = (val: string) =>
    val.includes('albaraka.local') || val.includes('albaraka-private-receipts-demo') ? '' : val;

  return {
    ...baseConfig,
    region: process.env.AWS_REGION?.trim() || sanitizePlaceholder(baseConfig.region),
    s3Bucket: process.env.AWS_S3_BUCKET?.trim() || sanitizePlaceholder(baseConfig.s3Bucket),
    lambdaFunction: process.env.AWS_LAMBDA_FUNCTION?.trim() || baseConfig.lambdaFunction || '',
    apiGatewayUrl: process.env.AWS_API_GATEWAY_URL?.trim() || sanitizePlaceholder(baseConfig.apiGatewayUrl),
    sesSender: process.env.AWS_SES_SENDER?.trim() || baseConfig.sesSender || '',
    credentialsConfigured,
    simulationMode: !credentialsConfigured,
  };
}

export interface StoredReceiptResult {
  storageProvider: 'local_private' | 'aws_s3_private';
  storageKey: string;
  bucket?: string;
}

/**
 * Stores uploaded payment receipts privately.
 * - Demo Mode: Keeps file in local private vault (/uploads/receipts) served only
 *   via short-lived HMAC-signed admin tokens.
 * - Production AWS Ready: When AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION,
 *   and AWS_S3_BUCKET are configured and @aws-sdk/client-s3 is installed, uploads
 *   to private Amazon S3 with AES256 server-side encryption.
 */
export async function storeReceiptFile(params: {
  localFilePath: string;
  localFilename: string;
  originalFilename: string;
  mimeType: string;
  donationReference: string;
  awsConfig: AwsConfigPublic;
}): Promise<StoredReceiptResult> {
  if (!isAwsConfigured()) {
    return {
      storageProvider: 'local_private',
      storageKey: params.localFilename,
    };
  }

  // Future Production Activation Hook (Amazon S3 Private Bucket)
  // Install `@aws-sdk/client-s3` when promoting from Demo Mode to live AWS.
  try {
    const dynamicImport = new Function('m', 'return import(m)') as (m: string) => Promise<any>;
    const s3Module = await dynamicImport('@aws-sdk/client-s3');
    const S3Client = s3Module.S3Client;
    const PutObjectCommand = s3Module.PutObjectCommand;

    const bucket = process.env.AWS_S3_BUCKET?.trim() || params.awsConfig.s3Bucket;
    const region = process.env.AWS_REGION?.trim() || params.awsConfig.region;
    const s3Key = `receipts/${params.donationReference}/${path.basename(params.localFilename)}`;
    const client = new S3Client({ region });
    const fileBuffer = fs.readFileSync(params.localFilePath);

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: s3Key,
        Body: fileBuffer,
        ContentType: params.mimeType,
        ServerSideEncryption: 'AES256',
      })
    );

    return {
      storageProvider: 'aws_s3_private',
      storageKey: s3Key,
      bucket,
    };
  } catch (err) {
    console.warn(
      '[AWS Adapter] Falling back to local private receipt storage:',
      err instanceof Error ? err.message : 'S3 SDK not installed in demo runtime'
    );
    return {
      storageProvider: 'local_private',
      storageKey: params.localFilename,
    };
  }
}

export interface ReceiptVerificationDispatchResult {
  executionMode: 'simulation_mode' | 'aws_textract_lambda';
  ocr: SimulatedOcrOutput;
  initialStatus: VerificationStatus;
}

/**
 * Runs Smart Payment Verification.
 * - Demo Mode: Executes deterministic multi-rule OCR simulation supporting
 *   Pending, Approved, Rejected, and Requires Manual Review statuses.
 * - Production AWS Ready: Invokes AWS API Gateway / Lambda + Amazon Textract
 *   when live credentials and AWS_API_GATEWAY_URL / AWS_LAMBDA_FUNCTION are active.
 */
export async function runReceiptVerification(params: {
  expectedAmount: number;
  currency: string;
  expectedReference: string;
  paymentDate: string;
  donorName: string;
  paymentMethod: string;
  originalFilename: string;
  storageKey: string;
  isDuplicateReference: boolean;
  awsConfig: AwsConfigPublic;
}): Promise<ReceiptVerificationDispatchResult> {
  if (isAwsConfigured() && params.awsConfig.textractEnabled) {
    const gatewayUrl = process.env.AWS_API_GATEWAY_URL?.trim();
    if (gatewayUrl && gatewayUrl.startsWith('https://') && !gatewayUrl.includes('.local/')) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        const response = await fetch(gatewayUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            action: 'verify_receipt',
            bucket: process.env.AWS_S3_BUCKET?.trim() || params.awsConfig.s3Bucket,
            region: process.env.AWS_REGION?.trim() || params.awsConfig.region,
            lambdaFunction: process.env.AWS_LAMBDA_FUNCTION?.trim() || params.awsConfig.lambdaFunction,
            storageKey: params.storageKey,
            expectedAmount: params.expectedAmount,
            currency: params.currency,
            expectedReference: params.expectedReference,
            paymentDate: params.paymentDate,
          }),
        });
        clearTimeout(timer);

        if (response.ok) {
          const payload = (await response.json()) as Partial<SimulatedOcrOutput>;
          if (payload && payload.ruleChecks && typeof payload.ocrConfidence === 'number') {
            const ocr: SimulatedOcrOutput = {
              extractedAmount: payload.extractedAmount ?? null,
              extractedReference: payload.extractedReference ?? null,
              extractedDate: payload.extractedDate ?? null,
              ocrConfidence: payload.ocrConfidence,
              rawExtractedText:
                payload.rawExtractedText || '[AWS TEXTRACT LIVE RESPONSE]',
              ruleChecks: payload.ruleChecks,
              recommendedStatus: payload.recommendedStatus || 'Pending',
              statusReason:
                payload.statusReason || 'Processed via AWS Lambda & Amazon Textract.',
            };
            return {
              executionMode: 'aws_textract_lambda',
              ocr,
              initialStatus: ocr.recommendedStatus,
            };
          }
        }
      } catch (err) {
        console.warn(
          '[AWS Adapter] Live API Gateway/Textract endpoint unreachable, using simulation fallback:',
          err instanceof Error ? err.message : 'Unknown error'
        );
      }
    }
  }

  const ocr = runSmartReceiptSimulation({
    expectedAmount: params.expectedAmount,
    currency: params.currency,
    expectedReference: params.expectedReference,
    paymentDate: params.paymentDate,
    donorName: params.donorName,
    paymentMethod: params.paymentMethod,
    originalFilename: params.originalFilename,
    isDuplicateReference: params.isDuplicateReference,
    awsConfig: params.awsConfig,
  });

  return {
    executionMode: 'simulation_mode',
    ocr,
    initialStatus: ocr.recommendedStatus,
  };
}

/**
 * Future-ready Amazon SES notification adapter.
 * In Demo Mode, returns 'in_app' so notifications persist locally without AWS SES errors.
 */
export async function sendTransactionalEmail(params: {
  toEmail: string;
  subject: string;
  textBody: string;
  awsConfig: AwsConfigPublic;
}): Promise<{ channel: 'in_app' | 'aws_ses_email' | 'both'; deliveredViaSes: boolean }> {
  if (!isAwsConfigured()) {
    return { channel: 'in_app', deliveredViaSes: false };
  }

  try {
    const dynamicImport = new Function('m', 'return import(m)') as (m: string) => Promise<any>;
    const sesModule = await dynamicImport('@aws-sdk/client-ses');
    const SESClient = sesModule.SESClient;
    const SendEmailCommand = sesModule.SendEmailCommand;

    const region = process.env.AWS_REGION?.trim() || params.awsConfig.region;
    const source = process.env.AWS_SES_SENDER?.trim() || params.awsConfig.sesSender;
    const ses = new SESClient({ region });

    await ses.send(
      new SendEmailCommand({
        Source: source,
        Destination: { ToAddresses: [params.toEmail] },
        Message: {
          Subject: { Data: params.subject, Charset: 'UTF-8' },
          Body: { Text: { Data: params.textBody, Charset: 'UTF-8' } },
        },
      })
    );

    return { channel: 'both', deliveredViaSes: true };
  } catch {
    return { channel: 'in_app', deliveredViaSes: false };
  }
}
