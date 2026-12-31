-- ============================================================================
-- PHASE 5 — COMMERCIALISATION: REVERSAL of phase5-postgres-up.sql
-- ============================================================================
-- Drops every Phase 5 commercialisation object in dependency-safe order.
-- Data loss warning: subscription/invoice/payment HISTORY is destroyed —
-- export financial records first if they exist.
-- ============================================================================

DROP INDEX IF EXISTS "SubscriptionNotification_type_status_idx";
DROP INDEX IF EXISTS "SubscriptionNotification_institutionId_createdAt_idx";
DROP TABLE IF EXISTS "SubscriptionNotification";

DROP INDEX IF EXISTS "PaymentWebhookEvent_provider_eventId_key";
DROP TABLE IF EXISTS "PaymentWebhookEvent";

DROP INDEX IF EXISTS "BillingProfile_institutionId_key";
DROP TABLE IF EXISTS "BillingProfile";

DROP INDEX IF EXISTS "Invoice_status_idx";
DROP INDEX IF EXISTS "Invoice_institutionId_issuedAt_idx";
DROP INDEX IF EXISTS "Invoice_paymentId_key";
DROP INDEX IF EXISTS "Invoice_number_key";
DROP TABLE IF EXISTS "Invoice";

DROP INDEX IF EXISTS "Payment_subscriptionId_idx";
DROP INDEX IF EXISTS "Payment_status_idx";
DROP INDEX IF EXISTS "Payment_institutionId_createdAt_idx";
DROP INDEX IF EXISTS "Payment_provider_providerPaymentId_key";
DROP INDEX IF EXISTS "Payment_idempotencyKey_key";
DROP TABLE IF EXISTS "Payment";

DROP INDEX IF EXISTS "SubscriptionHistory_institutionId_createdAt_idx";
DROP INDEX IF EXISTS "SubscriptionHistory_subscriptionId_createdAt_idx";
DROP TABLE IF EXISTS "SubscriptionHistory";

DROP INDEX IF EXISTS "InstitutionSubscription_currentPeriodEnd_idx";
DROP INDEX IF EXISTS "InstitutionSubscription_planId_status_idx";
DROP INDEX IF EXISTS "InstitutionSubscription_status_idx";
DROP INDEX IF EXISTS "InstitutionSubscription_institutionId_key";
DROP TABLE IF EXISTS "InstitutionSubscription";

DROP INDEX IF EXISTS "SubscriptionPlan_status_displayOrder_idx";
DROP INDEX IF EXISTS "SubscriptionPlan_code_key";
DROP TABLE IF EXISTS "SubscriptionPlan";
