CREATE DATABASE IF NOT EXISTS brgy_docs CHARACTER SET utf8mb4;
USE brgy_docs;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  address VARCHAR(255) NOT NULL,
  contact_no VARCHAR(20) NOT NULL,
  role ENUM('resident','admin') NOT NULL DEFAULT 'resident',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS document_types (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL,
  requirements VARCHAR(255) NOT NULL,
  est_fee DECIMAL(8,2) NOT NULL DEFAULT 0,      -- estimated preparation fee only
  processing_days TINYINT NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference_no VARCHAR(20) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  document_type_id INT NOT NULL,
  purpose VARCHAR(255) NOT NULL,
  copies TINYINT NOT NULL DEFAULT 1,
  pickup_date DATE NOT NULL,
  est_total DECIMAL(8,2) NOT NULL,              -- estimate shown to resident; no receipt issued by system
  status ENUM('Pending','Processing','Ready for Pickup','Released','Rejected','Cancelled') NOT NULL DEFAULT 'Pending',
  remarks VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (document_type_id) REFERENCES document_types(id),
  INDEX idx_status (status),
  INDEX idx_user (user_id)
);

INSERT IGNORE INTO document_types (name, description, requirements, est_fee, processing_days) VALUES
('Barangay Clearance','General-purpose clearance for employment, ID or transactions.','Valid ID, proof of residency',50,1),
('Certificate of Residency','Confirms that you live in the barangay.','Valid ID, proof of address',30,1),
('Certificate of Indigency','For financial, medical or school assistance.','Valid ID, short interview',0,1),
('Business Clearance','Required before a local business permit.','DTI/SEC registration, valid ID, lease or land title',150,3),
('Barangay ID','Barangay-issued identification card.','Valid ID, 1x1 photo, proof of residency',100,3),
('Certificate of Good Moral Character','For school, work or scholarship applications.','Valid ID, proof of residency',50,2),
('Certificate of Solo Parent Confirmation','Barangay confirmation for solo parent benefits.','Valid ID, child birth certificate',30,2);

CREATE TABLE IF NOT EXISTS settings (
  key_name VARCHAR(40) PRIMARY KEY,
  val MEDIUMTEXT NOT NULL
);
INSERT IGNORE INTO settings (key_name, val) VALUES ('barangay_name','Barangay Hall'), ('logo','');
