/**
 * Commercial opportunities, new matches, tenders and pipeline for each example company (made-up), matching the
 * targets in each company's operating model. Ocean Blue keeps its original lists in commercial.js and pipeline.js.
 * Opportunity rows: [id, customer, need, type, value, closes, sales stage, match %, source, location, term, buyer approval]
 * Pipeline rows: [id, client, opportunity, scope, stage, probability %, R m a month, term months, start month from Jan 2027, owner, next step, when]
 */
const mkTender = (id, opp, title, customer, value, closes, site, price, lead, local, fit) => ({
  id, opp, title, customer, value, closes, site, submitted: false, price, lead, local,
  gonogo: [["We can do the work with what we have", fit[0]], ["Margin at the rates we need", fit[1]], ["Customer pays on time", fit[2]], ["Fits our strategy", fit[3]], ["Chance of winning", fit[4]]],
});

export const COMMERCIAL_BY = {
  w1: {
    opps: [
      ["O-201", "Leeuwfontein Colliery", "Second wash bay for the new workshop", "Quotation", "R6m", "20 Jan", "Application Started", 95, "Existing customer", "Mpumalanga", "36 months", "Approved vendor"],
      ["O-202", "Khutala Colliery", "Wash bay services, plant fleet", "Tender", "R18m", "5 Feb", "Shortlisted", 88, "My Opportunities: Tenders", "Mpumalanga", "36 months", "Not registered"],
      ["O-203", "Forzando North", "Degreasing before services", "Quotation", "R3m", "Feb", "Contacted", 79, "My Opportunities: Customers", "Mpumalanga", "24 months", "Registration pending"],
      ["O-204", "eMalahleni municipality", "Refuse truck washing", "Tender", "R4m", "Mar", "New Match", 71, "eTenders portal", "Mpumalanga", "24 months", "CSD registered"],
    ],
    inbox: [["N-21", "Bus operator, Witbank", "Weekly bus washing, 60 buses", "Quotation", "R2m", "15 Jan", 76, "My Opportunities: Customers", "Mpumalanga", "12 months", "Not registered"]],
    tender: mkTender("KHU-T-2027-02", "O-202", "Wash bay services, plant fleet", "Khutala Colliery", "R18m over 36 months", "5 Feb 2027", "Khutala, Mpumalanga", "R0.5m a month", "8 weeks to build the bay", "81%", [3, 4, 4, 5, 3]),
    pipeline: [
      ["P-01", "Leeuwfontein Colliery", "Second wash bay", "Washing", "Negotiation", 80, 0.17, 36, 2, "S. Mabena", "Price the new bay", "20 Jan"],
      ["P-02", "Khutala Colliery", "Plant fleet wash bay", "Washing", "Qualified", 40, 0.5, 36, 4, "S. Mabena", "Site visit and tender", "5 Feb"],
      ["P-03", "Forzando North", "Degreasing before services", "Degreasing", "Lead", 20, 0.12, 24, 3, "K. Sithole", "Meet the engineering manager", "Feb"],
      ["P-04", "eMalahleni municipality", "Refuse truck washing", "Washing", "Target", 10, 0.17, 24, 6, "S. Mabena", "Watch for the tender", "Mar"],
    ],
  },
  s1: {
    opps: [
      ["O-301", "Secunda smelter", "Furnace 4 reline, Q2 window", "Tender", "R14m", "22 Jan", "Applied", 96, "Existing customer", "Mpumalanga", "21 days", "Approved vendor"],
      ["O-302", "Ferrochrome smelter, Steelpoort", "Annual shutdown, two furnaces", "Tender", "R22m", "10 Feb", "Shortlisted", 87, "My Opportunities: Tenders", "Limpopo", "30 days", "Not registered"],
      ["O-303", "Rustenburg concentrator", "Mill relines, rate contract renewal", "Quotation", "R9m", "Mar", "Contacted", 90, "Existing customer", "North West", "12 months", "Approved vendor"],
      ["O-304", "Sasolburg chemical plant", "Planned maintenance trades on call", "Panel", "R12m", "Q1", "New Match", 74, "Supplier portal", "Free State", "24 months", "Portal registration due"],
    ],
    inbox: [["N-31", "Medupi power station contractor", "Boilermakers for a 3-week outage", "Quotation", "R5m", "18 Jan", 81, "My Opportunities: Customers", "Limpopo", "3 weeks", "Not registered"]],
    tender: mkTender("STP-T-2027-07", "O-302", "Annual shutdown, two furnaces", "Ferrochrome smelter, Steelpoort", "R22m over 30 days", "10 Feb 2027", "Steelpoort, Limpopo", "R22m fixed with rates for variations", "14 days to mobilise", "64%", [3, 3, 4, 5, 3]),
    pipeline: [
      ["P-01", "Secunda smelter", "Furnace 4 reline", "Shutdowns", "Bid submitted", 70, 4.7, 1, 4, "A. Kruger", "Adjudication", "22 Jan"],
      ["P-02", "Ferrochrome smelter, Steelpoort", "Annual shutdown", "Shutdowns", "Qualified", 35, 7.3, 1, 5, "R. Govender", "Site walk-down", "28 Jan"],
      ["P-03", "Rustenburg concentrator", "Rate contract renewal", "Planned maintenance", "Negotiation", 85, 0.75, 12, 3, "R. Govender", "Rates meeting", "Feb"],
      ["P-04", "Sasolburg chemical plant", "Trades on call panel", "Planned maintenance", "Lead", 15, 0.5, 24, 6, "R. Govender", "Register on the portal", "Jan"],
    ],
  },
  f1: {
    opps: [
      ["O-401", "Venetia mine", "Diesel supply and fuel farm management", "Tender", "R1.1bn", "28 Feb", "Shortlisted", 89, "My Opportunities: Tenders", "Limpopo", "36 months", "Not registered"],
      ["O-402", "Sishen mine", "Lubricants added to the fuel contract", "Quotation", "R60m", "Jan", "Application Started", 93, "Existing customer", "Northern Cape", "24 months", "Approved vendor"],
      ["O-403", "Load and haul contractor, Mogalakwena", "Fuel dispensing on our farm", "Quotation", "R48m", "Feb", "Contacted", 84, "My Opportunities: Customers", "Limpopo", "12 months", "Registration pending"],
      ["O-404", "Kamoa mine", "Cross-border diesel supply", "Tender", "R900m", "Q2", "New Match", 72, "Supplier portal", "DRC", "36 months", "Portal registration due"],
    ],
    inbox: [["N-41", "Civils contractor, Lephalale", "Site diesel deliveries", "Quotation", "R12m", "20 Jan", 78, "My Opportunities: Customers", "Limpopo", "12 months", "Not registered"]],
    tender: mkTender("VEN-T-2027-03", "O-401", "Diesel supply and fuel farm management", "Venetia mine", "R1.1bn over 36 months", "28 Feb 2027", "Venetia, Limpopo", "Fuel price plus 36c a litre", "30 days to take over the farm", "58%", [4, 3, 5, 5, 3]),
    pipeline: [
      ["P-01", "Sishen mine", "Lubricants added", "Lubricants", "Negotiation", 75, 2.5, 24, 1, "F. Ilunga", "Price list sign-off", "Jan"],
      ["P-02", "Venetia mine", "Diesel and fuel farm", "Diesel", "Qualified", 35, 30.5, 36, 5, "M. Banda", "Tender submission", "28 Feb"],
      ["P-03", "Mogalakwena contractor", "Fuel dispensing", "Diesel", "Lead", 30, 4.0, 12, 2, "C. Pretorius", "Agree metering", "Feb"],
      ["P-04", "Kamoa mine", "Cross-border diesel", "Diesel", "Target", 10, 25.0, 36, 8, "M. Banda", "Register on the portal", "Q2"],
    ],
  },
  n1: {
    opps: [
      ["O-501", "Venetia mine", "Canteen and cleaning services", "Tender", "R54m", "31 Jan", "Applied", 86, "My Opportunities: Tenders", "Limpopo", "36 months", "Not registered"],
      ["O-502", "Mogalakwena mine", "Clinic extension: occupational health", "Quotation", "R8m", "Feb", "Application Started", 94, "Existing customer", "Limpopo", "24 months", "Approved vendor"],
      ["O-503", "Supplier park, Mokopane", "HR and B-BBEE help for 12 suppliers", "Quotation", "R1.5m", "Jan", "Contacted", 80, "My Opportunities: Customers", "Limpopo", "12 months", "Not needed"],
      ["O-504", "Polokwane smelter", "Security services", "Tender", "R20m", "Mar", "New Match", 70, "eTenders portal", "Limpopo", "36 months", "Not registered"],
    ],
    inbox: [["N-51", "Lephalale school district", "Cleaning for 6 schools", "Tender", "R6m", "25 Jan", 68, "My Opportunities: Tenders", "Limpopo", "24 months", "CSD registered"]],
    tender: mkTender("VEN-T-2027-11", "O-501", "Canteen and cleaning services", "Venetia mine", "R54m over 36 months", "31 Jan 2027", "Venetia, Limpopo", "R1.5m a month", "21 days to mobilise", "88%", [4, 3, 4, 5, 3]),
    pipeline: [
      ["P-01", "Mogalakwena mine", "Clinic extension", "Clinic", "Negotiation", 80, 0.33, 24, 2, "E. Ngobeni", "Staffing plan to the customer", "Feb"],
      ["P-02", "Venetia mine", "Canteen and cleaning", "Canteens", "Bid submitted", 40, 1.5, 36, 4, "B. Shabangu", "Adjudication", "31 Jan"],
      ["P-03", "Supplier park, Mokopane", "Supplier support", "Consulting", "Qualified", 60, 0.13, 12, 1, "Z. Mthethwa", "Proposal", "Jan"],
      ["P-04", "Polokwane smelter", "Security", "Security", "Target", 10, 0.55, 36, 6, "B. Shabangu", "Find the procurement lead", "Mar"],
    ],
  },
  e1: {
    opps: [
      ["O-601", "District municipality", "Road upgrade, phase 3", "Tender", "R46m", "29 Jan", "Applied", 92, "Existing customer", "Mpumalanga", "14 months", "CSD registered"],
      ["O-602", "Provincial roads department", "Gravel road rehabilitation, 22 km", "Tender", "R31m", "12 Feb", "Shortlisted", 84, "My Opportunities: Tenders", "Mpumalanga", "10 months", "CSD registered"],
      ["O-603", "Coal mine", "Haul road and pad earthworks", "Quotation", "R12m", "Jan", "Contacted", 88, "Existing customer", "Mpumalanga", "6 months", "Approved vendor"],
      ["O-604", "Logistics park developer", "Platform earthworks, 8 ha", "Quotation", "R18m", "Mar", "New Match", 76, "My Opportunities: Customers", "Gauteng", "8 months", "Not registered"],
    ],
    inbox: [["N-61", "Solar farm EPC", "Access roads and drainage", "Quotation", "R9m", "22 Jan", 79, "My Opportunities: Customers", "Mpumalanga", "5 months", "Not registered"]],
    tender: mkTender("DM-T-2027-04", "O-601", "Road upgrade, phase 3", "District municipality", "R46m over 14 months", "29 Jan 2027", "Emalahleni, Mpumalanga", "Bill of quantities priced at R44.8m", "10 days to mobilise", "76%", [4, 3, 3, 5, 4]),
    pipeline: [
      ["P-01", "District municipality", "Road upgrade, phase 3", "Earthworks", "Bid submitted", 55, 3.3, 14, 3, "V. Nkosi", "Adjudication", "29 Jan"],
      ["P-02", "Coal mine", "Haul road and pads", "Earthworks", "Negotiation", 75, 2.0, 6, 1, "P. Smit", "Rates meeting", "Jan"],
      ["P-03", "Provincial roads department", "Gravel road rehabilitation", "Layer works", "Qualified", 30, 3.1, 10, 4, "O. Adebayo", "Price the bill of quantities", "12 Feb"],
      ["P-04", "Logistics park developer", "Platform earthworks", "Earthworks", "Lead", 15, 2.25, 8, 5, "V. Nkosi", "Site visit", "Mar"],
    ],
  },
  p1: {
    opps: [
      ["O-701", "Limpopo mine", "Second crushing line during the plant expansion", "Quotation", "R42m", "Feb", "Application Started", 93, "Existing customer", "Limpopo", "24 months", "Approved vendor"],
      ["O-702", "Platinum mine, Northam", "Contract crushing, 18 months", "Tender", "R60m", "26 Feb", "Shortlisted", 85, "My Opportunities: Tenders", "Limpopo", "18 months", "Not registered"],
      ["O-703", "Road contractor", "G5 and G7 base course", "Quotation", "R7m", "Jan", "Contacted", 81, "My Opportunities: Customers", "Limpopo", "12 months", "Not needed"],
      ["O-704", "Ready-mix supplier", "19 mm and 13 mm stone", "Quotation", "R5m", "Mar", "New Match", 74, "My Opportunities: Customers", "Limpopo", "12 months", "Not needed"],
    ],
    inbox: [["N-71", "Rail upgrade contractor", "Ballast stone, 80 000 t", "Quotation", "R14m", "28 Jan", 82, "My Opportunities: Tenders", "Limpopo", "10 months", "Not registered"]],
    tender: mkTender("NOR-T-2027-05", "O-702", "Contract crushing, 18 months", "Platinum mine, Northam", "R60m over 18 months", "26 Feb 2027", "Northam, Limpopo", "R34 per tonne of product", "10 weeks to set up a mobile plant", "70%", [3, 4, 4, 5, 3]),
    pipeline: [
      ["P-01", "Limpopo mine", "Second crushing line", "Ore crushing", "Negotiation", 70, 1.75, 24, 3, "J. Mokoena", "Agree minimum tonnes", "Feb"],
      ["P-02", "Platinum mine, Northam", "Contract crushing", "Ore crushing", "Qualified", 35, 3.3, 18, 5, "J. Mokoena", "Tender submission", "26 Feb"],
      ["P-03", "Road contractor", "Base course", "Aggregates", "Qualified", 60, 0.6, 12, 1, "D. Erasmus", "Grading test results", "Jan"],
      ["P-04", "Ready-mix supplier", "Concrete stone", "Aggregates", "Lead", 25, 0.4, 12, 3, "D. Erasmus", "Samples to the lab", "Mar"],
    ],
  },
  h1: {
    opps: [
      ["O-801", "Mine (current customer)", "Waste rock route, second contract", "Quotation", "R4m", "Feb", "Application Started", 91, "Existing customer", "Limpopo", "12 months", "Approved vendor"],
      ["O-802", "Colliery, Lephalale", "Coal haulage to the power station", "Tender", "R11m", "15 Feb", "Shortlisted", 80, "My Opportunities: Tenders", "Limpopo", "24 months", "Not registered"],
      ["O-803", "Quarry", "Aggregate deliveries to site", "Quotation", "R2m", "Jan", "Contacted", 72, "My Opportunities: Customers", "Limpopo", "6 months", "Not needed"],
    ],
    inbox: [["N-81", "Grain cooperative", "Harvest-season bulk haulage", "Quotation", "R1.5m", "Mar", 63, "My Opportunities: Customers", "Limpopo", "3 months", "Not registered"]],
    tender: mkTender("COL-T-2027-01", "O-802", "Coal haulage to the power station", "Colliery, Lephalale", "R11m over 24 months", "15 Feb 2027", "Lephalale, Limpopo", "R182 per tonne", "7 days with two subcontracted trucks", "100%", [3, 3, 4, 4, 3]),
    pipeline: [
      ["P-01", "Mine (current customer)", "Waste rock route", "Bulk haulage", "Negotiation", 70, 0.33, 12, 2, "N. Dlamini", "Confirm the route and rate", "Feb"],
      ["P-02", "Colliery, Lephalale", "Coal haulage", "Bulk haulage", "Qualified", 30, 0.46, 24, 4, "N. Dlamini", "Tender submission", "15 Feb"],
      ["P-03", "Quarry", "Aggregate deliveries", "Bulk haulage", "Lead", 20, 0.33, 6, 2, "N. Dlamini", "Quote per load", "Jan"],
    ],
  },
};
