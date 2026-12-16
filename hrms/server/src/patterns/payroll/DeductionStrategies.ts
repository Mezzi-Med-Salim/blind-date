import { PayComponentStrategy, PayrollContext } from './PayComponentStrategy';

export interface TaxBracket {
  upTo: number; // upper bound of the bracket (monthly), Infinity for the last one
  rate: number;
}

/** Progressive monthly income tax applied on gross pay. */
export class IncomeTaxStrategy implements PayComponentStrategy {
  readonly name = 'Income Tax';
  readonly kind = 'deduction' as const;

  static readonly DEFAULT_BRACKETS: TaxBracket[] = [
    { upTo: 1000, rate: 0 },
    { upTo: 4000, rate: 0.1 },
    { upTo: 8000, rate: 0.2 },
    { upTo: Infinity, rate: 0.3 },
  ];

  constructor(private readonly brackets: TaxBracket[] = IncomeTaxStrategy.DEFAULT_BRACKETS) {}

  calculate(ctx: PayrollContext): number {
    const taxable = ctx.gross ?? ctx.monthlyBase;
    let remaining = taxable;
    let lower = 0;
    let tax = 0;
    for (const bracket of this.brackets) {
      if (remaining <= 0) break;
      const width = bracket.upTo - lower;
      const inBracket = Math.min(remaining, width);
      tax += inBracket * bracket.rate;
      remaining -= inBracket;
      lower = bracket.upTo;
    }
    return tax;
  }
}

export class SocialSecurityStrategy implements PayComponentStrategy {
  readonly name = 'Social Security';
  readonly kind = 'deduction' as const;

  constructor(private readonly rate = 0.05) {}

  calculate(ctx: PayrollContext): number {
    return ctx.monthlyBase * this.rate;
  }
}

/** Unpaid absence: one daily rate per absent day. */
export class AbsenceDeductionStrategy implements PayComponentStrategy {
  readonly name = 'Unpaid Absence';
  readonly kind = 'deduction' as const;

  calculate(ctx: PayrollContext): number {
    if (ctx.workingDays <= 0 || ctx.absentDays <= 0) return 0;
    return (ctx.monthlyBase / ctx.workingDays) * ctx.absentDays;
  }
}

/** Flat penalty for every late arrival beyond a tolerance. */
export class LatenessDeductionStrategy implements PayComponentStrategy {
  readonly name = 'Lateness Penalty';
  readonly kind = 'deduction' as const;

  constructor(
    private readonly tolerance = 3,
    private readonly penalty = 15,
  ) {}

  calculate(ctx: PayrollContext): number {
    return Math.max(0, ctx.lateDays - this.tolerance) * this.penalty;
  }
}
