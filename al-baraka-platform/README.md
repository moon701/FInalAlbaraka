# Al-Baraka Orphan Care City — Pure PHP 8+ OOP & MySQL 8+ Edition (Windows XAMPP)

A complete, modular, production-structured migration of the **Al-Baraka Humanitarian Management Platform** built exclusively with:
- **HTML5** (semantic bilingual Arabic RTL / English LTR templates)
- **CSS3** (custom responsive design system, no build tools)
- **Vanilla JavaScript (ES6+)** (zero frontend frameworks)
- **PHP 8+ with Object-Oriented Programming (MVC)** (zero Node.js, Express, or external PHP frameworks)
- **MySQL 8+ / PDO** (normalized 31-table InnoDB schema with foreign keys and prepared statements)

---

## Folder Architecture

```text
al-baraka-platform/
├── app/
│   ├── Controllers/     # 11 OOP Controllers (Public, Auth, Donation, Payment, User, Beneficiary, Family, Initiative, Report, Operations, Dashboard)
│   ├── Core/            # Autoloader, Database (PDO), Router, Controller, Csrf, Validator, RateLimiter, SecurityHeaders, helpers.php
│   ├── Middleware/      # AuthMiddleware, RoleMiddleware
│   ├── Models/          # 16 OOP PDO Models (BaseModel + domain repositories)
│   └── Services/        # AuthService, PermissionService, PaymentVerificationService, FileUploadService, AuditService, NotificationService, ReportService
├── config/
│   ├── app.php          # Session, timezone, upload rules, base_path detection, optional AWS variables
│   └── database.php     # Single-file MySQL 8 PDO connection config
├── database/
│   ├── schema.sql       # Full normalized MySQL 8 schema (31 tables)
│   └── seeders.sql      # Migrated roles, permissions, camps, families, beneficiaries, initiatives, sponsorships, donations, verifications
├── public/
│   ├── index.php        # Front controller
│   ├── .htaccess        # Clean URL routing
│   └── assets/          # CSS3, Vanilla JS, and image assets
├── resources/views/     # HTML5 views (layouts, public, auth, admin, errors)
├── routes/web.php       # Centralized RBAC-guarded route definitions
└── storage/
    ├── receipts/        # Private receipt storage blocked via .htaccess
    ├── cache/           # Sliding-window rate limiter storage
    └── logs/            # Application error logs
```

---

## Local Setup on Windows XAMPP

1. **Copy the Folder:**
   Place `al-baraka-platform` inside your XAMPP web root:
   ```text
   C:\xampp\htdocs\al-baraka-platform
   ```

2. **Start Apache & MySQL:**
   Open **XAMPP Control Panel** and start both **Apache** and **MySQL**.

3. **Verify Apache `mod_rewrite`:**
   In `C:\xampp\apache\conf\httpd.conf`, confirm `LoadModule rewrite_module modules/mod_rewrite.so` is uncommented and `AllowOverride All` is active for `htdocs`.

4. **Import the Database Schema & Seeders:**
   Open **phpMyAdmin** (`http://localhost/phpmyadmin`) or run MySQL CLI:
   ```sql
   SOURCE C:/xampp/htdocs/al-baraka-platform/database/schema.sql;
   SOURCE C:/xampp/htdocs/al-baraka-platform/database/seeders.sql;
   ```
   *(If MySQL runs on port `3307` instead of `3306`, update `'port' => '3307'` in `config/database.php`.)*

5. **Access the Application:**
   Open your browser to:
   ```text
   http://localhost/al-baraka-platform/public/
   ```
   *(Or `http://localhost/al-baraka-platform/` — `.htaccess` forwards cleanly.)*

6. **First-Run Super Administrator Claim:**
   Navigate to `/login`. Because `users` starts empty in `seeders.sql`, the **Claim Initial Super Administrator** card appears automatically. You can optionally check **"Also create sandbox accounts for the other 8 roles"** to immediately provision test accounts for all 9 roles hashed with `password_hash(..., PASSWORD_BCRYPT)`:
   - `super_admin` (your chosen email)
   - `initiative_manager` (`initiatives@albaraka.local`)
   - `camp_manager` (`campmanager@albaraka.local`)
   - `accountant` (`accountant@albaraka.local`)
   - `data_entry` (`dataentry@albaraka.local`)
   - `guardian` (`guardian@albaraka.local`)
   - `donor` (`donor@albaraka.local`)
   - `sponsor` (`sponsor@albaraka.local`)
   - `volunteer` (`volunteer@albaraka.local`)

---

## Security & Demo Mode Notes

- **Zero AWS Credentials Required:** Runs 100% locally in Demo Mode using private directory storage (`storage/receipts/`, denied direct HTTP access via `storage/.htaccess`) and the modular `PaymentVerificationService` (`VerificationEngineInterface`).
- **Security Controls Implemented:** `password_hash` / `password_verify` (bcrypt), session fixation regeneration + idle timeout + `token_version` invalidation, CSRF verification tokens on all state-changing forms, PDO prepared statements across every query, `htmlspecialchars` XSS output escaping (`e()`), `finfo` magic-byte MIME verification on receipt uploads, path-traversal-safe private file streaming, and strict server-side RBAC + camp/initiative/guardian data scoping.
