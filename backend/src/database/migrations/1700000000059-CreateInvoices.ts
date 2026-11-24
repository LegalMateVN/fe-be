import { MigrationInterface, QueryRunner } from 'typeorm';

// The VAT invoices the platform issues clients for completed consultations
// (src/modules/invoice). InvoiceSeries hands out invoice numbers: one row per
// series (ký hiệu, which carries the year), its counter bumped under the row
// lock of an upsert, so numbers are consecutive with no gaps even when two
// consultations complete at once. A consultation has one live invoice; a
// replaced or cancelled one stays, as accounting records do.
export class CreateInvoices1700000000059 implements MigrationInterface {
  name = 'CreateInvoices1700000000059';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "InvoiceSeries" (
        "series" character varying(7) PRIMARY KEY,
        "lastNumber" integer NOT NULL CHECK ("lastNumber" > 0)
      )
    `);
    await queryRunner.query(
      `CREATE TYPE "public"."invoices_status_enum" AS ENUM('issued', 'cancelled', 'replaced')`,
    );
    await queryRunner.query(`
      CREATE TABLE "Invoices" (
        "id" SERIAL PRIMARY KEY,
        "series" character varying(7) NOT NULL REFERENCES "InvoiceSeries"("series") ON DELETE RESTRICT,
        "number" integer NOT NULL CHECK ("number" > 0),
        "lookupCode" character varying(12) NOT NULL UNIQUE,
        "provider" character varying(32) NOT NULL DEFAULT 'internal',
        "consultationId" integer NOT NULL REFERENCES "Consultations"("id") ON DELETE RESTRICT,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "issuedAt" TIMESTAMPTZ NOT NULL,
        "sellerName" character varying NOT NULL,
        "sellerTaxCode" character varying,
        "sellerAddress" character varying,
        "sellerPhone" character varying,
        "sellerEmail" character varying,
        "buyerName" character varying NOT NULL,
        "buyerEmail" character varying NOT NULL,
        "itemName" text NOT NULL,
        "amountBeforeTax" bigint NOT NULL CHECK ("amountBeforeTax" >= 0),
        "vatPercent" numeric(5,2) NOT NULL CHECK ("vatPercent" >= 0),
        "vatAmount" bigint NOT NULL CHECK ("vatAmount" >= 0),
        "totalAmount" bigint NOT NULL CHECK ("totalAmount" > 0),
        "status" "public"."invoices_status_enum" NOT NULL DEFAULT 'issued',
        "cancelledAt" TIMESTAMPTZ,
        "cancelReason" text,
        "replacesInvoiceId" integer REFERENCES "Invoices"("id") ON DELETE RESTRICT,
        "emailedAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_Invoices_series_number" UNIQUE ("series", "number"),
        CONSTRAINT "CHK_Invoices_split" CHECK ("amountBeforeTax" + "vatAmount" = "totalAmount"),
        CONSTRAINT "CHK_Invoices_cancelled" CHECK (("status" = 'issued') = ("cancelledAt" IS NULL))
      )
    `);
    // One live invoice per consultation; also what makes issuing idempotent.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_Invoices_consultation_live" ON "Invoices" ("consultationId") WHERE "status" = 'issued'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_Invoices_user_issuedAt" ON "Invoices" ("userId", "issuedAt" DESC)`,
    );
    // The mail job's scan.
    await queryRunner.query(
      `CREATE INDEX "IDX_Invoices_not_emailed" ON "Invoices" ("createdAt") WHERE "emailedAt" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "Invoices"`);
    await queryRunner.query(`DROP TYPE "public"."invoices_status_enum"`);
    await queryRunner.query(`DROP TABLE "InvoiceSeries"`);
  }
}
