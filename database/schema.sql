-- =========================================================
-- BILL & PAYMENT MANAGER — MySQL schema (MySQL 5.7+ / MariaDB 10.3+)
-- =========================================================
CREATE DATABASE IF NOT EXISTS bill_payment_manager
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bill_payment_manager;

-- Pengaturan aplikasi (key-value JSON)
CREATE TABLE IF NOT EXISTS settings (
  `key`        VARCHAR(64) NOT NULL PRIMARY KEY,
  `value`      LONGTEXT    NOT NULL,
  updated_at   TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Customer
CREATE TABLE IF NOT EXISTS customers (
  id           VARCHAR(40)  NOT NULL PRIMARY KEY,
  name         VARCHAR(191) NOT NULL,
  company      VARCHAR(191) NULL,
  wa           VARCHAR(40)  NULL,
  phone        VARCHAR(40)  NULL,
  email        VARCHAR(191) NULL,
  address      TEXT         NULL,
  city         VARCHAR(100) NULL,
  province     VARCHAR(100) NULL,
  country      VARCHAR(100) NULL,
  note         TEXT         NULL,
  created_at   DATETIME     NULL,
  updated_at   DATETIME     NULL,
  INDEX idx_customer_name (name),
  INDEX idx_customer_wa (wa),
  INDEX idx_customer_email (email)
) ENGINE=InnoDB;

-- Bill (dokumen lengkap disimpan di kolom data JSON, kolom lain untuk index / laporan)
CREATE TABLE IF NOT EXISTS bills (
  id             VARCHAR(40)   NOT NULL PRIMARY KEY,
  type           ENUM('PAY','INV') NOT NULL,
  number         VARCHAR(60)   NOT NULL,
  customer_id    VARCHAR(40)   NULL,
  customer_name  VARCHAR(191)  NULL,
  customer_wa    VARCHAR(40)   NULL,
  customer_email VARCHAR(191)  NULL,
  status         VARCHAR(20)   NOT NULL,
  currency       CHAR(3)       NOT NULL DEFAULT 'IDR',
  created_date   DATE          NULL,
  created_time   TIME          NULL,
  due_date       DATE          NULL,
  pay_date       DATE          NULL,
  pay_time       TIME          NULL,
  grand_total    DECIMAL(18,2) NOT NULL DEFAULT 0,
  paid_total     DECIMAL(18,2) NOT NULL DEFAULT 0,
  balance        DECIMAL(18,2) NOT NULL DEFAULT 0,
  data           LONGTEXT      NOT NULL,
  created_at     DATETIME      NULL,
  updated_at     DATETIME      NULL,
  UNIQUE KEY uq_bill_number (number),
  INDEX idx_bill_status (status),
  INDEX idx_bill_date (created_date),
  INDEX idx_bill_customer (customer_id),
  CONSTRAINT fk_bill_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Riwayat pembayaran (termasuk pembayaran sebagian)
CREATE TABLE IF NOT EXISTS payments (
  id          VARCHAR(40)   NOT NULL PRIMARY KEY,
  bill_id     VARCHAR(40)   NOT NULL,
  amount      DECIMAL(18,2) NOT NULL,
  pay_date    DATE          NULL,
  pay_time    TIME          NULL,
  method      VARCHAR(20)   NULL,
  note        TEXT          NULL,
  INDEX idx_payment_bill (bill_id),
  INDEX idx_payment_date (pay_date),
  CONSTRAINT fk_payment_bill FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Gambar (logo, QRIS) dalam bentuk data URL
CREATE TABLE IF NOT EXISTS assets (
  id          VARCHAR(64) NOT NULL PRIMARY KEY,
  data        LONGTEXT    NOT NULL,
  created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
