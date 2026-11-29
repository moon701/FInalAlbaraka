<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Models\Beneficiary;
use App\Models\Donation;
use App\Models\Family;
use App\Models\Initiative;
use App\Models\Sponsorship;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\PermissionService;
use App\Services\ReportService;

final class ReportController extends Controller
{
    public function index(): void
    {
        $user = AuthService::currentUser();
        $summary = (new ReportService())->getScopedSummary($user);
        $this->view('admin/reports', compact('summary'), 'dashboard');
    }

    public function exportCsv(array $params): void
    {
        $user = AuthService::currentUser();
        $role = (string) ($user['role_slug'] ?? '');
        $type = (string) ($params['type'] ?? 'beneficiaries');
        $exporter = new ReportService();

        if ($type === 'beneficiaries' && PermissionService::can($user, 'beneficiaries:read')) {
            $scope = $role === 'camp_manager' ? PermissionService::assignedCampIds((int) $user['id']) : null;
            $rows = (new Beneficiary())->search(null, $scope);
            AuditService::log($user, 'REPORT_EXPORTED', 'report', 'beneficiaries', 'CSV export (' . count($rows) . ' rows)');
            $exporter->exportCsv('albaraka_beneficiaries.csv', ['Code', 'Full Name', 'National ID', 'Gender', 'Education', 'Status', 'Location'], array_map(
                static fn ($r) => [$r['beneficiary_code'], $r['full_name'], $r['national_id'], $r['gender'], $r['educational_level'], $r['status'], $r['general_location']],
                $rows
            ));
        }

        if ($type === 'families' && PermissionService::can($user, 'families:read')) {
            $scope = $role === 'camp_manager' ? PermissionService::assignedCampIds((int) $user['id']) : null;
            $rows = (new Family())->allScoped($scope);
            AuditService::log($user, 'REPORT_EXPORTED', 'report', 'families', 'CSV export');
            $exporter->exportCsv('albaraka_families.csv', ['Code', 'Head Name', 'Size', 'Children', 'Status', 'Location'], array_map(
                static fn ($r) => [$r['family_code'], $r['head_name'], $r['family_size'], $r['children_count'], $r['humanitarian_status'], $r['general_location']],
                $rows
            ));
        }

        if ($type === 'donations' && (PermissionService::can($user, 'donations:read') || PermissionService::can($user, 'donations:read_scoped'))) {
            $scope = $role === 'initiative_manager' ? PermissionService::assignedInitiativeIds((int) $user['id']) : null;
            $rows = (new Donation())->allScoped($scope);
            AuditService::log($user, 'REPORT_EXPORTED', 'report', 'donations', 'CSV export');
            $exporter->exportCsv('albaraka_donations.csv', ['Reference', 'Donor', 'Email', 'Initiative', 'Amount', 'Currency', 'Tx Ref', 'Date', 'Verification Status'], array_map(
                static fn ($r) => [$r['reference_number'], $r['donor_name'], $r['donor_email'], $r['initiative_title_en'], $r['amount'], $r['currency'], $r['transaction_reference'], $r['payment_date'], $r['verification_status']],
                $rows
            ));
        }

        if ($type === 'initiatives' && PermissionService::can($user, 'initiatives:read')) {
            $scope = $role === 'initiative_manager' ? PermissionService::assignedInitiativeIds((int) $user['id']) : null;
            $rows = (new Initiative())->allScoped($scope);
            AuditService::log($user, 'REPORT_EXPORTED', 'report', 'initiatives', 'CSV export');
            $exporter->exportCsv('albaraka_initiatives.csv', ['Title EN', 'Title AR', 'Target', 'Collected', 'Beneficiaries Reached', 'Status'], array_map(
                static fn ($r) => [$r['title_en'], $r['title_ar'], $r['target_amount'], $r['collected_amount'], $r['beneficiaries_reached'], $r['status']],
                $rows
            ));
        }

        if ($type === 'sponsorships' && PermissionService::can($user, 'sponsorships:read')) {
            $rows = (new Sponsorship())->allAdmin();
            AuditService::log($user, 'REPORT_EXPORTED', 'report', 'sponsorships', 'CSV export');
            $exporter->exportCsv('albaraka_sponsorships.csv', ['Case Code', 'Type', 'Monthly Amount', 'Currency', 'Status'], array_map(
                static fn ($r) => [$r['case_code'], $r['sponsorship_type'], $r['monthly_amount'], $r['currency'], $r['status']],
                $rows
            ));
        }

        http_response_code(403);
        echo 'Forbidden or unsupported report type.';
        exit;
    }
}
