<?php
declare(strict_types=1);

namespace App\Services;

/**
 * Validates and securely stores uploaded receipts and private documents in non-webroot storage (/storage/*).
 */
final class FileUploadService
{
    private const EXT_MIME_MAP = [
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'png' => 'image/png',
        'pdf' => 'application/pdf',
    ];

    public function storeReceipt(array $file): array
    {
        return $this->storePrivateFile($file, 'receipts', 'receipt');
    }

    public function storePrivateDocument(array $file): array
    {
        return $this->storePrivateFile($file, 'documents', 'document');
    }

    public function resolveSafeReceiptPath(string $storageKey): ?string
    {
        return $this->resolveSafePath($storageKey, 'receipts');
    }

    public function resolveSafeDocumentPath(string $storageKey): ?string
    {
        return $this->resolveSafePath($storageKey, 'documents');
    }

    public function deleteStoredFile(string $storageKey, string $pathKey = 'documents'): void
    {
        $path = $this->resolveSafePath($storageKey, $pathKey);
        if ($path !== null && is_file($path)) {
            @unlink($path);
        }
    }

    private function storePrivateFile(array $file, string $pathKey, string $fallbackBaseName): array
    {
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            return ['ok' => false, 'error' => 'missing_or_upload_error'];
        }

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            return ['ok' => false, 'error' => 'invalid_upload_source'];
        }

        $uploadsCfg = $GLOBALS['appConfig']['uploads'];
        $maxBytes = (int) ($uploadsCfg['max_bytes'] ?? 8388608);
        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > $maxBytes) {
            return ['ok' => false, 'error' => 'file_too_large'];
        }

        $origName = basename((string) ($file['name'] ?? $fallbackBaseName));
        $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
        if (!in_array($ext, $uploadsCfg['allowed_extensions'] ?? ['jpg', 'jpeg', 'png', 'pdf'], true)) {
            return ['ok' => false, 'error' => 'invalid_extension'];
        }

        // Magic-byte MIME verification using finfo
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = $finfo ? (string) finfo_file($finfo, $tmpPath) : '';
        if ($finfo) {
            finfo_close($finfo);
        }
        if (!in_array($mime, $uploadsCfg['allowed_mimes'] ?? ['image/jpeg', 'image/png', 'application/pdf'], true)) {
            return ['ok' => false, 'error' => 'invalid_mime'];
        }

        // Enforce consistency between extension and detected magic-byte MIME
        if (isset(self::EXT_MIME_MAP[$ext]) && self::EXT_MIME_MAP[$ext] !== $mime) {
            return ['ok' => false, 'error' => 'mime_extension_mismatch'];
        }

        $targetDir = (string) ($GLOBALS['appConfig']['paths'][$pathKey] ?? '');
        if ($targetDir === '') {
            return ['ok' => false, 'error' => 'storage_write_failed'];
        }
        if (!is_dir($targetDir) && !mkdir($targetDir, 0750, true) && !is_dir($targetDir)) {
            return ['ok' => false, 'error' => 'storage_write_failed'];
        }

        $storageKey = date('Ymd_His') . '_' . bin2hex(random_bytes(8)) . '.' . $ext;
        $targetPath = $targetDir . DIRECTORY_SEPARATOR . $storageKey;

        if (!move_uploaded_file($tmpPath, $targetPath)) {
            return ['ok' => false, 'error' => 'storage_write_failed'];
        }

        return [
            'ok' => true,
            'original_filename' => $origName,
            'mime_type' => $mime,
            'file_size_bytes' => $size,
            'storage_provider' => 'local_private',
            'storage_key' => $storageKey,
            'checksum_sha256' => hash_file('sha256', $targetPath) ?: null,
        ];
    }

    private function resolveSafePath(string $storageKey, string $pathKey): ?string
    {
        $safeName = basename($storageKey);
        if ($safeName === '' || $safeName !== $storageKey || str_contains($safeName, '..')) {
            return null;
        }
        $configuredDir = (string) ($GLOBALS['appConfig']['paths'][$pathKey] ?? '');
        if ($configuredDir === '') {
            return null;
        }
        $baseDir = realpath($configuredDir);
        if ($baseDir === false) {
            return null;
        }
        $candidate = realpath($baseDir . DIRECTORY_SEPARATOR . $safeName);
        if ($candidate === false || !str_starts_with($candidate, $baseDir . DIRECTORY_SEPARATOR)) {
            return null;
        }
        return is_file($candidate) ? $candidate : null;
    }
}
