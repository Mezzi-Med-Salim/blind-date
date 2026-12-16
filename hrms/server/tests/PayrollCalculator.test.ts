import {
  AbsenceDeductionStrategy,
  HousingAllowanceStrategy,
  IncomeTaxStrategy,
  LatenessDeductionStrategy,
  PayComponentStrategy,
  PayrollCalculator,
  SeniorityAllowanceStrategy,
  SocialSecurityStrategy,
  TransportAllowanceStrategy,
} from '../src/patterns/payroll';

const baseContext = {
  monthlyBase: 5000,
  joinDate: new Date('2020-01-01'),
  periodEnd: new Date('2026-12-31'),
  workingDays: 20,
  absentDays: 0,
  lateDays: 0,
};

describe('Payroll strategies', () => {
  it('computes housing and transport allowances', () => {
    expect(new HousingAllowanceStrategy(0.1).calculate(baseContext)).toBe(500);
    expect(new TransportAllowanceStrategy(150).calculate()).toBe(150);
  });

  it('caps the seniority allowance', () => {
    const strategy = new SeniorityAllowanceStrategy(0.01, 0.05);
    expect(strategy.calculate(baseContext)).toBe(250); // 6 years, capped at 5%
    expect(strategy.calculate({ ...baseContext, joinDate: new Date('2026-06-01') })).toBe(0);
  });

  it('applies progressive income tax brackets', () => {
    const tax = new IncomeTaxStrategy();
    // 0 on first 1000, 10% of 3000, 20% of 1000 => 300 + 200
    expect(tax.calculate({ ...baseContext, gross: 5000 })).toBeCloseTo(500);
    expect(tax.calculate({ ...baseContext, gross: 900 })).toBe(0);
    // 0 + 300 + 800 + 30% of 2000
    expect(tax.calculate({ ...baseContext, gross: 10000 })).toBeCloseTo(1700);
  });

  it('deducts absences and lateness beyond the tolerance', () => {
    expect(new AbsenceDeductionStrategy().calculate({ ...baseContext, absentDays: 2 })).toBe(500);
    expect(new LatenessDeductionStrategy(3, 15).calculate({ ...baseContext, lateDays: 5 })).toBe(30);
    expect(new LatenessDeductionStrategy(3, 15).calculate({ ...baseContext, lateDays: 2 })).toBe(0);
    expect(new SocialSecurityStrategy(0.05).calculate(baseContext)).toBe(250);
  });
});

describe('PayrollCalculator', () => {
  it('combines strategies into a payslip', () => {
    const calculator = new PayrollCalculator([
      new HousingAllowanceStrategy(0.1),
      new TransportAllowanceStrategy(100),
      new SocialSecurityStrategy(0.05),
    ]);
    const result = calculator.calculate(baseContext);
    expect(result).toEqual({
      base: 5000,
      allowances: 600,
      deductions: 250,
      net: 5350,
      breakdown: {
        allowances: [
          { name: 'Housing Allowance', amount: 500 },
          { name: 'Transport Allowance', amount: 100 },
        ],
        deductions: [{ name: 'Social Security', amount: 250 }],
      },
    });
  });

  it('lets deduction strategies see the gross amount', () => {
    const spy: PayComponentStrategy = { name: 'Spy', kind: 'deduction', calculate: jest.fn().mockReturnValue(0) };
    new PayrollCalculator([new TransportAllowanceStrategy(200), spy]).calculate(baseContext);
    expect(spy.calculate).toHaveBeenCalledWith(expect.objectContaining({ gross: 5200 }));
  });

  it('supports adding and removing strategies at runtime', () => {
    const calculator = PayrollCalculator.withDefaults();
    expect(calculator.getStrategies()).toHaveLength(7);
    calculator.removeStrategy('Income Tax');
    expect(calculator.getStrategies().map((s) => s.name)).not.toContain('Income Tax');
  });

  it('never produces a negative net salary', () => {
    const calculator = new PayrollCalculator([new AbsenceDeductionStrategy(), new SocialSecurityStrategy(0.5)]);
    expect(calculator.calculate({ ...baseContext, absentDays: 20 }).net).toBe(0);
  });
});
