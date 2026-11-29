<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Models\AuditLog;
use App\Models\Beneficiary;
use App\Models\Donation;
use App\Models\Initiative;
use App\Models\PaymentVerification;
use App\Services\AuthService;
use App\Services\PermissionService;
use App\Services\ReportService;

final class DashboardController extends Controller
{
    public function index(): void
    {
        $user = AuthService::currentUser();
        $role = (string) ($user['role_slug'] ?? '');
        if ($role === 'guardian') {
            $this->redirect('/portal');
        }

        $reportService = new ReportService();
        $metrics = $reportService->getScopedSummary($user);

        $recentDonations = [];
        if (PermissionService::can($user, 'donations:read') || PermissionService::can($user, 'donations:read_scoped')) {
            $initScope = $role === 'initiative_manager' ? PermissionService::assignedInitiativeIds((int) $user['id']) : null;
            $recentDonations = array_slice((new Donation())->allScoped($initScope), 0, 5);
        }

        $pendingVerifications = [];
        if (PermissionService::can($user, 'verifications:read')) {
            $pendingVerifications = array_slice((new PaymentVerification())->allWithDetails('Requires Manual Review'), 0, 5);
        }

        $recentBeneficiaries = [];
        if (PermissionService::can($user, 'beneficiaries:read')) {
            $campScope = $role === 'camp_manager' ? PermissionService::assignedCampIds((int) $user['id']) : null;
            $recentBeneficiaries = array_slice((new Beneficiary())->search(null, $campScope), 0, 5);
        }

        $recentInitiatives = [];
        if (PermissionService::can($user, 'initiatives:read')) {
            $initScope = $role === 'initiative_manager' ? PermissionService::assignedInitiativeIds((int) $user['id']) : null;
            $recentInitiatives = array_slice((new Initiative())->allScoped($initScope), 0, 5);
        }

        $recentAudit = [];
        if (PermissionService::can($user, 'audit:read')) {
            $recentAudit = (new AuditLog())->recent(8);
        }

        $this->view('admin/overview', compact(
            'metrics',
            'recentDonations',
            'pendingVerifications',
            'recentBeneficiaries',
            'recentInitiatives',
            'recentAudit'
        ), 'dashboard');
    }
}
