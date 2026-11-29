<?php
declare(strict_types=1);

use App\Controllers\AuthController;
use App\Controllers\BeneficiaryController;
use App\Controllers\DashboardController;
use App\Controllers\DocumentController;
use App\Controllers\DonationController;
use App\Controllers\FamilyController;
use App\Controllers\InitiativeController;
use App\Controllers\OperationsController;
use App\Controllers\PaymentController;
use App\Controllers\PublicController;
use App\Controllers\ReportController;
use App\Controllers\UserController;
use App\Core\Router;
use App\Middleware\AuthMiddleware;
use App\Middleware\RoleMiddleware;

return static function (Router $router): void {
    // Public Website Routes
    $router->get('/', [PublicController::class, 'home']);
    $router->get('/about', [PublicController::class, 'about']);
    $router->get('/initiatives', [PublicController::class, 'initiatives']);
    $router->get('/sponsorship', [PublicController::class, 'sponsorship']);
    $router->get('/programs', [PublicController::class, 'programs']);
    $router->get('/news', [PublicController::class, 'news']);
    $router->get('/volunteer', [PublicController::class, 'volunteer']);
    $router->post('/volunteer', [PublicController::class, 'submitVolunteer']);
    $router->get('/contact', [PublicController::class, 'contact']);
    $router->post('/contact', [PublicController::class, 'submitContact']);
    $router->get('/lang/{lang}', [PublicController::class, 'switchLang']);
    $router->post('/api/public/assistant', [PublicController::class, 'smartAssistant']);

    // Donation Checkout & Confirmation
    $router->get('/donate', [DonationController::class, 'showCheckout']);
    $router->post('/donate', [DonationController::class, 'submitCheckout']);
    $router->get('/donate/confirmation', [DonationController::class, 'confirmation']);

    // Authentication & Self-Service Portal
    $router->get('/login', [AuthController::class, 'showLogin']);
    $router->post('/login', [AuthController::class, 'login']);
    $router->post('/bootstrap-admin', [AuthController::class, 'bootstrapAdmin']);
    $router->get('/register', [AuthController::class, 'showRegister']);
    $router->post('/register', [AuthController::class, 'register']);
    $router->get('/forgot-password', [AuthController::class, 'showForgotPassword']);
    $router->post('/forgot-password', [AuthController::class, 'requestReset']);
    $router->post('/reset-password', [AuthController::class, 'resetPassword']);
    $router->post('/logout', [AuthController::class, 'logout'], [AuthMiddleware::requireAuth()]);

    $router->get('/portal', [AuthController::class, 'portal'], [AuthMiddleware::requireAuth()]);
    $router->post('/portal/profile', [AuthController::class, 'updateProfile'], [AuthMiddleware::requireAuth()]);
    $router->post('/portal/guardian-requests', [FamilyController::class, 'submitSelfGuardianRequest'], [RoleMiddleware::requirePermission('guardian:requests')]);
    $router->post('/notifications/{id}/read', [AuthController::class, 'markNotificationRead'], [AuthMiddleware::requireAuth()]);
    $router->post('/notifications/read-all', [AuthController::class, 'markAllNotificationsRead'], [AuthMiddleware::requireAuth()]);

    // Authenticated Private Receipt Stream (strict permission or donor owner)
    $router->get('/receipts/{documentId}', [PaymentController::class, 'downloadReceipt'], [AuthMiddleware::requireAuth()]);

    // Staff & Management Dashboard Routes
    $router->get('/admin', [DashboardController::class, 'index'], [RoleMiddleware::requirePermission('dashboard:view')]);

    // Users & Camps
    $router->get('/admin/users', [UserController::class, 'index'], [RoleMiddleware::requirePermission('users:read')]);
    $router->post('/admin/users', [UserController::class, 'store'], [RoleMiddleware::requirePermission('users:write')]);
    $router->post('/admin/users/{id}', [UserController::class, 'update'], [RoleMiddleware::requirePermission('users:write')]);
    $router->get('/admin/camps', [UserController::class, 'camps'], [RoleMiddleware::requirePermission('camps:read')]);
    $router->post('/admin/camps', [UserController::class, 'storeCamp'], [RoleMiddleware::requirePermission('camps:write')]);
    $router->post('/admin/camp-activities', [UserController::class, 'storeCampActivity'], [RoleMiddleware::requirePermission('camp_activities:write')]);

    // Beneficiaries, Families, Guardians & Private Documents
    $router->get('/admin/beneficiaries', [BeneficiaryController::class, 'index'], [RoleMiddleware::requirePermission('beneficiaries:read')]);
    $router->post('/admin/beneficiaries', [BeneficiaryController::class, 'store'], [RoleMiddleware::requirePermission('beneficiaries:write')]);
    $router->post('/admin/beneficiaries/{id}', [BeneficiaryController::class, 'update'], [RoleMiddleware::requirePermission('beneficiaries:write')]);
    $router->post('/admin/beneficiaries/{id}/archive', [BeneficiaryController::class, 'archive'], [RoleMiddleware::requirePermission('beneficiaries:write')]);
    $router->post('/admin/beneficiaries/{id}/restore', [BeneficiaryController::class, 'restore'], [RoleMiddleware::requirePermission('beneficiaries:write')]);

    $router->get('/admin/families', [FamilyController::class, 'families'], [RoleMiddleware::requirePermission('families:read')]);
    $router->post('/admin/families', [FamilyController::class, 'storeFamily'], [RoleMiddleware::requirePermission('families:write')]);
    $router->post('/admin/families/{id}', [FamilyController::class, 'updateFamily'], [RoleMiddleware::requirePermission('families:write')]);
    $router->post('/admin/families/{id}/archive', [FamilyController::class, 'archiveFamily'], [RoleMiddleware::requirePermission('families:write')]);
    $router->post('/admin/families/{id}/restore', [FamilyController::class, 'restoreFamily'], [RoleMiddleware::requirePermission('families:write')]);
    $router->post('/admin/families/{id}/members', [FamilyController::class, 'addMember'], [RoleMiddleware::requirePermission('families:write')]);
    $router->post('/admin/families/{id}/members/{memberId}', [FamilyController::class, 'updateMember'], [RoleMiddleware::requirePermission('families:write')]);
    $router->post('/admin/families/{id}/members/{memberId}/remove', [FamilyController::class, 'removeMember'], [RoleMiddleware::requirePermission('families:write')]);

    $router->get('/admin/guardians', [FamilyController::class, 'guardians'], [RoleMiddleware::requirePermission('guardians:read')]);
    $router->post('/admin/guardians', [FamilyController::class, 'storeGuardian'], [RoleMiddleware::requirePermission('guardians:write')]);
    $router->post('/admin/guardians/{id}', [FamilyController::class, 'updateGuardian'], [RoleMiddleware::requirePermission('guardians:write')]);
    $router->post('/admin/guardians/{id}/archive', [FamilyController::class, 'archiveGuardian'], [RoleMiddleware::requirePermission('guardians:write')]);
    $router->post('/admin/guardians/{id}/restore', [FamilyController::class, 'restoreGuardian'], [RoleMiddleware::requirePermission('guardians:write')]);
    $router->get('/admin/guardian-requests', [FamilyController::class, 'guardianRequests'], [RoleMiddleware::requirePermission('guardian_requests:manage')]);
    $router->post('/admin/guardian-requests/{id}', [FamilyController::class, 'reviewGuardianRequest'], [RoleMiddleware::requirePermission('guardian_requests:manage')]);

    $router->post('/admin/documents', [DocumentController::class, 'upload'], [RoleMiddleware::requireAnyPermission(['families:write', 'beneficiaries:write'])]);
    $router->get('/admin/documents/{id}/download', [DocumentController::class, 'download'], [RoleMiddleware::requireAnyPermission(['families:read', 'beneficiaries:read'])]);

    // Initiatives, Sponsorships, Employees
    $router->get('/admin/initiatives', [InitiativeController::class, 'index'], [RoleMiddleware::requirePermission('initiatives:read')]);
    $router->post('/admin/initiatives', [InitiativeController::class, 'store'], [RoleMiddleware::requirePermission('initiatives:write')]);
    $router->post('/admin/initiatives/{id}', [InitiativeController::class, 'update'], [RoleMiddleware::requirePermission('initiatives:write')]);

    $router->get('/admin/sponsorships', [InitiativeController::class, 'sponsorships'], [RoleMiddleware::requirePermission('sponsorships:read')]);
    $router->post('/admin/sponsorships', [InitiativeController::class, 'storeSponsorship'], [RoleMiddleware::requirePermission('sponsorships:write')]);
    $router->post('/admin/sponsorships/{id}/payments', [InitiativeController::class, 'recordSponsorshipPayment'], [RoleMiddleware::requirePermission('sponsorships:payments')]);

    $router->get('/admin/employees', [InitiativeController::class, 'employees'], [RoleMiddleware::requirePermission('employees:read')]);
    $router->post('/admin/employees', [InitiativeController::class, 'storeEmployee'], [RoleMiddleware::requireAnyPermission(['employees:write', 'employees:camp_write'])]);

    // Donations & Payment Verification
    $router->get('/admin/donations', [DonationController::class, 'adminIndex'], [RoleMiddleware::requireAnyPermission(['donations:read', 'donations:read_scoped'])]);
    $router->get('/admin/verifications', [PaymentController::class, 'index'], [RoleMiddleware::requirePermission('verifications:read')]);
    $router->post('/admin/verifications/{id}/decide', [PaymentController::class, 'decide'], [RoleMiddleware::requirePermission('verifications:write')]);
    $router->post('/admin/verifications/{id}/reprocess', [PaymentController::class, 'reprocess'], [RoleMiddleware::requirePermission('verifications:write')]);

    // Reports & CSV Exports
    $router->get('/admin/reports', [ReportController::class, 'index'], [RoleMiddleware::requirePermission('reports:view')]);
    $router->get('/admin/reports/export/{type}', [ReportController::class, 'exportCsv'], [RoleMiddleware::requirePermission('reports:view')]);

    // News, Volunteers, Contacts, Audit, Settings
    $router->get('/admin/news', [OperationsController::class, 'news'], [RoleMiddleware::requirePermission('news:write')]);
    $router->post('/admin/news', [OperationsController::class, 'storeNews'], [RoleMiddleware::requirePermission('news:write')]);

    $router->get('/admin/volunteers', [OperationsController::class, 'volunteers'], [RoleMiddleware::requirePermission('volunteers:read')]);
    $router->post('/admin/volunteers/{id}/status', [OperationsController::class, 'updateVolunteerStatus'], [RoleMiddleware::requirePermission('volunteers:write')]);

    $router->get('/admin/contacts', [OperationsController::class, 'contacts'], [RoleMiddleware::requirePermission('contacts:read')]);
    $router->post('/admin/contacts/{id}/reply', [OperationsController::class, 'replyContact'], [RoleMiddleware::requirePermission('contacts:write')]);

    $router->get('/admin/audit', [OperationsController::class, 'audit'], [RoleMiddleware::requirePermission('audit:read')]);
    $router->get('/admin/settings', [OperationsController::class, 'settings'], [RoleMiddleware::requirePermission('settings:manage')]);
    $router->post('/admin/settings', [OperationsController::class, 'updateSettings'], [RoleMiddleware::requirePermission('settings:manage')]);
};
