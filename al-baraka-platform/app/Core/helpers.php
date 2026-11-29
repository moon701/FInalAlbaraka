<?php
declare(strict_types=1);

use App\Core\Csrf;

/**
 * Global view and template helpers — pure PHP 8+, XSS-safe by default.
 */

if (!function_exists('e')) {
    function e(string|int|float|null $value): string
    {
        return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}

if (!function_exists('route_url')) {
    function route_url(string $path = '/'): string
    {
        $base = rtrim((string) ($GLOBALS['appConfig']['base_path'] ?? ''), '/');
        $clean = '/' . ltrim($path, '/');
        return $base . ($clean === '/' ? '/' : $clean);
    }
}

if (!function_exists('asset_url')) {
    function asset_url(string $path): string
    {
        $clean = ltrim($path, '/');
        // Normalize legacy paths from imported records
        if (str_starts_with($clean, 'src/')) {
            $clean = substr($clean, 4);
        }
        return route_url($clean);
    }
}

if (!function_exists('csrf_field')) {
    function csrf_field(): string
    {
        return Csrf::field();
    }
}

if (!function_exists('method_field')) {
    function method_field(string $method): string
    {
        return '<input type="hidden" name="_method" value="' . e(strtoupper($method)) . '">';
    }
}

if (!function_exists('t')) {
    function t(string $lang, string $ar, string $en): string
    {
        return $lang === 'en' ? $en : $ar;
    }
}

if (!function_exists('role_label')) {
    function role_label(string $slug, string $lang = 'ar'): string
    {
        $map = [
            'super_admin' => ['المدير العام', 'General Manager'],
            'initiative_manager' => ['مدير المبادرات', 'Initiative Manager'],
            'camp_manager' => ['مدير المخيم', 'Camp Manager'],
            'accountant' => ['المحاسب المالي', 'Accountant'],
            'data_entry' => ['مدخل البيانات', 'Data Entry Operator'],
            'guardian' => ['ولي الأمر / الوصي', 'Guardian'],
            'donor' => ['متبرع', 'Donor'],
            'sponsor' => ['كفيل يتيم', 'Sponsor'],
            'volunteer' => ['متطوع', 'Volunteer'],
        ];
        $pair = $map[$slug] ?? [$slug, $slug];
        return $lang === 'en' ? $pair[1] : $pair[0];
    }
}

if (!function_exists('status_label')) {
    function status_label(string $status, string $lang = 'ar'): string
    {
        $map = [
            'active' => ['نشط', 'Active'],
            'inactive' => ['غير نشط', 'Inactive'],
            'suspended' => ['موقوف', 'Suspended'],
            'archived' => ['مؤرشف', 'Archived'],
            'completed' => ['مكتمل', 'Completed'],
            'upcoming' => ['قادم', 'Upcoming'],
            'paused' => ['متوقف مؤقتًا', 'Paused'],
            'planned' => ['مخطط', 'Planned'],
            'available' => ['متاح للكفالة', 'Available'],
            'pending' => ['قيد الانتظار', 'Pending'],
            'Pending' => ['قيد الانتظار', 'Pending'],
            'Processing' => ['قيد المعالجة', 'Processing'],
            'Approved' => ['معتمد', 'Approved'],
            'approved' => ['مقبول', 'Approved'],
            'Rejected' => ['مرفوض', 'Rejected'],
            'rejected' => ['مرفوض', 'Rejected'],
            'Requires Manual Review' => ['يتطلب مراجعة يدوية', 'Requires Manual Review'],
            'waitlisted' => ['قائمة الانتظار', 'Waitlisted'],
            'assigned' => ['مكلف', 'Assigned'],
            'sponsored' => ['مكفول', 'Sponsored'],
            'graduated' => ['متخرج', 'Graduated'],
            'critical' => ['حرج جدًا', 'Critical'],
            'high_need' => ['احتياج عالٍ', 'High Need'],
            'stable' => ['مستقر', 'Stable'],
            'supported' => ['مدعوم', 'Supported'],
            'new' => ['جديد', 'New'],
            'in_progress' => ['قيد المتابعة', 'In Progress'],
            'in_review' => ['قيد المراجعة', 'In Review'],
            'resolved' => ['تم الحل', 'Resolved'],
            'paid' => ['مدفوع', 'Paid'],
            'overdue' => ['متأخر', 'Overdue'],
            'published' => ['منشور', 'Published'],
            'draft' => ['مسودة', 'Draft'],
            'on_leave' => ['في إجازة', 'On Leave'],
            'terminated' => ['منتهي الخدمة', 'Terminated'],
        ];
        $pair = $map[$status] ?? [$status, $status];
        return $lang === 'en' ? $pair[1] : $pair[0];
    }
}

if (!function_exists('status_badge_class')) {
    function status_badge_class(string $status): string
    {
        return match ($status) {
            'Approved', 'approved', 'active', 'paid', 'published', 'resolved', 'completed', 'supported' => 'badge-success',
            'Rejected', 'rejected', 'critical', 'suspended', 'terminated', 'overdue' => 'badge-danger',
            'Requires Manual Review', 'high_need', 'in_progress', 'in_review', 'pending_review', 'on_leave', 'paused', 'waitlisted' => 'badge-warning',
            'available', 'sponsored', 'assigned', 'planned', 'upcoming', 'Processing' => 'badge-info',
            default => 'badge-neutral',
        };
    }
}

if (!function_exists('money_fmt')) {
    function money_fmt(float|int|string $amount, string $currency = 'USD'): string
    {
        $val = number_format((float) $amount, 2);
        return $currency . ' ' . $val;
    }
}
