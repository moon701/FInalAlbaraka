<?php
declare(strict_types=1);

namespace App\Services;

/**
 * Contract for modular receipt OCR / verification engines (Demo Local Engine or future AWS Textract).
 */
interface VerificationEngineInterface
{
    public function analyzeReceipt(array $donation, array $document, array $rulesConfig): array;
}
