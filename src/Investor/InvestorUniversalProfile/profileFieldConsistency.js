// Keep legacy saved answers while asking each question in one section only.
export const requirementFields = [
  { key: 'minimumBigScore', label: 'Minimum BIG Score', max: 100, hint: 'Out of 100. Leave blank to use the platform default of 75.' },
  { key: 'minimumComplianceScore', label: 'Minimum Compliance Score', max: 100, hint: 'Out of 100. Leave blank for no extra minimum.' },
  { key: 'minimumFinancialStrength', label: 'Minimum Financial Strength (Capital Appeal)', max: 100, hint: 'Out of 100. Leave blank for no extra minimum.' },
  { key: 'minimumOperationalStrength', label: 'Minimum Operational Strength', max: 100, hint: 'Out of 100. Leave blank for no extra minimum.' },
  { key: 'minimumRevenue', label: 'Minimum Annual Revenue (R)', hint: 'Leave blank if not required.' },
  { key: 'minimumYearsTrading', label: 'Minimum Years Trading', hint: 'Leave blank if not required.' },
];
export const legacyStageOptions = [
  { value: 'ideation', label: 'Ideation Stage' },
  { value: 'prototype', label: 'Prototype / MVP Stage' },
  { value: 'startup', label: 'Startup Stage' },
  { value: 'early-growth', label: 'Early Growth Stage' },
  { value: 'growth', label: 'Growth Stage' },
  { value: 'scale-up', label: 'Scale-up Stage' },
  { value: 'mature', label: 'Mature Business' },
];
const filled = value => value !== undefined && value !== null && value !== '';
const amount = value => {
  const cleaned = String(value ?? '').replace(/[R,\s]/gi, '');
  const number = Number(cleaned);
  return cleaned && Number.isFinite(number) && number >= 0 ? number : null;
};
export function fundSizeCategory(size) {
  const number = amount(size);
  if (number === null) return '';
  if (number < 100000000) return 'Micro';
  if (number < 500000000) return 'Small';
  if (number <= 1000000000) return 'Mid';
  return 'Large';
}
const structures = { 'Closed-end Fund':'Closed-end', 'Open-end Fund':'Open-end', 'Evergreen Fund':'Evergreen', 'Hybrid Structure':'Hybrid' };
export function normaliseInvestorProfile(profile = {}) {
  const preferences = { ...(profile.generalInvestmentPreference || {}) };
  const requirements = { ...(profile.investmentRequirements || {}) };
  requirementFields.forEach(({ key }) => {
    // A saved blank or zero is intentional; never replace it with a stale answer.
    if (!Object.prototype.hasOwnProperty.call(requirements, key) && Object.prototype.hasOwnProperty.call(preferences, key)) requirements[key] = preferences[key];
    if (Object.prototype.hasOwnProperty.call(requirements, key)) preferences[key] = requirements[key];
  });
  const details = { ...(profile.fundDetails || {}) };
  const overview = { ...(profile.fundManageOverview || {}) };
  if (preferences._consolidatedFieldsVersion !== 1 && !filled(overview.taxNumber) && filled(profile.legalCompliance?.taxNumber)) overview.taxNumber = profile.legalCompliance.taxNumber;
  if (preferences._consolidatedFieldsVersion !== 1 && !filled(overview.vatRegistrationNumbers) && filled(profile.legalCompliance?.vatNumber)) overview.vatRegistrationNumbers = profile.legalCompliance.vatNumber;
  const oldStage = profile.investmentRequirements?.businessStage;
  const migrateLegacy = preferences._consolidatedFieldsVersion !== 1;
  // Only fill a missing canonical selection. Keep old saved answers for compatibility.
  if (migrateLegacy && (!Array.isArray(preferences.investmentStage) || !preferences.investmentStage.length)) {
    if (filled(oldStage)) preferences.investmentStage = [oldStage];
  }
  const funds = Array.isArray(details.funds) ? details.funds : [];
  details.funds = funds.map(fund => ({ ...fund }));
  const hasLegacy = ['fundStructure','minimumTicketSize','maximumTicketSize'].some(key => filled(preferences[key]));
  if (migrateLegacy && !funds.length && hasLegacy) details.funds = [{ name: '', fundStructure: structures[preferences.fundStructure] || preferences.fundStructure || '', minimumTicket: preferences.minimumTicketSize ?? '', maximumTicket: preferences.maximumTicketSize ?? '' }];
  if (migrateLegacy && details.funds.length === 1) {
    const fund = details.funds[0];
    if (!filled(fund.fundStructure)) fund.fundStructure = structures[preferences.fundStructure] || preferences.fundStructure || '';
    if (!filled(fund.minimumTicket)) fund.minimumTicket = preferences.minimumTicketSize ?? '';
    if (!filled(fund.maximumTicket)) fund.maximumTicket = preferences.maximumTicketSize ?? '';
  }
  details.funds = details.funds.map(fund => ({ ...fund, ...(filled(fund.size) ? { fundSizeCategory: fundSizeCategory(fund.size) } : {}) }));
  preferences._consolidatedFieldsVersion = 1;
  return { ...profile, investmentRequirements: requirements, fundManageOverview: overview, generalInvestmentPreference: preferences, fundDetails: details };
}
