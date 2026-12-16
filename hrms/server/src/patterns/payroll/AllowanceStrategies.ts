import { PayComponentStrategy, PayrollContext } from './PayComponentStrategy';

export class HousingAllowanceStrategy implements PayComponentStrategy {
  readonly name = 'Housing Allowance';
  readonly kind = 'allowance' as const;

  constructor(private readonly rate = 0.1) {}

  calculate(ctx: PayrollContext): number {
    return ctx.monthlyBase * this.rate;
  }
}

export class TransportAllowanceStrategy implements PayComponentStrategy {
  readonly name = 'Transport Allowance';
  readonly kind = 'allowance' as const;

  constructor(private readonly amount = 150) {}

  calculate(): number {
    return this.amount;
  }
}

/** Rewards tenure: a percentage of base per completed year of service, capped. */
export class SeniorityAllowanceStrategy implements PayComponentStrategy {
  readonly name = 'Seniority Allowance';
  readonly kind = 'allowance' as const;

  constructor(
    private readonly ratePerYear = 0.01,
    private readonly maxRate = 0.1,
  ) {}

  calculate(ctx: PayrollContext): number {
    const msPerYear = 365.25 * 24 * 60 * 60 * 1000;
    const years = Math.floor((ctx.periodEnd.getTime() - ctx.joinDate.getTime()) / msPerYear);
    if (years <= 0) return 0;
    return ctx.monthlyBase * Math.min(this.maxRate, years * this.ratePerYear);
  }
}
