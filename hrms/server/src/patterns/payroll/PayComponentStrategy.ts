export interface PayrollContext {
  /** Monthly base salary (annual salary / 12). */
  monthlyBase: number;
  joinDate: Date;
  /** Last day of the payroll month, used for seniority calculations. */
  periodEnd: Date;
  workingDays: number;
  absentDays: number;
  lateDays: number;
  /** Base + allowances. Filled in by the calculator before deductions run. */
  gross?: number;
}

export type PayComponentKind = 'allowance' | 'deduction';

/** Strategy interface: every allowance or deduction rule implements it. */
export interface PayComponentStrategy {
  readonly name: string;
  readonly kind: PayComponentKind;
  calculate(context: PayrollContext): number;
}
