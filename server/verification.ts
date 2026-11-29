import type { AwsConfigPublic, VerificationStatus } from '../src/types/platform.ts';

export interface SimulatedOcrOutput {
  extractedAmount: number | null;
  extractedReference: string | null;
  extractedDate: string | null;
  ocrConfidence: number;
  rawExtractedText: string;
  ruleChecks: {
    amountMatches: boolean;
    referenceMatches: boolean;
    dateWithinTolerance: boolean;
    confidenceAboveThreshold: boolean;
    noDuplicateReference: boolean;
  };
  recommendedStatus: VerificationStatus;
  statusReason: string;
}

/**
 * Simulates the AWS S3 -> Python Lambda -> Amazon Textract pipeline when live
 * AWS credentials are not configured (Demo Mode).
 *
 * Supports all 4 primary verification outcomes:
 * - Pending: Clear receipt awaiting standard Accountant sign-off.
 * - Approved: All rules pass with auto-approval enabled (or explicit verified simulation hint).
 * - Rejected: Invalid, voided, or mismatched receipt flagged by validation rules.
 * - Requires Manual Review: Low OCR confidence, partial discrepancy, or duplicate reference.
 */
export function runSmartReceiptSimulation(params: {
  expectedAmount: number;
  currency: string;
  expectedReference: string;
  paymentDate: string;
  donorName: string;
  paymentMethod: string;
  originalFilename: string;
  isDuplicateReference: boolean;
  awsConfig: AwsConfigPublic;
}): SimulatedOcrOutput {
  const filenameLower = params.originalFilename.toLowerCase();

  // Deterministic realistic simulation scenarios triggered by filename hints or validation rules
  const isRejectHint =
    filenameLower.includes('reject') ||
    filenameLower.includes('invalid') ||
    filenameLower.includes('void') ||
    filenameLower.includes('fake');
  const isBlurryHint = filenameLower.includes('blur') || filenameLower.includes('unreadable');
  const isMismatchHint = filenameLower.includes('mismatch') || filenameLower.includes('diff');
  const isApproveHint = filenameLower.includes('approve') || filenameLower.includes('verified');

  let extractedAmount: number | null = params.expectedAmount;
  let extractedReference: string | null = params.expectedReference;
  let extractedDate: string | null = params.paymentDate;
  let ocrConfidence = 95.4;

  if (isRejectHint) {
    extractedAmount = 0;
    extractedReference = 'VOID-000000';
    ocrConfidence = 89.6;
  } else if (isBlurryHint) {
    extractedAmount = null;
    extractedReference = params.expectedReference.slice(0, 4) + '???';
    ocrConfidence = 58.2;
  } else if (isMismatchHint) {
    extractedAmount = Math.max(1, params.expectedAmount - 25);
    extractedReference = params.expectedReference + '-X';
    ocrConfidence = 81.5;
  } else if (params.isDuplicateReference) {
    ocrConfidence = 94.1;
  } else if (isApproveHint) {
    ocrConfidence = 98.2;
  }

  const amountMatches = extractedAmount !== null && Math.abs(extractedAmount - params.expectedAmount) < 0.01;
  const referenceMatches =
    extractedReference !== null &&
    extractedReference.trim().toUpperCase() === params.expectedReference.trim().toUpperCase();
  const dateWithinTolerance = extractedDate !== null && extractedDate === params.paymentDate;
  const confidenceAboveThreshold = ocrConfidence >= params.awsConfig.confidenceThreshold;
  const noDuplicateReference = !params.isDuplicateReference;

  const rawExtractedText = [
    `[DEMO SIMULATION OCR OUTPUT — LOCAL VAULT / NO LIVE AWS REQUIRED]`,
    `BANK / CHANNEL: ${params.paymentMethod}`,
    `BENEFICIARY: AL-BARAKA ORPHAN CARE CITY`,
    `SENDER: ${params.donorName}`,
    `TRANSFER REF: ${extractedReference ?? 'UNREADABLE'}`,
    `AMOUNT: ${extractedAmount !== null ? `${extractedAmount.toFixed(2)} ${params.currency}` : 'UNREADABLE'}`,
    `VALUE DATE: ${extractedDate ?? 'UNREADABLE'}`,
    `DOCUMENT: ${params.originalFilename}`,
    isRejectHint ? `STATUS FLAG: VOIDED OR INVALID RECEIPT DETECTED` : `STATUS FLAG: PARSED`,
  ].join('\n');

  let recommendedStatus: VerificationStatus = 'Pending';
  let statusReason = 'تم استلام الإيصال بنجاح وبانتظار مراجعة المحاسب (Demo Mode).';

  if (isRejectHint) {
    recommendedStatus = 'Rejected';
    statusReason =
      'تم رفض الإيصال تلقائيًا في وضع المحاكاة: المرجع غير صالح أو ملغى ولا يطابق الحوالة.';
  } else if (!noDuplicateReference) {
    recommendedStatus = 'Requires Manual Review';
    statusReason = 'تم رصد تكرار محتمل للرقم المرجعي - يتطلب تدقيق المحاسب يدويًا.';
  } else if (isBlurryHint || isMismatchHint || ocrConfidence < 65 || !amountMatches || !referenceMatches || !confidenceAboveThreshold) {
    recommendedStatus = 'Requires Manual Review';
    statusReason = 'تباين في البيانات المستخرجة أو انخفاض دقة OCR - يتطلب مراجعة يدوية.';
  } else if (
    (params.awsConfig.allowAutoApproval || isApproveHint) &&
    amountMatches &&
    (!params.awsConfig.requireReferenceMatch || referenceMatches) &&
    dateWithinTolerance &&
    confidenceAboveThreshold
  ) {
    recommendedStatus = 'Approved';
    statusReason = 'تطابقت كافة قواعد التحقق (المبلغ، المرجع، التاريخ، نسبة الثقة) وتم الاعتماد.';
  } else {
    recommendedStatus = 'Pending';
    statusReason = 'اكتمل التحليل المبدئي للإيصال وهو بانتظار قرار المحاسب.';
  }

  return {
    extractedAmount,
    extractedReference,
    extractedDate,
    ocrConfidence,
    rawExtractedText,
    ruleChecks: {
      amountMatches,
      referenceMatches,
      dateWithinTolerance,
      confidenceAboveThreshold,
      noDuplicateReference,
    },
    recommendedStatus,
    statusReason,
  };
}
