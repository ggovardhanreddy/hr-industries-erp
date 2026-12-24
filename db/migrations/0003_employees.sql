-- ============================================================
-- HR Industries ERP — D1 SQLite Schema
-- Migration 0003: Employees, Attendance, Salary
-- ============================================================

PRAGMA foreign_keys = ON;

-- ============================================================
-- TABLE: employees
-- ============================================================
CREATE TABLE IF NOT EXISTS employees (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id),
  employee_code   TEXT NOT NULL,
  full_name       TEXT NOT NULL,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  date_of_birth   TEXT,
  gender          TEXT CHECK(gender IN ('male','female','other')),
  joining_date    TEXT NOT NULL,
  department      TEXT,
  designation     TEXT,
  industry        TEXT NOT NULL DEFAULT 'shared' CHECK(industry IN ('dairy','poultry','paper','shared')),
  employment_type TEXT NOT NULL DEFAULT 'permanent' CHECK(employment_type IN ('permanent','contract','daily_wage','casual')),
  salary_type     TEXT NOT NULL DEFAULT 'monthly' CHECK(salary_type IN ('monthly','daily','weekly')),
  base_salary     REAL NOT NULL DEFAULT 0,
  bank_name       TEXT,
  bank_account    TEXT,
  ifsc_code       TEXT,
  aadhar_number   TEXT,
  pan_number      TEXT,
  emergency_contact_name  TEXT,
  emergency_contact_phone TEXT,
  status          TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive','terminated')),
  termination_date TEXT,
  notes           TEXT,
  photo_url       TEXT,
  created_by      TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at      TEXT,
  UNIQUE(company_id, employee_code)
);

-- ============================================================
-- TABLE: attendance
-- ============================================================
CREATE TABLE IF NOT EXISTS attendance (
  id            TEXT NOT NULL PRIMARY KEY,
  company_id    TEXT NOT NULL REFERENCES companies(id),
  employee_id   TEXT NOT NULL REFERENCES employees(id),
  date          TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'present' CHECK(status IN ('present','absent','half_day','leave','holiday','off')),
  check_in      TEXT,
  check_out     TEXT,
  hours_worked  REAL,
  overtime_hours REAL DEFAULT 0,
  notes         TEXT,
  recorded_by   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, employee_id, date)
);

-- ============================================================
-- TABLE: salary_payments
-- ============================================================
CREATE TABLE IF NOT EXISTS salary_payments (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id),
  employee_id     TEXT NOT NULL REFERENCES employees(id),
  payment_month   TEXT NOT NULL,  -- YYYY-MM
  payment_date    TEXT,
  basic_salary    REAL NOT NULL DEFAULT 0,
  allowances      REAL NOT NULL DEFAULT 0,
  deductions      REAL NOT NULL DEFAULT 0,
  advance_deducted REAL NOT NULL DEFAULT 0,
  net_salary      REAL NOT NULL DEFAULT 0,
  payment_method  TEXT DEFAULT 'cash',
  bank_reference  TEXT,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','paid','cancelled')),
  notes           TEXT,
  created_by      TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, employee_id, payment_month)
);

-- ============================================================
-- TABLE: salary_advances
-- ============================================================
CREATE TABLE IF NOT EXISTS salary_advances (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id),
  employee_id     TEXT NOT NULL REFERENCES employees(id),
  advance_date    TEXT NOT NULL,
  amount          REAL NOT NULL,
  reason          TEXT,
  recovered_amount REAL NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','fully_recovered','cancelled')),
  notes           TEXT,
  created_by      TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_employees_company    ON employees(company_id);
CREATE INDEX IF NOT EXISTS idx_employees_industry   ON employees(industry);
CREATE INDEX IF NOT EXISTS idx_employees_status     ON employees(status);
CREATE INDEX IF NOT EXISTS idx_employees_code       ON employees(employee_code);

CREATE INDEX IF NOT EXISTS idx_attendance_company   ON attendance(company_id);
CREATE INDEX IF NOT EXISTS idx_attendance_employee  ON attendance(employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date      ON attendance(date);

CREATE INDEX IF NOT EXISTS idx_salary_company       ON salary_payments(company_id);
CREATE INDEX IF NOT EXISTS idx_salary_employee      ON salary_payments(employee_id);
CREATE INDEX IF NOT EXISTS idx_salary_month         ON salary_payments(payment_month);

CREATE INDEX IF NOT EXISTS idx_advances_company     ON salary_advances(company_id);
CREATE INDEX IF NOT EXISTS idx_advances_employee    ON salary_advances(employee_id);
