-- STEP 1: Disable Row Level Security on all tables (so Prisma can read/write)
ALTER TABLE "User" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "CounsellorProfile" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "StudentProfile" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Permission" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Country" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Course" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "University" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Exam" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Scholarship" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "PsychometricTest" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "TestPurchase" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "TestAttempt" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "SavedItem" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Career" DISABLE ROW LEVEL SECURITY;

-- STEP 2: Insert seed data

-- Admin user
INSERT INTO "User" ("id", "email", "name", "password", "role", "createdAt", "updatedAt")
VALUES ('admin-cuid-001', 'admin@educompass.com', 'Admin', '6bf78e8b13d81c5a93d3b60855832f69:ba840f52cad7cebf61b2ac0a8874bb3c30866070fb638bc7bd031213d21b5c12ce000f678f10ead7f68a4cd3a9febf1678e678c2ec48ea9c617f3b8976cc47ce', 'ADMIN', NOW(), NOW())
ON CONFLICT ("email") DO NOTHING;

-- Counsellor user
INSERT INTO "User" ("id", "email", "name", "password", "role", "phone", "createdAt", "updatedAt")
VALUES ('counsellor-cuid-001', 'counsellor@educompass.com', 'Priya Sharma', 'a1cd2ab9deaf8537b2a1066a00d8dbeb:7ce369a4fc6158265d15a8591f57c1d032d3e0959f7a855ecbebfeb0d94fb3ed2acc2bda340a48f31552ff4a792466383224305329994b2c8642b46e8734e79f', 'COUNSELLOR', '+91 90000 12345', NOW(), NOW())
ON CONFLICT ("email") DO NOTHING;

-- Student user
INSERT INTO "User" ("id", "email", "name", "password", "role", "phone", "createdAt", "updatedAt")
VALUES ('student-cuid-001', 'student@educompass.com', 'Demo Student', '579701a784a6a4bc736d89ee42c9d2fb:2964ed8efa84ed51f76b2399003a164986d945056c6984b8cf43c44df4d3391266e42792590f990c3c199d586108510a4982cf293032f90e6a842a762187dcc3', 'STUDENT', '+91 98765 43210', NOW(), NOW())
ON CONFLICT ("email") DO NOTHING;

-- Counsellor profile
INSERT INTO "CounsellorProfile" ("id", "userId", "urlId", "organisation", "specialisation", "bio", "isActive", "createdAt", "updatedAt")
VALUES ('cp-cuid-001', 'counsellor-cuid-001', 'c-ac1677aa230e23d567b2161e', 'EduCompass Guidance Centre', 'Career & Study Abroad', 'Senior education counsellor.', true, NOW(), NOW())
ON CONFLICT ("userId") DO NOTHING;

-- Student profile (linked to counsellor)
INSERT INTO "StudentProfile" ("id", "userId", "educationLevel", "currentQualification", "fieldOfInterest", "preferredCountries", "budgetRange", "careerGoals", "onboardingComplete", "counsellorId", "createdAt", "updatedAt")
VALUES ('sp-cuid-001', 'student-cuid-001', '12th', 'Science (PCM)', 'Engineering, Computer Science', 'USA, Germany, Canada', '20-40 Lakhs INR/year', 'Software Engineer', false, 'cp-cuid-001', NOW(), NOW())
ON CONFLICT ("userId") DO NOTHING;

-- Permissions for counsellor (Test Interpreter ON by default)
INSERT INTO "Permission" ("id", "userId", "features", "createdAt", "updatedAt")
VALUES ('perm-c-001', 'counsellor-cuid-001', '{"test_interpreter":true,"student_management":true,"student_profile_access":true,"assessment_reports":true,"student_progress_tracking":true,"counsellor_tools":true}', NOW(), NOW())
ON CONFLICT ("userId") DO NOTHING;

-- Permissions for student
INSERT INTO "Permission" ("id", "userId", "features", "createdAt", "updatedAt")
VALUES ('perm-s-001', 'student-cuid-001', '{"test_interpreter":true,"student_profile":true,"assessment_reports":true,"academic_information":true,"progress_tracking":true,"mock_tests":true,"career_matching":true}', NOW(), NOW())
ON CONFLICT ("userId") DO NOTHING;

-- STEP 3: Verify the data was inserted
SELECT 'Users:' as label, count(*) as count FROM "User"
UNION ALL SELECT 'Counsellors:', count(*) FROM "CounsellorProfile"
UNION ALL SELECT 'Students:', count(*) FROM "StudentProfile"
UNION ALL SELECT 'Permissions:', count(*) FROM "Permission";
