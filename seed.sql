-- Seed Data

-- Default Doctor (password: doctor123)
INSERT INTO users (username, password, role, full_name, email, qualification, specialization, is_active)
VALUES ('doctor', '8ce5ff8f7691f171366cf46b82e1d1edfa8bccf0c356c400840818becab6b974', 'doctor', 'Dr. Admin', 'doctor@clinic.com', 'MBBS, MD', 'General Medicine', 1);

-- Default Branch
INSERT INTO branches (name, address, contact_number, email, clinic_timing)
VALUES ('Main Clinic', '123 Medical Center Road', '9876543210', 'clinic@doctor.com', 'Mon-Sat: 9:00 AM - 6:00 PM');

-- Sample Receptionist (password: receptionist123)
INSERT INTO users (username, password, role, full_name, email, mobile, assigned_branch_id, is_active)
VALUES ('receptionist', '2b6f400603c098de1969fd458335e15f2f517e3e501d60dd28a2fa4293ac97de', 'receptionist', 'Receptionist One', 'reception@clinic.com', '9876543211', 1, 1);

-- Sample Medicines
INSERT INTO medicines (medicine_name, generic_name, brand_name, manufacturer, category, composition, strength, uses, side_effects)
VALUES ('Paracetamol', 'Acetaminophen', 'Crocin', 'GSK', 'Analgesic', 'Acetaminophen', '500mg', 'Fever, Pain relief', 'Nausea');

INSERT INTO medicines (medicine_name, generic_name, brand_name, manufacturer, category, composition, strength, uses, side_effects)
VALUES ('Amoxicillin', 'Amoxicillin', 'Amoxicillin', 'Cipla', 'Antibiotic', 'Amoxicillin', '500mg', 'Bacterial infections', 'Diarrhea');

INSERT INTO medicines (medicine_name, generic_name, brand_name, manufacturer, category, composition, strength, uses, side_effects)
VALUES ('Omeprazole', 'Omeprazole', 'Omez', 'Dr Reddys', 'Antacid', 'Omeprazole', '20mg', 'Acidity, GERD', 'Headache');

INSERT INTO medicines (medicine_name, generic_name, brand_name, manufacturer, category, composition, strength, uses, side_effects)
VALUES ('Cetirizine', 'Cetirizine', 'Zyrtec', 'UCB', 'Antihistamine', 'Cetirizine', '10mg', 'Allergy, Sneezing', 'Drowsiness');

INSERT INTO medicines (medicine_name, generic_name, brand_name, manufacturer, category, composition, strength, uses, side_effects)
VALUES ('Metformin', 'Metformin', 'Glycomet', 'USV', 'Antidiabetic', 'Metformin', '500mg', 'Type 2 Diabetes', 'Nausea');

-- Sample Books
INSERT INTO books (title, author, publisher, edition, category, description)
VALUES ('Harrisons Principles of Internal Medicine', 'Dennis L. Kasper', 'McGraw-Hill', '21st Edition', 'General Medicine', 'Gold standard in internal medicine');

INSERT INTO books (title, author, publisher, edition, category, description)
VALUES ('Bailey and Loves Short Practice of Surgery', 'Norman S. Williams', 'CRC Press', '28th Edition', 'Surgery', 'Classic surgery textbook');

INSERT INTO books (title, author, publisher, edition, category, description)
VALUES ('Nelson Textbook of Pediatrics', 'Robert M. Kliegman', 'Elsevier', '22nd Edition', 'Pediatrics', 'Comprehensive pediatrics reference');
