import { PayComponentStrategy, PayrollContext } from './PayComponentStrategy';
import {
  HousingAllowanceStrategy,
  SeniorityAllowanceStrategy,
  TransportAllowanceStrategy,
} from './AllowanceStrategies';
import {
  AbsenceDeductionStrategy,
  IncomeTaxStrategy,
  LatenessDeductionStrategy,
  SocialSecurityStrategy,
} from './DeductionStrategies';

export interface PayLine {
  name: string;
  amount: number;
}

export interface PayrollResult {
  base: number;
  allowances: number;
  deductions: number;
  net: number;
  breakdown: { allowances: PayLine[]; deductions: PayLine[] };
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Context of the Strategy pattern: computes a payslip by running every registered
 * allowance strategy, then every deduction strategy (which can see the gross amount).
 */
export class PayrollCalculator {
  private readonly strategies: PayComponentStrategy[] = [];

  constructor(strategies: PayComponentStrategy[] = []) {
    strategies.forEach((s) => this.addStrategy(s));
  }

  static withDefaults(): PayrollCalculator {
    return new PayrollCalculator([
      new HousingAllowanceStrategy(),
      new TransportAllowanceStrategy(),
      new SeniorityAllowanceStrategy(),
      new IncomeTaxStrategy(),
      new SocialSecurityStrategy(),
      new AbsenceDeductionStrategy(),
      new LatenessDeductionStrategy(),
    ]);
  }

  addStrategy(strategy: PayComponentStrategy): this {
    this.strategies.push(strategy);
    return this;
  }

  removeStrategy(name: string): this {
    const index = this.strategies.findIndex((s) => s.name === name);
    if (index >= 0) this.strategies.splice(index, 1);
    return this;
  }

  getStrategies(): readonly PayComponentStrategy[] {
    return this.strategies;
  }

  calculate(context: Omit<PayrollContext, 'gross'>): PayrollResult {
    const base = round2(context.monthlyBase);
    const allowanceLines = this.run('allowance', context);
    const allowances = round2(allowanceLines.reduce((sum, l) => sum + l.amount, 0));

    const deductionContext: PayrollContext = { ...context, gross: base + allowances };
    const deductionLines = this.run('deduction', deductionContext);
    const deductions = round2(deductionLines.reduce((sum, l) => sum + l.amount, 0));

    return {
      base,
      allowances,
      deductions,
      net: round2(Math.max(0, base + allowances - deductions)),
      breakdown: { allowances: allowanceLines, deductions: deductionLines },
    };
  }

  private run(kind: PayComponentStrategy['kind'], context: PayrollContext): PayLine[] {
    return this.strategies
      .filter((s) => s.kind === kind)
      .map((s) => ({ name: s.name, amount: round2(s.calculate(context)) }))
      .filter((line) => line.amount > 0);
  }
}
