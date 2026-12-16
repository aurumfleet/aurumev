export type FranchiseEvUnits = 25 | 50 | 100;

export interface FranchisePlanConfig {
  readonly evUnits: FranchiseEvUnits;
  readonly badgeLabel?: string;
  readonly vehicleValue: number;
  readonly setupCost: number;
  readonly totalPlanValue: number;
  readonly monthlyRental: number;
  readonly rentalPerEv: number;
  readonly fiveYearRoiPercent: number;
}

export const FRANCHISE_AT_A_GLANCE = {
  aurumRatePerEv: 73_500,
  rateBreakdown: "₹70,000 + 5% GST",
  fleetOptionsLabel: "25 • 50 • 100 EVs",
  rentalRangeLabel: "₹5,200 – ₹6,400",
  tenureYears: 5,
  tenureMonths: 60,
} as const;

export const FRANCHISE_PLANS: readonly FranchisePlanConfig[] = [
  {
    evUnits: 25,
    badgeLabel: "City Starter",
    vehicleValue: 1_837_500,
    setupCost: 250_000,
    totalPlanValue: 2_087_500,
    monthlyRental: 130_000,
    rentalPerEv: 5_200,
    fiveYearRoiPercent: 273,
  },
  {
    evUnits: 50,
    badgeLabel: "Growth Hub",
    vehicleValue: 3_675_000,
    setupCost: 500_000,
    totalPlanValue: 4_175_000,
    monthlyRental: 300_000,
    rentalPerEv: 6_000,
    fiveYearRoiPercent: 331,
  },
  {
    evUnits: 100,
    badgeLabel: "Flagship Scale",
    vehicleValue: 7_350_000,
    setupCost: 700_000,
    totalPlanValue: 8_050_000,
    monthlyRental: 640_000,
    rentalPerEv: 6_400,
    fiveYearRoiPercent: 377,
  },
] as const;
