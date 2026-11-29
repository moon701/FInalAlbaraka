<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;

/**
 * Generates role-scoped reporting datasets and UTF-8 CSV exports for Excel / Arabic compatibility.
 */
final class ReportService
{
    public function getScopedSummary(array $user): array
    {
        $pdo = Database::getConnection();
        $role = (string) ($user['role_slug'] ?? '');
        $campIds = PermissionService::assignedCampIds((int) $user['id']);
        $initIds = PermissionService::assignedInitiativeIds((int) $user['id']);

        $summary = [
            'role' => $role,
            'beneficiaries_total' => 0,
            'families_total' => 0,
            'guardians_total' => 0,
            'camps_total' => 0,
            'initiatives_total' => 0,
            'sponsorships_active' => 0,
            'donations_approved_total' => 0.0,
            'donations_pending_count' => 0,
            'volunteers_approved_count' => 0,
        ];

        if ($role === 'camp_manager') {
            if (!empty($campIds)) {
                $in = implode(',', array_map('intval', $campIds));
                $summary['camps_total'] = count($campIds);
                $summary['beneficiaries_total'] = (int) $pdo->query("SELECT COUNT(*) FROM beneficiaries WHERE camp_id IN ($in) AND status != 'archived'")->fetchColumn();
                $summary['families_total'] = (int) $pdo->query("SELECT COUNT(*) FROM families WHERE camp_id IN ($in) AND archived = 0")->fetchColumn();
                $summary['guardians_total'] = (int) $pdo->query("SELECT COUNT(*) FROM guardians WHERE camp_id IN ($in) AND status != 'archived'")->fetchColumn();
            }
            return $summary;
        }

        if ($role === 'initiative_manager') {
            if (!empty($initIds)) {
                $in = implode(',', array_map('intval', $initIds));
                $summary['initiatives_total'] = count($initIds);
                $summary['donations_approved_total'] = (float) $pdo->query("SELECT COALESCE(SUM(amount),0) FROM donations WHERE initiative_id IN ($in) AND verification_status = 'Approved'")->fetchColumn();
                $summary['donations_pending_count'] = (int) $pdo->query("SELECT COUNT(*) FROM donations WHERE initiative_id IN ($in) AND verification_status IN ('Pending','Requires Manual Review','Processing')")->fetchColumn();
            }
            $summary['volunteers_approved_count'] = (int) $pdo->query("SELECT COUNT(*) FROM volunteer_applications WHERE status = 'approved'")->fetchColumn();
            return $summary;
        }

        $summary['beneficiaries_total'] = (int) $pdo->query("SELECT COUNT(*) FROM beneficiaries WHERE status != 'archived'")->fetchColumn();
        $summary['families_total'] = (int) $pdo->query("SELECT COUNT(*) FROM families WHERE archived = 0")->fetchColumn();
        $summary['guardians_total'] = (int) $pdo->query("SELECT COUNT(*) FROM guardians WHERE status != 'archived'")->fetchColumn();
        $summary['camps_total'] = (int) $pdo->query("SELECT COUNT(*) FROM camps WHERE status = 'active'")->fetchColumn();
        $summary['initiatives_total'] = (int) $pdo->query("SELECT COUNT(*) FROM initiatives WHERE status != 'archived'")->fetchColumn();
        $summary['sponsorships_active'] = (int) $pdo->query("SELECT COUNT(*) FROM sponsorships WHERE status = 'active'")->fetchColumn();
        $summary['donations_approved_total'] = (float) $pdo->query("SELECT COALESCE(SUM(amount),0) FROM donations WHERE verification_status = 'Approved'")->fetchColumn();
        $summary['donations_pending_count'] = (int) $pdo->query("SELECT COUNT(*) FROM donations WHERE verification_status IN ('Pending','Requires Manual Review','Processing')")->fetchColumn();
        $summary['volunteers_approved_count'] = (int) $pdo->query("SELECT COUNT(*) FROM volunteer_applications WHERE status = 'approved'")->fetchColumn();

        return $summary;
    }

    public function exportCsv(string $filename, array $headers, array $rows): never
    {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . preg_replace('/[^a-zA-Z0-9_.-]/', '_', $filename) . '"');
        $out = fopen('php://output', 'w');
        // UTF-8 BOM for seamless Arabic rendering in Microsoft Excel on Windows
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, array_map([$this, 'sanitizeCsvCell'], $headers));
        foreach ($rows as $row) {
            fputcsv($out, array_map([$this, 'sanitizeCsvCell'], $row));
        }
        fclose($out);
        exit;
    }

    private function sanitizeCsvCell(mixed $value): string
    {
        if (is_bool($value)) {
            return $value ? '1' : '0';
        }
        if (is_int($value) || is_float($value)) {
            return is_finite((float) $value) ? (string) $value : '';
        }
        $str = (string) ($value ?? '');
        if ($str === '') {
            return '';
        }
        if (preg_match('/^-(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/', $str) === 1) {
            return $str;
        }
        $unicodeMatch = @preg_match('/^(?:[\x00-\x20]|\p{Z}|\p{Cf})*[=+\-@]|^(?:[\x00-\x20]|\p{Z}|\p{Cf})*[\t\r]/u', $str);
        if ($unicodeMatch === 1) {
            return "'" . $str;
        }
        if ($unicodeMatch === false && preg_match('/^[\x00-\x20]*[=+\-@]|^[\t\r]/', $str) === 1) {
            return "'" . $str;
        }
        return $str;
    }
}
