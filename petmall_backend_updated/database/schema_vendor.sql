USE petmall;

CREATE TABLE IF NOT EXISTS kyc_document_types (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  country VARCHAR(2) NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(120) NOT NULL,
  is_required TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_country_code (country, code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vendors (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  business_name VARCHAR(120) NOT NULL,
  business_type ENUM('individual','company') NOT NULL DEFAULT 'individual',
  description VARCHAR(500) NULL,
  address VARCHAR(500) NOT NULL,
  city VARCHAR(100) NOT NULL,
  lat DECIMAL(10,7) NOT NULL,
  lng DECIMAL(10,7) NOT NULL,
  status ENUM('draft','pending','approved','rejected','suspended') NOT NULL DEFAULT 'draft',
  rejection_reason VARCHAR(300) NULL,
  submitted_at DATETIME NULL,
  reviewed_at DATETIME NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_status (status),
  CONSTRAINT fk_vendor_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vendor_documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vendor_id INT UNSIGNED NOT NULL,
  type_id INT UNSIGNED NOT NULL,
  file_name VARCHAR(100) NOT NULL,
  original_name VARCHAR(190) NULL,
  mime VARCHAR(60) NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reject_reason VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_vendor_type (vendor_id, type_id),
  CONSTRAINT fk_vdoc_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE CASCADE,
  CONSTRAINT fk_vdoc_type FOREIGN KEY (type_id) REFERENCES kyc_document_types(id)
) ENGINE=InnoDB;

INSERT IGNORE INTO kyc_document_types (country, code, name, is_required) VALUES
('IN','id_proof','ID proof (Aadhaar / PAN / Passport)',1),
('IN','business_proof','Business proof (GST / shop license)',0),
('US','id_proof','Government ID (Driver license / Passport)',1),
('US','business_proof','Business proof (EIN / business license)',0),
('GB','id_proof','Government ID (Passport / Driving licence)',1),
('GB','business_proof','Business proof (Company number / UTR)',0),
('AE','id_proof','ID (Emirates ID / Passport)',1),
('AE','business_proof','Trade license',0),
('*','id_proof','Government ID',1),
('*','business_proof','Business proof',0);