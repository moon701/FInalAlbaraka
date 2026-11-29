-- ============================================================================
-- AL-BARAKA ORPHAN CARE CITY — HUMANITARIAN MANAGEMENT PLATFORM
-- Complete Normalized Relational Database Schema (MySQL 8.0+ / InnoDB / utf8mb4)
-- Target Runtime: Windows XAMPP (Apache + PHP 8+ OOP PDO + MySQL 8+)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `albaraka_humanitarian`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `albaraka_humanitarian`;

-- 1. roles
DROP TABLE IF EXISTS `system_settings`;
DROP TABLE IF EXISTS `audit_logs`;
DROP TABLE IF EXISTS `notifications`;
DROP TABLE IF EXISTS `contact_messages`;
DROP TABLE IF EXISTS `news`;
DROP TABLE IF EXISTS `volunteer_activities`;
DROP TABLE IF EXISTS `volunteer_applications`;
DROP TABLE IF EXISTS `volunteers`;
DROP TABLE IF EXISTS `payment_verifications`;
DROP TABLE IF EXISTS `donation_receipts`;
DROP TABLE IF EXISTS `uploaded_documents`;
DROP TABLE IF EXISTS `sponsorship_payments`;
DROP TABLE IF EXISTS `donations`;
DROP TABLE IF EXISTS `payment_methods`;
DROP TABLE IF EXISTS `sponsorships`;
DROP TABLE IF EXISTS `initiatives`;
DROP TABLE IF EXISTS `initiative_categories`;
DROP TABLE IF EXISTS `employees`;
DROP TABLE IF EXISTS `family_members`;
DROP TABLE IF EXISTS `beneficiaries`;
DROP TABLE IF EXISTS `families`;
DROP TABLE IF EXISTS `guardian_requests`;
DROP TABLE IF EXISTS `guardians`;
DROP TABLE IF EXISTS `camp_activities`;
DROP TABLE IF EXISTS `camp_users`;
DROP TABLE IF EXISTS `camps`;
DROP TABLE IF EXISTS `user_initiative_assignments`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `role_permissions`;
DROP TABLE IF EXISTS `permissions`;
DROP TABLE IF EXISTS `roles`;

CREATE TABLE `roles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(64) NOT NULL,
  `name_ar` VARCHAR(120) NOT NULL,
  `name_en` VARCHAR(120) NOT NULL,
  `description_ar` VARCHAR(255) NULL,
  `description_en` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. permissions
CREATE TABLE `permissions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(80) NOT NULL,
  `module` VARCHAR(64) NOT NULL,
  `description` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_permissions_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. role_permissions
CREATE TABLE `role_permissions` (
  `role_id` BIGINT UNSIGNED NOT NULL,
  `permission_id` BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (`role_id`, `permission_id`),
  CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rp_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. users
CREATE TABLE `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_id` BIGINT UNSIGNED NOT NULL,
  `guardian_id` BIGINT UNSIGNED NULL,
  `full_name` VARCHAR(160) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `phone` VARCHAR(40) NOT NULL DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL,
  `status` ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  `preferred_lang` ENUM('ar', 'en') NOT NULL DEFAULT 'ar',
  `token_version` INT UNSIGNED NOT NULL DEFAULT 0,
  `reset_token_hash` VARCHAR(128) NULL,
  `reset_expires_at` DATETIME NULL,
  `last_login_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role` (`role_id`),
  KEY `idx_users_status` (`status`),
  CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. camps
CREATE TABLE `camps` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `camp_code` VARCHAR(32) NOT NULL,
  `name_ar` VARCHAR(160) NOT NULL,
  `name_en` VARCHAR(160) NOT NULL,
  `location_ar` VARCHAR(120) NOT NULL,
  `location_en` VARCHAR(120) NOT NULL,
  `manager_user_id` BIGINT UNSIGNED NULL,
  `capacity` INT UNSIGNED NOT NULL DEFAULT 100,
  `status` ENUM('active', 'inactive', 'archived') NOT NULL DEFAULT 'active',
  `notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_camps_code` (`camp_code`),
  CONSTRAINT `fk_camps_manager` FOREIGN KEY (`manager_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. camp_users (Many-to-many assignment for Camp Managers)
CREATE TABLE `camp_users` (
  `user_id` BIGINT UNSIGNED NOT NULL,
  `camp_id` BIGINT UNSIGNED NOT NULL,
  `assigned_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `camp_id`),
  CONSTRAINT `fk_cu_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cu_camp` FOREIGN KEY (`camp_id`) REFERENCES `camps` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. camp_activities
CREATE TABLE `camp_activities` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `camp_id` BIGINT UNSIGNED NOT NULL,
  `title_ar` VARCHAR(200) NOT NULL,
  `title_en` VARCHAR(200) NOT NULL,
  `category` VARCHAR(64) NOT NULL DEFAULT 'relief',
  `activity_date` DATE NOT NULL,
  `participants_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `status` ENUM('planned', 'completed') NOT NULL DEFAULT 'planned',
  `notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_camp_activities_camp` (`camp_id`),
  CONSTRAINT `fk_cact_camp` FOREIGN KEY (`camp_id`) REFERENCES `camps` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. guardians
CREATE TABLE `guardians` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NULL,
  `camp_id` BIGINT UNSIGNED NULL,
  `guardian_code` VARCHAR(32) NOT NULL,
  `full_name` VARCHAR(160) NOT NULL,
  `national_id` VARCHAR(32) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `alt_phone` VARCHAR(40) NOT NULL DEFAULT '',
  `relationship` VARCHAR(64) NOT NULL,
  `general_location` VARCHAR(120) NOT NULL,
  `status` ENUM('active', 'pending_review', 'archived') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_guardians_code` (`guardian_code`),
  UNIQUE KEY `uq_guardians_nid` (`national_id`),
  KEY `idx_guardians_camp` (`camp_id`),
  CONSTRAINT `fk_guardians_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_guardians_camp` FOREIGN KEY (`camp_id`) REFERENCES `camps` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. guardian_requests
CREATE TABLE `guardian_requests` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `guardian_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NULL,
  `request_type` ENUM('profile_update', 'assistance', 'school_support', 'medical_support', 'other') NOT NULL DEFAULT 'assistance',
  `subject` VARCHAR(200) NOT NULL,
  `details` TEXT NOT NULL,
  `status` ENUM('pending', 'in_review', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  `staff_notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_greq_guardian` (`guardian_id`),
  CONSTRAINT `fk_gr_guardian` FOREIGN KEY (`guardian_id`) REFERENCES `guardians` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_gr_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. families
CREATE TABLE `families` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_code` VARCHAR(32) NOT NULL,
  `guardian_id` BIGINT UNSIGNED NULL,
  `camp_id` BIGINT UNSIGNED NULL,
  `head_name` VARCHAR(160) NOT NULL,
  `family_size` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  `children_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `general_location` VARCHAR(120) NOT NULL,
  `humanitarian_status` ENUM('critical', 'high_need', 'stable', 'supported') NOT NULL DEFAULT 'high_need',
  `housing_condition` VARCHAR(200) NOT NULL DEFAULT '',
  `assistance_history` VARCHAR(255) NOT NULL DEFAULT '',
  `notes` TEXT NULL,
  `archived` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_families_code` (`family_code`),
  KEY `idx_families_camp` (`camp_id`),
  KEY `idx_families_guardian` (`guardian_id`),
  CONSTRAINT `fk_families_guardian` FOREIGN KEY (`guardian_id`) REFERENCES `guardians` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_families_camp` FOREIGN KEY (`camp_id`) REFERENCES `camps` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. beneficiaries
CREATE TABLE `beneficiaries` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `beneficiary_code` VARCHAR(32) NOT NULL,
  `full_name` VARCHAR(160) NOT NULL,
  `national_id` VARCHAR(32) NOT NULL,
  `date_of_birth` DATE NOT NULL,
  `gender` ENUM('male', 'female') NOT NULL DEFAULT 'male',
  `educational_level` VARCHAR(100) NOT NULL,
  `is_orphan` TINYINT(1) NOT NULL DEFAULT 1,
  `family_id` BIGINT UNSIGNED NULL,
  `guardian_id` BIGINT UNSIGNED NULL,
  `camp_id` BIGINT UNSIGNED NULL,
  `general_location` VARCHAR(120) NOT NULL,
  `status` ENUM('active', 'sponsored', 'graduated', 'archived') NOT NULL DEFAULT 'active',
  `registration_date` DATE NOT NULL,
  `notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ben_code` (`beneficiary_code`),
  UNIQUE KEY `uq_ben_nid` (`national_id`),
  KEY `idx_ben_family` (`family_id`),
  KEY `idx_ben_guardian` (`guardian_id`),
  KEY `idx_ben_camp` (`camp_id`),
  KEY `idx_ben_status` (`status`),
  CONSTRAINT `fk_ben_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_ben_guardian` FOREIGN KEY (`guardian_id`) REFERENCES `guardians` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_ben_camp` FOREIGN KEY (`camp_id`) REFERENCES `camps` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. family_members
CREATE TABLE `family_members` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `beneficiary_id` BIGINT UNSIGNED NULL,
  `member_name` VARCHAR(160) NOT NULL,
  `relationship` VARCHAR(64) NOT NULL,
  `age` SMALLINT UNSIGNED NULL,
  `health_notes` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_fm_family` (`family_id`),
  CONSTRAINT `fk_fm_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_fm_ben` FOREIGN KEY (`beneficiary_id`) REFERENCES `beneficiaries` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. employees
CREATE TABLE `employees` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NULL,
  `camp_id` BIGINT UNSIGNED NULL,
  `employee_code` VARCHAR(32) NOT NULL,
  `full_name` VARCHAR(160) NOT NULL,
  `job_title` VARCHAR(120) NOT NULL,
  `department` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `employment_status` ENUM('active', 'on_leave', 'terminated') NOT NULL DEFAULT 'active',
  `joining_date` DATE NOT NULL,
  `assigned_role` VARCHAR(64) NOT NULL DEFAULT 'data_entry',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_emp_code` (`employee_code`),
  UNIQUE KEY `uq_emp_email` (`email`),
  KEY `idx_emp_camp` (`camp_id`),
  CONSTRAINT `fk_emp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_emp_camp` FOREIGN KEY (`camp_id`) REFERENCES `camps` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. initiative_categories
CREATE TABLE `initiative_categories` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(64) NOT NULL,
  `name_ar` VARCHAR(120) NOT NULL,
  `name_en` VARCHAR(120) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_init_cat_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. initiatives
CREATE TABLE `initiatives` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_id` BIGINT UNSIGNED NOT NULL,
  `manager_user_id` BIGINT UNSIGNED NULL,
  `slug` VARCHAR(120) NOT NULL,
  `title_ar` VARCHAR(200) NOT NULL,
  `title_en` VARCHAR(200) NOT NULL,
  `description_ar` TEXT NOT NULL,
  `description_en` TEXT NOT NULL,
  `cover_image` VARCHAR(255) NULL,
  `target_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `collected_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `budget_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `beneficiaries_target` INT UNSIGNED NOT NULL DEFAULT 0,
  `beneficiaries_reached` INT UNSIGNED NOT NULL DEFAULT 0,
  `location_ar` VARCHAR(120) NOT NULL,
  `location_en` VARCHAR(120) NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `status` ENUM('active', 'completed', 'upcoming', 'paused', 'archived') NOT NULL DEFAULT 'active',
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_init_slug` (`slug`),
  KEY `idx_init_cat` (`category_id`),
  KEY `idx_init_status` (`status`),
  CONSTRAINT `fk_init_cat` FOREIGN KEY (`category_id`) REFERENCES `initiative_categories` (`id`),
  CONSTRAINT `fk_init_mgr` FOREIGN KEY (`manager_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15b. user_initiative_assignments (Many-to-many assignment for Initiative Managers)
CREATE TABLE `user_initiative_assignments` (
  `user_id` BIGINT UNSIGNED NOT NULL,
  `initiative_id` BIGINT UNSIGNED NOT NULL,
  `assigned_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `initiative_id`),
  CONSTRAINT `fk_uia_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_uia_init` FOREIGN KEY (`initiative_id`) REFERENCES `initiatives` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. sponsorships
CREATE TABLE `sponsorships` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `case_code` VARCHAR(32) NOT NULL,
  `beneficiary_id` BIGINT UNSIGNED NULL,
  `sponsor_user_id` BIGINT UNSIGNED NULL,
  `sponsorship_type` ENUM('comprehensive', 'educational', 'medical', 'nutritional') NOT NULL DEFAULT 'comprehensive',
  `age_range` VARCHAR(32) NOT NULL,
  `gender` ENUM('male', 'female') NOT NULL DEFAULT 'male',
  `educational_level_ar` VARCHAR(100) NOT NULL,
  `educational_level_en` VARCHAR(100) NOT NULL,
  `general_location_ar` VARCHAR(120) NOT NULL,
  `general_location_en` VARCHAR(120) NOT NULL,
  `monthly_amount` DECIMAL(10, 2) NOT NULL,
  `currency` ENUM('USD', 'ILS', 'JOD', 'EUR') NOT NULL DEFAULT 'USD',
  `status` ENUM('available', 'pending', 'active', 'completed') NOT NULL DEFAULT 'available',
  `start_date` DATE NULL,
  `end_date` DATE NULL,
  `public_summary_ar` TEXT NOT NULL,
  `public_summary_en` TEXT NOT NULL,
  `progress_note_ar` TEXT NULL,
  `progress_note_en` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sp_code` (`case_code`),
  KEY `idx_sp_status` (`status`),
  CONSTRAINT `fk_sp_ben` FOREIGN KEY (`beneficiary_id`) REFERENCES `beneficiaries` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sp_user` FOREIGN KEY (`sponsor_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. payment_methods
CREATE TABLE `payment_methods` (
  `id` VARCHAR(64) NOT NULL,
  `name_ar` VARCHAR(160) NOT NULL,
  `name_en` VARCHAR(160) NOT NULL,
  `instructions_ar` TEXT NOT NULL,
  `instructions_en` TEXT NOT NULL,
  `account_info` VARCHAR(255) NOT NULL,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. donations
CREATE TABLE `donations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `reference_number` VARCHAR(40) NOT NULL,
  `donor_user_id` BIGINT UNSIGNED NULL,
  `initiative_id` BIGINT UNSIGNED NULL,
  `initiative_title_ar` VARCHAR(200) NOT NULL,
  `initiative_title_en` VARCHAR(200) NOT NULL,
  `program_slug` VARCHAR(64) NOT NULL DEFAULT 'general',
  `sponsorship_case_id` BIGINT UNSIGNED NULL,
  `donor_name` VARCHAR(160) NOT NULL,
  `donor_email` VARCHAR(180) NOT NULL,
  `donor_phone` VARCHAR(40) NOT NULL DEFAULT '',
  `donation_type` ENUM('one_time', 'sponsorship', 'in_kind', 'zakat') NOT NULL DEFAULT 'one_time',
  `amount` DECIMAL(12, 2) NOT NULL,
  `currency` ENUM('USD', 'ILS', 'JOD', 'EUR') NOT NULL DEFAULT 'USD',
  `payment_method` VARCHAR(160) NOT NULL,
  `transaction_reference` VARCHAR(120) NOT NULL,
  `payment_date` DATE NOT NULL,
  `verification_status` ENUM('Pending', 'Processing', 'Approved', 'Rejected', 'Requires Manual Review') NOT NULL DEFAULT 'Pending',
  `reviewed_by_user_id` BIGINT UNSIGNED NULL,
  `reviewed_at` DATETIME NULL,
  `review_notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_don_ref` (`reference_number`),
  KEY `idx_don_status` (`verification_status`),
  KEY `idx_don_init` (`initiative_id`),
  KEY `idx_don_tx` (`transaction_reference`),
  KEY `idx_don_email` (`donor_email`),
  CONSTRAINT `fk_don_user` FOREIGN KEY (`donor_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_don_init` FOREIGN KEY (`initiative_id`) REFERENCES `initiatives` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_don_sp` FOREIGN KEY (`sponsorship_case_id`) REFERENCES `sponsorships` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_don_rev` FOREIGN KEY (`reviewed_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. sponsorship_payments
CREATE TABLE `sponsorship_payments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sponsorship_id` BIGINT UNSIGNED NOT NULL,
  `donation_id` BIGINT UNSIGNED NULL,
  `billing_month` CHAR(7) NOT NULL,
  `amount` DECIMAL(10, 2) NOT NULL,
  `status` ENUM('paid', 'pending', 'overdue') NOT NULL DEFAULT 'pending',
  `paid_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_spp_sp` (`sponsorship_id`),
  CONSTRAINT `fk_spp_sp` FOREIGN KEY (`sponsorship_id`) REFERENCES `sponsorships` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_spp_don` FOREIGN KEY (`donation_id`) REFERENCES `donations` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. uploaded_documents
CREATE TABLE `uploaded_documents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `owner_type` ENUM('donation_receipt', 'family_doc', 'beneficiary_doc', 'initiative_media') NOT NULL DEFAULT 'donation_receipt',
  `owner_id` BIGINT UNSIGNED NOT NULL,
  `original_filename` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(100) NOT NULL,
  `file_size_bytes` INT UNSIGNED NOT NULL,
  `storage_provider` ENUM('local_private', 'aws_s3_private') NOT NULL DEFAULT 'local_private',
  `storage_key` VARCHAR(255) NOT NULL,
  `checksum_sha256` VARCHAR(64) NULL,
  `uploaded_by_user_id` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_updoc_owner` (`owner_type`, `owner_id`),
  CONSTRAINT `fk_updoc_user` FOREIGN KEY (`uploaded_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. donation_receipts
CREATE TABLE `donation_receipts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `receipt_code` VARCHAR(40) NOT NULL,
  `donation_id` BIGINT UNSIGNED NOT NULL,
  `document_id` BIGINT UNSIGNED NOT NULL,
  `upload_status` ENUM('uploaded', 'failed', 'quarantined') NOT NULL DEFAULT 'uploaded',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rec_code` (`receipt_code`),
  KEY `idx_rec_don` (`donation_id`),
  CONSTRAINT `fk_rec_don` FOREIGN KEY (`donation_id`) REFERENCES `donations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rec_doc` FOREIGN KEY (`document_id`) REFERENCES `uploaded_documents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. payment_verifications
CREATE TABLE `payment_verifications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `receipt_id` BIGINT UNSIGNED NOT NULL,
  `receipt_code` VARCHAR(40) NOT NULL,
  `donation_id` BIGINT UNSIGNED NOT NULL,
  `donor_name` VARCHAR(160) NOT NULL,
  `execution_mode` ENUM('simulation_mode', 'aws_textract_lambda') NOT NULL DEFAULT 'simulation_mode',
  `expected_amount` DECIMAL(12, 2) NOT NULL,
  `extracted_amount` DECIMAL(12, 2) NULL,
  `currency` ENUM('USD', 'ILS', 'JOD', 'EUR') NOT NULL DEFAULT 'USD',
  `expected_reference` VARCHAR(120) NOT NULL,
  `extracted_reference` VARCHAR(120) NULL,
  `submitted_date` DATE NOT NULL,
  `extracted_date` VARCHAR(40) NULL,
  `ocr_confidence` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  `raw_extracted_text` TEXT NULL,
  `rule_evaluation_json` JSON NULL,
  `status` ENUM('Pending', 'Processing', 'Approved', 'Rejected', 'Requires Manual Review') NOT NULL DEFAULT 'Pending',
  `reviewer_user_id` BIGINT UNSIGNED NULL,
  `reviewer_notes` TEXT NULL,
  `verified_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pv_status` (`status`),
  KEY `idx_pv_don` (`donation_id`),
  CONSTRAINT `fk_pv_rec` FOREIGN KEY (`receipt_id`) REFERENCES `donation_receipts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pv_don` FOREIGN KEY (`donation_id`) REFERENCES `donations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pv_rev` FOREIGN KEY (`reviewer_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. volunteers
CREATE TABLE `volunteers` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NULL,
  `volunteer_code` VARCHAR(32) NOT NULL,
  `full_name` VARCHAR(160) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `general_location` VARCHAR(120) NOT NULL,
  `skills` TEXT NOT NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_vol_code` (`volunteer_code`),
  CONSTRAINT `fk_vol_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. volunteer_applications
CREATE TABLE `volunteer_applications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `application_code` VARCHAR(32) NOT NULL,
  `user_id` BIGINT UNSIGNED NULL,
  `full_name` VARCHAR(160) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `age` TINYINT UNSIGNED NOT NULL,
  `general_location` VARCHAR(120) NOT NULL,
  `skills` VARCHAR(255) NOT NULL,
  `areas_of_interest` VARCHAR(255) NOT NULL,
  `previous_experience` TEXT NULL,
  `availability` VARCHAR(120) NOT NULL,
  `notes` TEXT NULL,
  `status` ENUM('pending', 'approved', 'rejected', 'waitlisted') NOT NULL DEFAULT 'pending',
  `reviewed_by_user_id` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_va_code` (`application_code`),
  KEY `idx_va_email` (`email`),
  CONSTRAINT `fk_va_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_va_rev` FOREIGN KEY (`reviewed_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 25. volunteer_activities
CREATE TABLE `volunteer_activities` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `volunteer_user_id` BIGINT UNSIGNED NULL,
  `application_code` VARCHAR(32) NULL,
  `camp_id` BIGINT UNSIGNED NULL,
  `title_ar` VARCHAR(200) NOT NULL,
  `title_en` VARCHAR(200) NOT NULL,
  `location_ar` VARCHAR(120) NOT NULL,
  `location_en` VARCHAR(120) NOT NULL,
  `scheduled_date` DATE NOT NULL,
  `role_ar` VARCHAR(120) NOT NULL,
  `role_en` VARCHAR(120) NOT NULL,
  `status` ENUM('upcoming', 'assigned', 'completed') NOT NULL DEFAULT 'upcoming',
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_vact_user` FOREIGN KEY (`volunteer_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_vact_camp` FOREIGN KEY (`camp_id`) REFERENCES `camps` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. news
CREATE TABLE `news` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(140) NOT NULL,
  `category_ar` VARCHAR(100) NOT NULL,
  `category_en` VARCHAR(100) NOT NULL,
  `title_ar` VARCHAR(220) NOT NULL,
  `title_en` VARCHAR(220) NOT NULL,
  `excerpt_ar` VARCHAR(500) NOT NULL,
  `excerpt_en` VARCHAR(500) NOT NULL,
  `content_ar` LONGTEXT NOT NULL,
  `content_en` LONGTEXT NOT NULL,
  `cover_image` VARCHAR(255) NULL,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('published', 'draft', 'archived') NOT NULL DEFAULT 'published',
  `published_at` DATETIME NOT NULL,
  `author_user_id` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_news_slug` (`slug`),
  KEY `idx_news_status` (`status`),
  CONSTRAINT `fk_news_author` FOREIGN KEY (`author_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 27. contact_messages
CREATE TABLE `contact_messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category` ENUM('general', 'complaint', 'suggestion', 'partnership', 'volunteer', 'other') NOT NULL DEFAULT 'general',
  `sender_name` VARCHAR(160) NOT NULL,
  `sender_email` VARCHAR(180) NOT NULL,
  `sender_phone` VARCHAR(40) NOT NULL DEFAULT '',
  `message` TEXT NOT NULL,
  `status` ENUM('new', 'in_progress', 'resolved') NOT NULL DEFAULT 'new',
  `admin_reply` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_contact_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 28. notifications
CREATE TABLE `notifications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `title_ar` VARCHAR(200) NOT NULL,
  `title_en` VARCHAR(200) NOT NULL,
  `body_ar` TEXT NOT NULL,
  `body_en` TEXT NOT NULL,
  `channel` ENUM('in_app', 'aws_ses_email', 'both') NOT NULL DEFAULT 'in_app',
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `related_entity` VARCHAR(64) NULL,
  `related_id` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notif_user_read` (`user_id`, `is_read`),
  CONSTRAINT `fk_notif_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 29. audit_logs
CREATE TABLE `audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_user_id` BIGINT UNSIGNED NULL,
  `actor_name` VARCHAR(160) NOT NULL DEFAULT 'System',
  `actor_role` VARCHAR(64) NOT NULL DEFAULT 'system',
  `action` VARCHAR(100) NOT NULL,
  `entity_type` VARCHAR(64) NOT NULL,
  `entity_id` VARCHAR(64) NOT NULL,
  `details` TEXT NULL,
  `ip_address` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_entity` (`entity_type`, `entity_id`),
  KEY `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 30. system_settings (Verification thresholds, demo mode, optional AWS production parameters)
CREATE TABLE `system_settings` (
  `setting_key` VARCHAR(80) NOT NULL,
  `setting_value` TEXT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
