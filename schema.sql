-- Doctor Clinic Management Database Schema

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('doctor', 'receptionist')),
  full_name TEXT NOT NULL,
  email TEXT,
  mobile TEXT,
  qualification TEXT,
  registration_number TEXT,
  specialization TEXT,
  clinic_logo TEXT,
  digital_signature TEXT,
  assigned_branch_id INTEGER,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (assigned_branch_id) REFERENCES branches(id)
);

CREATE TABLE IF NOT EXISTS branches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  address TEXT,
  contact_number TEXT,
  email TEXT,
  clinic_timing TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS patients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  gender TEXT,
  date_of_birth TEXT,
  age INTEGER,
  mobile TEXT,
  alternate_mobile TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  blood_group TEXT,
  occupation TEXT,
  emergency_contact TEXT,
  allergies TEXT,
  chronic_diseases TEXT,
  previous_surgery TEXT,
  current_medication TEXT,
  medical_remarks TEXT,
  is_returning INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prescription_number TEXT NOT NULL UNIQUE,
  patient_id INTEGER NOT NULL,
  doctor_id INTEGER NOT NULL,
  branch_id INTEGER,
  symptoms TEXT,
  diagnosis TEXT,
  investigations TEXT,
  advice TEXT,
  medicines TEXT,
  additional_notes TEXT,
  follow_up_date TEXT,
  doctor_notes TEXT,
  barcode TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (doctor_id) REFERENCES users(id),
  FOREIGN KEY (branch_id) REFERENCES branches(id)
);

CREATE TABLE IF NOT EXISTS fees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL,
  doctor_id INTEGER NOT NULL,
  branch_id INTEGER,
  consultation_fee REAL DEFAULT 0,
  additional_charges REAL DEFAULT 0,
  discount REAL DEFAULT 0,
  total_amount REAL NOT NULL,
  payment_method TEXT CHECK(payment_method IN ('cash', 'upi', 'card', 'bank_transfer')),
  receipt_number TEXT NOT NULL UNIQUE,
  collected_by INTEGER,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (doctor_id) REFERENCES users(id),
  FOREIGN KEY (branch_id) REFERENCES branches(id),
  FOREIGN KEY (collected_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS medicines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  medicine_name TEXT NOT NULL,
  generic_name TEXT,
  brand_name TEXT,
  manufacturer TEXT,
  category TEXT,
  composition TEXT,
  strength TEXT,
  uses TEXT,
  side_effects TEXT,
  contraindications TEXT,
  storage_instructions TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  author TEXT,
  publisher TEXT,
  edition TEXT,
  category TEXT,
  description TEXT,
  pdf_url TEXT,
  cover_image TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL,
  branch_id INTEGER,
  token_number INTEGER NOT NULL,
  status TEXT DEFAULT 'waiting' CHECK(status IN ('waiting', 'in_progress', 'completed', 'cancelled')),
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (branch_id) REFERENCES branches(id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_patients_patient_id ON patients(patient_id);
CREATE INDEX IF NOT EXISTS idx_patients_mobile ON patients(mobile);
CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(full_name);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON prescriptions(patient_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_number ON prescriptions(prescription_number);
CREATE INDEX IF NOT EXISTS idx_fees_patient ON fees(patient_id);
CREATE INDEX IF NOT EXISTS idx_fees_date ON fees(created_at);
CREATE INDEX IF NOT EXISTS idx_tokens_date_status ON tokens(created_at, status);
