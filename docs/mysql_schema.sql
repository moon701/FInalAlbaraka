-- ============================================================================
-- AL-BARAKA ORPHAN CARE CITY — INTEGRATED HUMANITARIAN MANAGEMENT PLATFORM
-- Target Academic Relational Database Schema (MySQL 8.0+ / InnoDB / utf8mb4)
-- Project: Development of an Integrated Web Platform for Managing Humanitarian
--          Initiatives with Smart Payment Verification Using AWS
-- Authors: Amaal Ismail, Dyala Shaath | Supervisor: Dr. Shadia Baroud
-- University: Al-Aqsa University
-- ============================================================================

CREATE DATABASE IF NOT EXISTS albaraka_humanitarian
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE albaraka_humanitarian;

-- 1. roles
CREATE TABLE roles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name_ar VARCHAR(120) NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. permissions
CREATE TABLE permissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(80) NOT NULL UNIQUE,
  module VARCHAR(64) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. role_permissions
CREATE TABLE role_permissions (
  role_id BIGINT UNSIGNED NOT NULL,
  permission_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. users
CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  phone VARCHAR(40) NULL,
  password_hash VARCHAR(255) NOT NULL,
  status ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  preferred_lang ENUM('ar', 'en') NOT NULL DEFAULT 'ar',
  reset_token_hash VARCHAR(128) NULL,
  reset_expires_at DATETIME NULL,
  last_login_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  INDEX idx_users_role (role_id),
  INDEX idx_users_status (status),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

-- 4b. camps
CREATE TABLE camps (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  camp_code VARCHAR(32) NOT NULL UNIQUE,
  name_ar VARCHAR(160) NOT NULL,
  name_en VARCHAR(160) NOT NULL,
  location_ar VARCHAR(120) NOT NULL,
  location_en VARCHAR(120) NOT NULL,
  manager_user_id BIGINT UNSIGNED NULL,
  capacity INT UNSIGNED NOT NULL DEFAULT 100,
  status ENUM('active', 'inactive', 'archived') NOT NULL DEFAULT 'active',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_camps_manager FOREIGN KEY (manager_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 4c. camp_assignments (Many-to-many assignment for camp_manager users)
CREATE TABLE camp_assignments (
  user_id BIGINT UNSIGNED NOT NULL,
  camp_id BIGINT UNSIGNED NOT NULL,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, camp_id),
  CONSTRAINT fk_ca_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ca_camp FOREIGN KEY (camp_id) REFERENCES camps(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4d. camp_activities
CREATE TABLE camp_activities (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  camp_id BIGINT UNSIGNED NOT NULL,
  title_ar VARCHAR(200) NOT NULL,
  title_en VARCHAR(200) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'relief',
  activity_date DATE NOT NULL,
  participants_count INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('planned', 'completed') NOT NULL DEFAULT 'planned',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cact_camp FOREIGN KEY (camp_id) REFERENCES camps(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. guardians
CREATE TABLE guardians (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  camp_id BIGINT UNSIGNED NULL,
  guardian_code VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  national_id VARCHAR(32) NOT NULL UNIQUE,
  phone VARCHAR(40) NOT NULL,
  alt_phone VARCHAR(40) NULL,
  relationship VARCHAR(64) NOT NULL,
  general_location VARCHAR(120) NOT NULL,
  status ENUM('active', 'pending_review', 'archived') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT fk_guardians_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_guardians_camp FOREIGN KEY (camp_id) REFERENCES camps(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 5b. guardian_requests
CREATE TABLE guardian_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  guardian_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  request_type ENUM('profile_update', 'assistance', 'school_support', 'medical_support', 'other') NOT NULL DEFAULT 'assistance',
  subject VARCHAR(200) NOT NULL,
  details TEXT NOT NULL,
  status ENUM('pending', 'in_review', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  staff_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_gr_guardian FOREIGN KEY (guardian_id) REFERENCES guardians(id) ON DELETE CASCADE,
  CONSTRAINT fk_gr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. families
CREATE TABLE families (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  family_code VARCHAR(32) NOT NULL UNIQUE,
  guardian_id BIGINT UNSIGNED NULL,
  camp_id BIGINT UNSIGNED NULL,
  head_name VARCHAR(160) NOT NULL,
  family_size SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  children_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  general_location VARCHAR(120) NOT NULL,
  humanitarian_status ENUM('critical', 'high_need', 'stable', 'supported') NOT NULL DEFAULT 'high_need',
  housing_condition VARCHAR(160) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  INDEX idx_families_location (general_location),
  CONSTRAINT fk_families_guardian FOREIGN KEY (guardian_id) REFERENCES guardians(id) ON DELETE SET NULL,
  CONSTRAINT fk_families_camp FOREIGN KEY (camp_id) REFERENCES camps(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 7. beneficiaries
CREATE TABLE beneficiaries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  beneficiary_code VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  national_id VARCHAR(32) NOT NULL UNIQUE,
  date_of_birth DATE NOT NULL,
  gender ENUM('male', 'female') NOT NULL,
  educational_level VARCHAR(80) NOT NULL,
  is_orphan TINYINT(1) NOT NULL DEFAULT 0,
  family_id BIGINT UNSIGNED NULL,
  guardian_id BIGINT UNSIGNED NULL,
  camp_id BIGINT UNSIGNED NULL,
  general_location VARCHAR(120) NOT NULL,
  status ENUM('active', 'sponsored', 'graduated', 'archived') NOT NULL DEFAULT 'active',
  registration_date DATE NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  INDEX idx_ben_family (family_id),
  INDEX idx_ben_guardian (guardian_id),
  INDEX idx_ben_camp (camp_id),
  INDEX idx_ben_status (status),
  CONSTRAINT fk_ben_family FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE SET NULL,
  CONSTRAINT fk_ben_guardian FOREIGN KEY (guardian_id) REFERENCES guardians(id) ON DELETE SET NULL,
  CONSTRAINT fk_ben_camp FOREIGN KEY (camp_id) REFERENCES camps(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 8. family_members
CREATE TABLE family_members (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  family_id BIGINT UNSIGNED NOT NULL,
  beneficiary_id BIGINT UNSIGNED NULL,
  member_name VARCHAR(160) NOT NULL,
  relationship VARCHAR(64) NOT NULL,
  age SMALLINT UNSIGNED NULL,
  health_notes VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_fm_family FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
  CONSTRAINT fk_fm_ben FOREIGN KEY (beneficiary_id) REFERENCES beneficiaries(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 9. employees
CREATE TABLE employees (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  camp_id BIGINT UNSIGNED NULL,
  employee_code VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  job_title VARCHAR(120) NOT NULL,
  department VARCHAR(120) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  employment_status ENUM('active', 'on_leave', 'terminated') NOT NULL DEFAULT 'active',
  joining_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT fk_emp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_emp_camp FOREIGN KEY (camp_id) REFERENCES camps(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 10. initiative_categories
CREATE TABLE initiative_categories (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name_ar VARCHAR(120) NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 11. initiatives
CREATE TABLE initiatives (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id BIGINT UNSIGNED NOT NULL,
  manager_user_id BIGINT UNSIGNED NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  title_ar VARCHAR(200) NOT NULL,
  title_en VARCHAR(200) NOT NULL,
  description_ar TEXT NOT NULL,
  description_en TEXT NOT NULL,
  cover_image VARCHAR(255) NULL,
  target_amount DECIMAL(12, 2) NOT NULL,
  collected_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  budget_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  beneficiaries_target INT UNSIGNED NOT NULL DEFAULT 0,
  location_ar VARCHAR(120) NOT NULL,
  location_en VARCHAR(120) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status ENUM('active', 'completed', 'upcoming', 'paused', 'archived') NOT NULL DEFAULT 'active',
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  INDEX idx_init_cat (category_id),
  INDEX idx_init_status (status),
  CONSTRAINT fk_init_cat FOREIGN KEY (category_id) REFERENCES initiative_categories(id),
  CONSTRAINT fk_init_mgr FOREIGN KEY (manager_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 12. donations
CREATE TABLE donations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference_number VARCHAR(40) NOT NULL UNIQUE,
  donor_user_id BIGINT UNSIGNED NULL,
  initiative_id BIGINT UNSIGNED NULL,
  program_slug VARCHAR(64) NOT NULL DEFAULT 'general',
  donor_name VARCHAR(160) NOT NULL,
  donor_email VARCHAR(180) NOT NULL,
  donor_phone VARCHAR(40) NOT NULL,
  donation_type ENUM('one_time', 'sponsorship', 'in_kind', 'zakat') NOT NULL DEFAULT 'one_time',
  amount DECIMAL(12, 2) NOT NULL,
  currency ENUM('USD', 'ILS', 'JOD', 'EUR') NOT NULL DEFAULT 'USD',
  payment_method VARCHAR(64) NOT NULL,
  transaction_reference VARCHAR(120) NOT NULL,
  payment_date DATE NOT NULL,
  verification_status ENUM('Pending', 'Processing', 'Approved', 'Rejected', 'Requires Manual Review') NOT NULL DEFAULT 'Pending',
  reviewed_by_user_id BIGINT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  review_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_don_status (verification_status),
  INDEX idx_don_init (initiative_id),
  INDEX idx_don_tx (transaction_reference),
  CONSTRAINT fk_don_user FOREIGN KEY (donor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_don_init FOREIGN KEY (initiative_id) REFERENCES initiatives(id) ON DELETE SET NULL,
  CONSTRAINT fk_don_rev FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 13. uploaded_documents
CREATE TABLE uploaded_documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_type ENUM('donation_receipt', 'family_doc', 'beneficiary_doc', 'initiative_media') NOT NULL,
  owner_id BIGINT UNSIGNED NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes INT UNSIGNED NOT NULL,
  storage_provider ENUM('local_private', 'aws_s3_private') NOT NULL DEFAULT 'aws_s3_private',
  s3_bucket VARCHAR(120) NULL,
  s3_object_key VARCHAR(255) NOT NULL,
  checksum_sha256 VARCHAR(64) NULL,
  uploaded_by_user_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 14. donation_receipts
CREATE TABLE donation_receipts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  receipt_code VARCHAR(40) NOT NULL UNIQUE,
  donation_id BIGINT UNSIGNED NOT NULL,
  document_id BIGINT UNSIGNED NOT NULL,
  upload_status ENUM('uploaded', 'failed', 'quarantined') NOT NULL DEFAULT 'uploaded',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rec_don FOREIGN KEY (donation_id) REFERENCES donations(id) ON DELETE CASCADE,
  CONSTRAINT fk_rec_doc FOREIGN KEY (document_id) REFERENCES uploaded_documents(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 15. payment_verifications
CREATE TABLE payment_verifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  receipt_id BIGINT UNSIGNED NOT NULL,
  donation_id BIGINT UNSIGNED NOT NULL,
  execution_mode ENUM('aws_textract_lambda', 'simulation_mode') NOT NULL DEFAULT 'aws_textract_lambda',
  expected_amount DECIMAL(12, 2) NOT NULL,
  extracted_amount DECIMAL(12, 2) NULL,
  expected_reference VARCHAR(120) NOT NULL,
  extracted_reference VARCHAR(120) NULL,
  extracted_date VARCHAR(40) NULL,
  ocr_confidence DECIMAL(5, 2) NULL,
  raw_extracted_text TEXT NULL,
  rule_evaluation_json JSON NULL,
  status ENUM('Pending', 'Processing', 'Approved', 'Rejected', 'Requires Manual Review') NOT NULL DEFAULT 'Pending',
  reviewer_user_id BIGINT UNSIGNED NULL,
  reviewer_notes TEXT NULL,
  verified_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pv_rec FOREIGN KEY (receipt_id) REFERENCES donation_receipts(id) ON DELETE CASCADE,
  CONSTRAINT fk_pv_don FOREIGN KEY (donation_id) REFERENCES donations(id) ON DELETE CASCADE,
  CONSTRAINT fk_pv_rev FOREIGN KEY (reviewer_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 16. sponsorships
CREATE TABLE sponsorships (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  case_code VARCHAR(32) NOT NULL UNIQUE,
  beneficiary_id BIGINT UNSIGNED NULL,
  sponsor_user_id BIGINT UNSIGNED NULL,
  sponsorship_type ENUM('comprehensive', 'educational', 'medical', 'nutritional') NOT NULL DEFAULT 'comprehensive',
  age_range VARCHAR(32) NOT NULL,
  gender ENUM('male', 'female') NOT NULL,
  educational_level VARCHAR(80) NOT NULL,
  general_location VARCHAR(120) NOT NULL,
  monthly_amount DECIMAL(10, 2) NOT NULL,
  currency ENUM('USD', 'ILS', 'JOD', 'EUR') NOT NULL DEFAULT 'USD',
  status ENUM('available', 'pending', 'active', 'completed') NOT NULL DEFAULT 'available',
  start_date DATE NULL,
  end_date DATE NULL,
  public_summary_ar TEXT NOT NULL,
  public_summary_en TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sp_ben FOREIGN KEY (beneficiary_id) REFERENCES beneficiaries(id) ON DELETE SET NULL,
  CONSTRAINT fk_sp_user FOREIGN KEY (sponsor_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 17. sponsorship_payments
CREATE TABLE sponsorship_payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sponsorship_id BIGINT UNSIGNED NOT NULL,
  donation_id BIGINT UNSIGNED NULL,
  billing_month CHAR(7) NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  status ENUM('paid', 'pending', 'overdue') NOT NULL DEFAULT 'pending',
  paid_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_spp_sp FOREIGN KEY (sponsorship_id) REFERENCES sponsorships(id) ON DELETE CASCADE,
  CONSTRAINT fk_spp_don FOREIGN KEY (donation_id) REFERENCES donations(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 18. volunteers
CREATE TABLE volunteers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  volunteer_code VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(180) NOT NULL,
  general_location VARCHAR(120) NOT NULL,
  skills TEXT NOT NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vol_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 19. volunteer_applications
CREATE TABLE volunteer_applications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_code VARCHAR(32) NOT NULL UNIQUE,
  user_id BIGINT UNSIGNED NULL,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(180) NOT NULL,
  age TINYINT UNSIGNED NOT NULL,
  general_location VARCHAR(120) NOT NULL,
  skills VARCHAR(255) NOT NULL,
  areas_of_interest VARCHAR(255) NOT NULL,
  previous_experience TEXT NULL,
  availability VARCHAR(120) NOT NULL,
  notes TEXT NULL,
  status ENUM('pending', 'approved', 'rejected', 'waitlisted') NOT NULL DEFAULT 'pending',
  reviewed_by_user_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_va_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 19b. volunteer_activities
CREATE TABLE volunteer_activities (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  volunteer_user_id BIGINT UNSIGNED NULL,
  application_code VARCHAR(32) NULL,
  camp_id BIGINT UNSIGNED NULL,
  title_ar VARCHAR(200) NOT NULL,
  title_en VARCHAR(200) NOT NULL,
  location_ar VARCHAR(120) NOT NULL,
  location_en VARCHAR(120) NOT NULL,
  scheduled_date DATE NOT NULL,
  role_ar VARCHAR(120) NOT NULL,
  role_en VARCHAR(120) NOT NULL,
  status ENUM('upcoming', 'assigned', 'completed') NOT NULL DEFAULT 'upcoming',
  CONSTRAINT fk_vact_user FOREIGN KEY (volunteer_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_vact_camp FOREIGN KEY (camp_id) REFERENCES camps(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 20. news
CREATE TABLE news (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(140) NOT NULL UNIQUE,
  category VARCHAR(64) NOT NULL,
  title_ar VARCHAR(220) NOT NULL,
  title_en VARCHAR(220) NOT NULL,
  excerpt_ar VARCHAR(400) NOT NULL,
  excerpt_en VARCHAR(400) NOT NULL,
  content_ar LONGTEXT NOT NULL,
  content_en LONGTEXT NOT NULL,
  cover_image VARCHAR(255) NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('published', 'draft', 'archived') NOT NULL DEFAULT 'published',
  published_at DATETIME NOT NULL,
  author_user_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 21. contact_messages
CREATE TABLE contact_messages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category ENUM('general', 'complaint', 'suggestion', 'partnership', 'volunteer', 'other') NOT NULL DEFAULT 'general',
  sender_name VARCHAR(160) NOT NULL,
  sender_email VARCHAR(180) NOT NULL,
  sender_phone VARCHAR(40) NULL,
  message TEXT NOT NULL,
  status ENUM('new', 'in_progress', 'resolved') NOT NULL DEFAULT 'new',
  admin_reply TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 22. notifications
CREATE TABLE notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title_ar VARCHAR(200) NOT NULL,
  title_en VARCHAR(200) NOT NULL,
  body_ar TEXT NOT NULL,
  body_en TEXT NOT NULL,
  channel ENUM('in_app', 'aws_ses_email', 'both') NOT NULL DEFAULT 'in_app',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  related_entity VARCHAR(64) NULL,
  related_id VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user_read (user_id, is_read),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 23. audit_logs
CREATE TABLE audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id BIGINT UNSIGNED NULL,
  actor_role VARCHAR(64) NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  details_json JSON NULL,
  ip_address VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_entity (entity_type, entity_id),
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB;
