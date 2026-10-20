import { ValueTransformer } from 'typeorm';

// The pg driver returns bigint and numeric columns as strings, since in
// general they can exceed JS's safe integer range. Every value stored this
// way here (VND amounts, percentages, ratings) stays far below 2^53, so
// converting to number is safe and keeps arithmetic and JSON simple.
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? value : Number(value),
};
