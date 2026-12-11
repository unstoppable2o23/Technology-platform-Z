-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'STUDENT',
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CounsellorProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "urlId" TEXT NOT NULL,
    "organisation" TEXT,
    "specialisation" TEXT,
    "bio" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CounsellorProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "features" TEXT NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "targetUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "feature" TEXT,
    "oldValue" TEXT,
    "newValue" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "educationLevel" TEXT,
    "currentQualification" TEXT,
    "fieldOfInterest" TEXT,
    "preferredCountries" TEXT,
    "budgetRange" TEXT,
    "careerGoals" TEXT,
    "testScores" TEXT,
    "phone" TEXT,
    "preferredChannel" TEXT,
    "currentGrade" TEXT,
    "schoolName" TEXT,
    "educationBoard" TEXT,
    "gpaOrScores" TEXT,
    "parentName" TEXT,
    "parentRelationship" TEXT,
    "parentPhone" TEXT,
    "parentEmail" TEXT,
    "parentInvolved" TEXT,
    "targetLevel" TEXT,
    "intendedField" TEXT,
    "examsPlanned" TEXT,
    "studyDestination" TEXT,
    "targetCountries" TEXT,
    "universityTier" TEXT,
    "intakeTerm" TEXT,
    "budgetTotal" TEXT,
    "fundingMechanism" TEXT,
    "extracurriculars" TEXT,
    "careerObjective" TEXT,
    "onboardingComplete" BOOLEAN NOT NULL DEFAULT false,
    "counsellorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Country" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "flagEmoji" TEXT,
    "region" TEXT,
    "capital" TEXT,
    "currency" TEXT,
    "language" TEXT,
    "about" TEXT NOT NULL,
    "educationSystem" TEXT NOT NULL,
    "visaProcess" TEXT NOT NULL,
    "postStudyWork" TEXT NOT NULL,
    "costOfLiving" TEXT NOT NULL,
    "tuitionRange" TEXT NOT NULL,
    "admissionCycle" TEXT NOT NULL,
    "documentsRequired" TEXT NOT NULL,
    "popularCourses" TEXT NOT NULL,
    "intakeMonths" TEXT,
    "workWhileStudy" TEXT,
    "imageUrl" TEXT,
    "whyCountry" TEXT,
    "prBenefits" TEXT,
    "inDemandOccupations" TEXT,
    "prPathways" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Country_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Course" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "field" TEXT,
    "description" TEXT NOT NULL,
    "duration" TEXT,
    "mode" TEXT,
    "countryId" TEXT,
    "careerProspects" TEXT,
    "eligibility" TEXT,
    "avgFees" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Course_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "University" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "countryId" TEXT,
    "city" TEXT,
    "website" TEXT,
    "logoUrl" TEXT,
    "imageUrl" TEXT,
    "qsRanking" INTEGER,
    "ranking" TEXT,
    "about" TEXT NOT NULL,
    "establishedYear" INTEGER,
    "type" TEXT,
    "tuitionFeeRange" TEXT,
    "admissionRequirements" TEXT,
    "popularCourses" TEXT,
    "acceptanceRate" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "University_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exam" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "conductingBody" TEXT,
    "description" TEXT NOT NULL,
    "eligibility" TEXT NOT NULL,
    "examPattern" TEXT NOT NULL,
    "syllabus" TEXT,
    "applicationProcess" TEXT NOT NULL,
    "frequency" TEXT,
    "officialWebsite" TEXT,
    "importantDates" TEXT,
    "preparationTips" TEXT,
    "avgDifficulty" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Scholarship" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT,
    "countryId" TEXT,
    "amount" TEXT,
    "eligibility" TEXT NOT NULL,
    "deadline" TEXT,
    "description" TEXT NOT NULL,
    "type" TEXT,
    "level" TEXT,
    "officialLink" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Scholarship_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PsychometricTest" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "duration" INTEGER NOT NULL,
    "totalQuestions" INTEGER NOT NULL,
    "questions" TEXT NOT NULL,
    "scoringLogic" TEXT NOT NULL,
    "reportIntro" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsychometricTest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestPurchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "paymentStatus" TEXT NOT NULL DEFAULT 'PAID',
    "transactionId" TEXT,
    "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TestPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "purchaseId" TEXT,
    "answers" TEXT NOT NULL,
    "score" DOUBLE PRECISION,
    "results" TEXT,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "TestAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "itemType" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "meta" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Career" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "icon" TEXT,
    "summary" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "workNature" TEXT NOT NULL,
    "keySkills" TEXT NOT NULL,
    "educationPath" TEXT NOT NULL,
    "careerPath" TEXT NOT NULL,
    "avgSalary" TEXT,
    "outlook" TEXT,
    "relatedFields" TEXT NOT NULL,
    "relatedExams" TEXT,
    "pros" TEXT,
    "cons" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Career_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "CounsellorProfile_userId_key" ON "CounsellorProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CounsellorProfile_urlId_key" ON "CounsellorProfile"("urlId");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_userId_key" ON "Permission"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_userId_key" ON "StudentProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Country_code_key" ON "Country"("code");

-- CreateIndex
CREATE UNIQUE INDEX "TestAttempt_purchaseId_key" ON "TestAttempt"("purchaseId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedItem_userId_itemType_itemId_key" ON "SavedItem"("userId", "itemType", "itemId");

-- CreateIndex
CREATE UNIQUE INDEX "Career_name_key" ON "Career"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Career_slug_key" ON "Career"("slug");

-- AddForeignKey
ALTER TABLE "CounsellorProfile" ADD CONSTRAINT "CounsellorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Permission" ADD CONSTRAINT "Permission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_counsellorId_fkey" FOREIGN KEY ("counsellorId") REFERENCES "CounsellorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "University" ADD CONSTRAINT "University_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Scholarship" ADD CONSTRAINT "Scholarship_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestPurchase" ADD CONSTRAINT "TestPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestPurchase" ADD CONSTRAINT "TestPurchase_testId_fkey" FOREIGN KEY ("testId") REFERENCES "PsychometricTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestAttempt" ADD CONSTRAINT "TestAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestAttempt" ADD CONSTRAINT "TestAttempt_testId_fkey" FOREIGN KEY ("testId") REFERENCES "PsychometricTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestAttempt" ADD CONSTRAINT "TestAttempt_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "TestPurchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedItem" ADD CONSTRAINT "SavedItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- Seed data: admin, counsellor, student users + profiles + permissions

-- Admin user
INSERT INTO "User" ("id", "email", "name", "password", "role", "createdAt", "updatedAt")
VALUES ('admin-cuid-001', 'admin@educompass.com', 'Admin', 'f7e66b47b37e547c9f61c50bdeb8957f:d1f884e315078317df67e345efd384dd7c59a29eb67ad08000f0d9865de7a9868dc5186d52f198a6fad4cde40c293b7481fad27f736c1c7145eb3e50e96cac11', 'ADMIN', NOW(), NOW())
ON CONFLICT ("email") DO NOTHING;

-- Counsellor user
INSERT INTO "User" ("id", "email", "name", "password", "role", "phone", "createdAt", "updatedAt")
VALUES ('counsellor-cuid-001', 'counsellor@educompass.com', 'Priya Sharma', 'e19b2c4578180ddad23127f0f0ccef0f:c4fac54202351c74e369bbf6edf2191c72ffbde0d8eb9a02ef5dd6e609785ed3d314e43c2e947735bf2b9ba3c76145975be1ab6d154eefefc53fda7b486ba97a', 'COUNSELLOR', '+91 90000 12345', NOW(), NOW())
ON CONFLICT ("email") DO NOTHING;

-- Student user
INSERT INTO "User" ("id", "email", "name", "password", "role", "phone", "createdAt", "updatedAt")
VALUES ('student-cuid-001', 'student@educompass.com', 'Demo Student', '9bee6c872c96816abb033836d2ed12bf:3e22ef901f4af54546ac6f08590fa7dca3f801e704dc2b59eac67c6a7900ba4f2792c3acbdb8784813d3107ed23ee9e9b8403efe8b097b6cfef8d5948d301062', 'STUDENT', '+91 98765 43210', NOW(), NOW())
ON CONFLICT ("email") DO NOTHING;

-- Counsellor profile (with unique URL ID)
INSERT INTO "CounsellorProfile" ("id", "userId", "urlId", "organisation", "specialisation", "bio", "isActive", "createdAt", "updatedAt")
VALUES ('cp-cuid-001', 'counsellor-cuid-001', 'c-0cae5a8ff722f6d03cd3e9d6', 'EduCompass Guidance Centre', 'Career & Study Abroad', 'Senior education counsellor helping students navigate international universities and career paths.', true, NOW(), NOW())
ON CONFLICT ("userId") DO NOTHING;

-- Student profile (linked to counsellor)
INSERT INTO "StudentProfile" ("id", "userId", "educationLevel", "currentQualification", "fieldOfInterest", "preferredCountries", "budgetRange", "careerGoals", "onboardingComplete", "counsellorId", "createdAt", "updatedAt")
VALUES ('sp-cuid-001', 'student-cuid-001', '12th', 'Science (PCM)', 'Engineering, Computer Science', 'USA, Germany, Canada', '20-40 Lakhs INR/year', 'Software Engineer / Data Scientist', false, 'cp-cuid-001', NOW(), NOW())
ON CONFLICT ("userId") DO NOTHING;

-- Permissions for counsellor (Test Interpreter ON by default)
INSERT INTO "Permission" ("id", "userId", "features", "createdAt", "updatedAt")
VALUES ('perm-counsellor-001', 'counsellor-cuid-001', '{"test_interpreter":true,"student_management":true,"student_profile_access":true,"assessment_reports":true,"student_progress_tracking":true,"counsellor_tools":true}', NOW(), NOW())
ON CONFLICT ("userId") DO NOTHING;

-- Permissions for student
INSERT INTO "Permission" ("id", "userId", "features", "createdAt", "updatedAt")
VALUES ('perm-student-001', 'student-cuid-001', '{"test_interpreter":true,"student_profile":true,"assessment_reports":true,"academic_information":true,"progress_tracking":true,"mock_tests":true,"career_matching":true}', NOW(), NOW())
ON CONFLICT ("userId") DO NOTHING;
