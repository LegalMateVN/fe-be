import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { InvoiceStatus } from '../enums/invoice.enums';

// The VAT invoice the platform issues the client for a completed
// consultation (see InvoiceService). Everything printed on it is copied
// here when it is issued, so the PDF, rendered on demand, stays the same
// whatever changes later (the seller's details, the user's name).
@Entity('Invoices')
export class Invoice {
  @PrimaryGeneratedColumn()
  id: number;

  // Ký hiệu hóa đơn (Thông tư 78/2021, Điều 4), e.g. 1K26TLM.
  @Column({ type: 'varchar', length: 7 })
  series: string;

  // Số hóa đơn: from 1, per series (so per year).
  @Column({ type: 'int' })
  number: number;

  // Mã tra cứu: whoever has it can look the invoice up and download it,
  // like the lookup page of any e-invoice provider.
  @Column({ type: 'varchar', length: 12, unique: true })
  lookupCode: string;

  // Who issued it; only the platform itself ('internal') so far. An
  // e-invoice provider (MISA meInvoice, M-Invoice…) would be another value.
  @Column({ type: 'varchar', length: 32, default: 'internal' })
  provider: string;

  @Column()
  consultationId: number;

  // The buyer's account. A purged account's row is only anonymized
  // (AccountPurgeService), and the invoice keeps the buyer's name and email:
  // it is an accounting record, kept like the consultation itself.
  @Column()
  userId: number;

  @Column({ type: 'timestamptz' })
  issuedAt: Date;

  @Column()
  sellerName: string;

  @Column({ type: 'varchar', nullable: true })
  sellerTaxCode: string | null;

  @Column({ type: 'varchar', nullable: true })
  sellerAddress: string | null;

  @Column({ type: 'varchar', nullable: true })
  sellerPhone: string | null;

  @Column({ type: 'varchar', nullable: true })
  sellerEmail: string | null;

  @Column()
  buyerName: string;

  @Column()
  buyerEmail: string;

  @Column({ type: 'text' })
  itemName: string;

  // VND. amountBeforeTax + vatAmount = totalAmount, what the client paid.
  // With a voucher amountBeforeTax is after the discount: VAT is worked out
  // on the price as discounted (accountant-voucher.md § B5).
  @Column({ type: 'bigint', transformer: numericTransformer })
  amountBeforeTax: number;

  // The voucher's discount (chiết khấu thương mại), before VAT; 0 without
  // one. The service's own line is amountBeforeTax + discountAmount.
  @Column({ type: 'bigint', default: 0, transformer: numericTransformer })
  discountAmount: number;

  // The voucher as printed on the discount line, e.g. "LEGAL50K".
  @Column({ type: 'varchar', length: 160, nullable: true })
  discountLabel: string | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numericTransformer,
  })
  vatPercent: number;

  @Column({ type: 'bigint', transformer: numericTransformer })
  vatAmount: number;

  @Column({ type: 'bigint', transformer: numericTransformer })
  totalAmount: number;

  @Column({
    type: 'enum',
    enum: InvoiceStatus,
    enumName: 'invoices_status_enum',
    default: InvoiceStatus.ISSUED,
  })
  status: InvoiceStatus;

  // Set with status cancelled / replaced.
  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'text', nullable: true })
  cancelReason: string | null;

  // A replacement invoice points at the one it replaces.
  @Column({ type: 'int', nullable: true })
  replacesInvoiceId: number | null;

  // When the PDF was emailed to the buyer; the mail job retries until set.
  @Column({ type: 'timestamptz', nullable: true })
  emailedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
