/**
 * Operating model for each example company. Made-up figures that agree with each company's KPIs in sample.js
 * (monthly revenue, EBITDA, head count, top-client share). Revenue streams and costs here are what Commercial's
 * contracts and Finance's accounts would supply; site structure and fleet come from Setup (sample.js rows).
 * Money is R million a month.
 */

// Ocean Blue: the original sample.
const OB = {
  name: "Ocean Blue Mine",
  canvas: {
    customers: ["Inyanga Coal: 5-year contract, year 2", "Target: second coal customer", "Target: construction earthworks by 2030"],
    value: ["Planned tonnes every month", "85%+ fleet availability", "Zero harm", "Shift report by 08:00"],
    activities: ["Drill and blast", "Load and haul", "Maintain the fleet", "Measure and invoice"],
    resources: ["35 machines (24 owned)", "154 people in 4 crews", "Workshop and stores on site", "Telematics and weighbridge data"],
    partners: ["Equipment dealer: parts and support", "Fuel and explosives suppliers", "Tyre supplier", "Bank: fleet finance"],
    rhythm: ["Two 12-hour shifts, 4 crews", "Tiered RAPs: shift to board", "Monthly customer meeting"],
  },
  earn: ["Rate per tonne, bcm and metre", "Monthly invoice on measured tonnes", "Claims for customer-caused delays", "Paid in 45 days (contract says 30)"],
  revenue: [
    { stream: "Load and haul coal", basis: "R18.40 per tonne", share: 52, monthly: 21.4 },
    { stream: "Load and haul overburden", basis: "R24.90 per bcm", share: 35, monthly: 14.4 },
    { stream: "Drill and blast", basis: "R86 per metre drilled", share: 10, monthly: 4.1 },
    { stream: "Standby and claims", basis: "R1 450 per machine hour", share: 3, monthly: 1.3 },
  ],
  revenueNote: "Revenue is earned on measured tonnes, so every lost hour is lost revenue. Claims recover only customer-caused delays.",
  cash: [["Work done", "Every shift"], ["Measured", "Weighbridge, daily"], ["Invoiced", "Monthly, by day 3"], ["Paid", "Day 45 average"]],
  cashNote: "Payment is 15 days slower than the contract allows, which ties up about R12m of cash.",
  costs: [
    { item: "Labour", amount: 11.6, type: "Fixed" }, { item: "Fleet finance and leases", amount: 8.9, type: "Fixed" },
    { item: "Fuel", amount: 6.2, type: "Variable" }, { item: "Maintenance and parts", amount: 4.7, type: "Variable" },
    { item: "Tyres", amount: 1.6, type: "Variable" }, { item: "Explosives", amount: 1.4, type: "Variable" },
    { item: "Overheads and insurance", amount: 0.9, type: "Fixed" },
  ],
  breakEven: "82% of planned tonnes",
  costNote: "Fixed costs carry on whether the trucks run or not, so availability and operator coverage are the biggest margin levers.",
  segments: [
    ["Coal miners needing load and haul", "Inyanga Coal (current, 97% of revenue); Sable Coal (trial)", "Planned tonnes every month at a predictable rate", "Planned tonnes, 85%+ availability, zero harm, shift report by 08:00", "Tender, then renewal on performance", "5-year contract; monthly customer meeting; SLA scorecard", "100%"],
    ["Second coal customer", "Two mid-tier miners in Mpumalanga (target)", "A contractor who can start fast and report well", "Mobilise in 6 weeks with Growth Suite reporting from day one", "Invited tenders; referrals from Inyanga", "Target: 3- to 5-year contract", "Target"],
    ["Construction earthworks", "Road and dam contractors (target, 2030)", "Bulk earthmoving on fixed programmes", "Fleet and operators on short notice", "Subcontract tenders", "Project-based", "Target"],
  ],
  segmentNote: "One customer brings all the revenue today: the biggest single risk in the business model. The second-customer segment is where the strategy points.",
  edge: ["Local, flexible and quick to mobilise", "Growth Suite reporting the customer can see daily", "Safety record: no LTIs in 18 months"],
  edgeGap: "Still to prove: cost per tonne below larger rivals.",
  competitors: [
    ["Large listed contract miners", "Scale, balance sheet", "Higher overheads; less flexible on small pits"],
    ["Other local SME contractors", "Price, local presence", "Weaker reporting and safety systems"],
    ["Owner-operated fleets (customer in-house)", "Control", "Capital tied up; fleet management burden"],
  ],
  partners: [
    ["Equipment dealer (Cat, Komatsu)", "Parts, support, warranty", "High", "Single dealer for the Cat fleet"],
    ["Fuel supplier", "Diesel on site every second day", "High", "No backup supplier contracted"],
    ["Explosives supplier", "Product and blasting services", "High", "Licensed suppliers are few"],
    ["Tyre supplier", "Tyres and tyre management", "Medium", "14-week lead time"],
    ["Bank", "Fleet finance and overdraft", "High", "Covenants on debt service cover"],
    ["Training provider", "Operator certification", "Medium", "MQA-accredited provider needed"],
  ],
  capabilities: [["Run a reliable fleet", 3, 4], ["Plan and hit tonnes every week", 3, 4], ["Keep people safe", 4, 4], ["Measure and claim every hour", 2, 4], ["Win and mobilise new contracts", 2, 3], ["Develop operators and supervisors", 3, 4]],
  partly: ["Competitive advantage and competitors", "Licence to operate and regulation", "Capital and funding structure", "Growth options and scalability"],
  chain: null, // uses the original value chain in views.js
  structure: null,
  org: null,
  fleet: null,
  people: null,
  systems: null,
};

const W1 = {
  name: "Wash bay services",
  canvas: {
    customers: ["Leeuwfontein Colliery: wash bay contract, year 3", "Target: two more collieries in the area", "Target: municipal fleet washing"],
    value: ["Every machine washed before its service", "No machine waits more than 30 minutes", "Water recycled on site", "Daily wash log to the customer by 07:00"],
    activities: ["Pre-wash and wash", "Degrease engine bays before services", "Treat and recycle water", "Remove sludge"],
    resources: ["4 wash bays (2 drive-through, 2 heavy-equipment)", "28 people in 3 shifts", "Water treatment plant", "Bay booking and wash log"],
    partners: ["Chemical supplier", "Pump and nozzle supplier", "Sludge removal contractor", "Colliery engineering department"],
    rhythm: ["Three 8-hour shifts", "Daily handover with customer workshop", "Monthly customer review"],
  },
  earn: ["Rate per wash, by machine size", "Degreasing charged per service", "Monthly invoice from the wash log", "Paid in 38 days"],
  revenue: [
    { stream: "Washing", basis: "R1 850 to R4 600 per wash, by size", share: 74, monthly: 1.55 },
    { stream: "Degreasing before services", basis: "R2 900 per machine", share: 19, monthly: 0.4 },
    { stream: "Water and sludge handling", basis: "Fixed monthly fee", share: 7, monthly: 0.15 },
  ],
  revenueNote: "Most revenue is per wash, so bay downtime and machines that skip the bay are lost revenue.",
  cash: [["Wash done", "Every shift"], ["Logged", "Wash log, signed by customer"], ["Invoiced", "Monthly, by day 2"], ["Paid", "Day 38 average"]],
  cashNote: "Paid 8 days later than the 30 the contract allows: about R0.6m of cash tied up.",
  costs: [
    { item: "Labour", amount: 0.62, type: "Fixed" }, { item: "Bay and plant finance", amount: 0.28, type: "Fixed" },
    { item: "Overheads and insurance", amount: 0.18, type: "Fixed" }, { item: "Water and chemicals", amount: 0.31, type: "Variable" },
    { item: "Power", amount: 0.14, type: "Variable" }, { item: "Pumps, nozzles and parts", amount: 0.11, type: "Variable" },
  ],
  breakEven: "70% of planned washes",
  costNote: "Two-thirds of cost is fixed, so a full booking sheet matters more than cheaper chemicals.",
  segments: [
    ["Collieries with large fleets", "Leeuwfontein Colliery (current, 100% of revenue)", "Clean machines ready for services and inspections", "No waiting, recycled water, daily log", "Tender, then renewal on performance", "3-year contract; monthly review", "100%"],
    ["Neighbouring collieries", "Two collieries within 40 km (target)", "Wash bays without building their own", "A bay on their site in 8 weeks", "Referrals and invited quotes", "Target: 3-year contracts", "Target"],
    ["Municipal and transport fleets", "Local municipality, two hauliers (target)", "Regular washing of trucks and buses", "Booked slots at the main bays", "Direct sales", "Monthly accounts", "Target"],
  ],
  segmentNote: "All revenue comes from one colliery. A second site is the first step in the strategy.",
  edge: ["Water recycling the customer counts towards its own water licence", "Wash log tied to the customer's service schedule", "On site, so machines lose no travel time"],
  edgeGap: "Still to prove: price per wash against a customer's own wash bay.",
  competitors: [
    ["Customer's own wash bay", "Control", "Capital, staff and water licence burden"],
    ["Mobile wash contractors", "Low price", "No water recycling; inconsistent quality"],
    ["Large facilities companies", "Bundle with other services", "Wash bays are a side line for them"],
  ],
  partners: [
    ["Chemical supplier", "Degreasers and detergents", "High", "One approved product for the customer's rubber parts"],
    ["Pump and nozzle supplier", "High-pressure pumps and spares", "Medium", "Pump rebuilds take 10 days"],
    ["Sludge removal contractor", "Licensed sludge disposal", "High", "Disposal certificates needed monthly"],
    ["Colliery engineering", "Service schedule and bay bookings", "High", "Schedule changes arrive late"],
  ],
  capabilities: [["Keep bays running", 3, 4], ["Turn machines around fast", 3, 4], ["Manage water and sludge", 3, 4], ["Win a second site", 1, 3], ["Train wash operators", 2, 3]],
  partly: ["Competitive advantage and competitors", "Capital and funding structure", "Growth options and scalability"],
  chain: {
    stages: [
      ["Bay booking", "list", "production", "Booking sheet", 2, "Machines booked vs services due", "96%", "green"],
      ["Pre-wash", "wrench", "production", "4 bays", 8, "Wait before wash", "22 min (plan 30)", "green"],
      ["Wash and degrease", "wrench", "production", "4 bays, 6 pumps", 12, "Machines washed today", "54", "amber", "WB-03 pump down since 05:40"],
      ["Water treatment", "leaf", "esg", "Treatment plant", 3, "Water recycled", "78%", "amber"],
      ["Hand over to workshop", "handshake", "commercial", "Wash log", 1, "Machines signed off", "52 of 54", "green"],
    ],
    support: [["engineering", "Keeps pumps, nozzles and the treatment plant running"], ["supply", "Chemicals and spares on site"], ["safety", "Wet-area and chemical handling"], ["finance", "Invoices from the signed wash log"]],
    flow: "About 55 machines a day, from booking to the customer's workshop",
  },
  org: [["md", null, "Managing director", "S. Mabena", "lead"], ["om", "md", "Operations manager", "K. Sithole", "manager", "Production"], ["tm", "md", "Technical lead", "J. Venter", "manager", "Engineering"], ["fa", "md", "Finance and admin", "P. Nel", "manager", "Finance"], ["s1", "om", "Shift A", "8 people", "crew"], ["s2", "om", "Shift B", "8 people", "crew"], ["s3", "om", "Shift C", "7 people", "crew"]],
  people: [["production", 23], ["engineering", 2], ["finance", 1], ["safety", 1], ["people", 1]],
  systems: [["Washes and wait times", "Wash log in Growth Suite (tablet at each bay)", "Manual"], ["Water meters", "Treatment plant meter export", "Import"], ["Accounts", "Sage Business Cloud", "Import"], ["Payroll", "SimplePay", "Import"]],
};

const S1 = {
  name: "Shutdown services",
  canvas: {
    customers: ["Secunda smelter: furnace relines", "Rustenburg concentrator and Kathu sinter plant", "Target: two more smelters"],
    value: ["Shutdown finished on the planned day", "Zero harm in confined spaces and at height", "Qualified trades on call", "Daily progress report to the customer"],
    activities: ["Plan the shutdown with the customer", "Mobilise trades and equipment", "Execute in shifts around the clock", "Close out and hand back"],
    resources: ["140 people, about 90 on contract per shutdown", "Cranes, welding plant and scaffolding", "Trade and safety certificates", "Shutdown planning team"],
    partners: ["Labour brokers for trades", "Crane hire", "Scaffold supplier", "Customer's maintenance planners"],
    rhythm: ["Shutdown windows of 5 to 21 days", "Twice-daily progress meetings during a shutdown", "Quarterly review with each customer"],
  },
  earn: ["Labour rates per trade hour", "Equipment hire per day", "Variations for extra scope", "Paid in 61 days"],
  revenue: [
    { stream: "Shutdowns and planned maintenance", basis: "R560 to R820 per trade hour", share: 86, monthly: 5.5 },
    { stream: "Plant and equipment hire", basis: "Per day, with operator", share: 14, monthly: 0.9 },
  ],
  revenueNote: "Revenue arrives in lumps around shutdowns. Unapproved variations are the biggest leak.",
  cash: [["Work done", "During each shutdown"], ["Signed off", "Customer timesheets, daily"], ["Invoiced", "After hand-back"], ["Paid", "Day 61 average"]],
  cashNote: "Labour is paid weekly but customers pay in 61 days: each shutdown needs about R4m of working capital.",
  costs: [
    { item: "Permanent staff", amount: 1.4, type: "Fixed" }, { item: "Equipment finance", amount: 0.34, type: "Fixed" },
    { item: "Overheads and insurance", amount: 0.3, type: "Fixed" }, { item: "Contract trades per shutdown", amount: 1.7, type: "Variable" },
    { item: "Crane and scaffold hire", amount: 1.1, type: "Variable" }, { item: "Consumables and spares", amount: 0.6, type: "Variable" },
  ],
  breakEven: "68% of planned trade hours",
  costNote: "Most cost follows the work, so margin depends on rates, variations and finishing on time.",
  segments: [
    ["Smelters and furnaces", "Secunda smelter (current, 44% of revenue)", "Relines and repairs on a fixed window", "Finish on the planned day, safely", "Invited tenders per shutdown", "Framework agreement", "44%"],
    ["Concentrators and sinter plants", "Rustenburg concentrator, Kathu sinter plant (current)", "Planned maintenance with trades on call", "Qualified trades within 48 hours", "Rate agreements", "Annual rate contract", "56%"],
    ["Other smelters", "Two ferrochrome smelters (target)", "A contractor with a reline record", "Reference from Secunda", "Invited tenders", "Target: framework agreements", "Target"],
  ],
  segmentNote: "Three sites spread the risk, but the shutdown calendar decides when cash comes in.",
  edge: ["Reline record at Secunda: last three on time", "Trades certified for confined spaces and at height", "Planning team that works with the customer's planners"],
  edgeGap: "Still to prove: we can run two shutdowns at the same time.",
  competitors: [
    ["Large engineering contractors", "Scale and balance sheet", "Expensive for smaller shutdowns"],
    ["Labour brokers", "Low rates", "No planning or supervision"],
    ["Customer's own maintenance team", "Knows the plant", "Too few people for a big shutdown"],
  ],
  partners: [
    ["Labour brokers", "Boilermakers, riggers and welders", "High", "Certificates must be checked per shutdown"],
    ["Crane hire", "Mobile cranes with operators", "High", "Large cranes booked weeks ahead"],
    ["Scaffold supplier", "System scaffold", "Medium", "Inspection on every erection"],
    ["Refractory supplier", "Bricks and castables", "High", "Long lead time for special shapes"],
  ],
  capabilities: [["Plan a shutdown in detail", 3, 4], ["Finish on the planned day", 3, 4], ["Keep people safe at height and in confined spaces", 3, 5], ["Price and claim variations", 2, 4], ["Run two shutdowns at once", 1, 3]],
  partly: ["Competitive advantage and competitors", "Capital and funding structure", "Growth options and scalability"],
  chain: {
    stages: [
      ["Plan with customer", "compass", "production", "Planning team", 4, "Scope frozen 2 weeks before", "2 of 3", "amber"],
      ["Mobilise", "users", "people", "Trades and equipment", 6, "Trades certified on day 1", "94%", "amber"],
      ["Execute", "wrench", "production", "Cranes, welding, scaffold", 92, "Progress vs plan", "Day 6 of 9: 71% (plan 67%)", "green"],
      ["Close out", "list", "production", "Punch list", 4, "Open punch items", "12", "amber"],
      ["Hand back and invoice", "handshake", "commercial", "Signed timesheets", 2, "Variations approved", "3 of 5", "red", "Two variations still unsigned"],
    ],
    support: [["safety", "Permits, confined-space and work-at-height controls"], ["supply", "Hire, consumables and refractories on time"], ["people", "Trades, certificates and rosters"], ["finance", "Working capital and invoicing after hand-back"]],
    flow: "One to two shutdowns a month, from plan to hand-back",
  },
  org: [["md", null, "Managing director", "T. Dube", "lead"], ["pm", "md", "Projects manager", "A. Kruger", "manager", "Production"], ["sm", "md", "SHEQ manager", "N. Zulu", "manager", "Safety"], ["cm", "md", "Commercial manager", "R. Govender", "manager", "Commercial"], ["fm", "md", "Finance manager", "L. Fourie", "manager", "Finance"], ["p1", "pm", "Shutdown supervisors", "6 people", "crew"], ["p2", "pm", "Planning team", "4 people", "crew"]],
  people: [["production", 118], ["safety", 8], ["commercial", 3], ["finance", 4], ["people", 3], ["supply", 2], ["engineering", 2]],
  systems: [["Trade hours", "Customer timesheets, scanned", "Manual"], ["Progress", "Shutdown schedule (MS Project)", "Import"], ["Accounts", "Pastel", "Import"], ["Payroll", "VIP Payroll", "Import"]],
};

const F1 = {
  name: "Fuel supply and management",
  canvas: {
    customers: ["Mogalakwena, Sishen, Kolwezi and Jwaneng mines", "Target: two more open-pit mines", "Target: fuel farms for contractors"],
    value: ["Never run a customer dry", "Every litre accounted for", "Fuel loss below 0.25%", "Daily fuel report by 06:00"],
    activities: ["Buy diesel and lubricants", "Deliver to customer fuel farms", "Dispense to machines", "Reconcile litres received and dispensed"],
    resources: ["Fuel farms, bowsers and dispensers", "96 people across 4 countries", "Supply contracts with refiners", "Fuel management system"],
    partners: ["Refiners and importers", "Road tanker hauliers", "Bank: trade finance", "Customer mine planners"],
    rhythm: ["Daily stock check at every site", "Weekly reconciliation with each customer", "Monthly price review"],
  },
  earn: ["Margin per litre on top of the fuel price", "Management fee for fuel farms", "Lubricants at list less discount", "Paid in 34 days"],
  revenue: [
    { stream: "Diesel", basis: "Fuel price plus 38c a litre", share: 88, monthly: 188.3 },
    { stream: "Lubricants", basis: "List price less 12%", share: 8, monthly: 17.1 },
    { stream: "Fuel farm services", basis: "Monthly management fee", share: 4, monthly: 8.6 },
  ],
  revenueNote: "Revenue is large but the margin is thin: a 0.2% fuel loss wipes out a quarter of the profit.",
  cash: [["Fuel bought", "Paid to refiner in 7 days"], ["Delivered", "Daily"], ["Invoiced", "Weekly"], ["Paid", "Day 34 average"]],
  cashNote: "We pay refiners in 7 days and get paid in 34: trade finance carries about R190m.",
  costs: [
    { item: "Fuel and lubricants bought", amount: 196, type: "Variable" }, { item: "Tanker transport", amount: 3.6, type: "Variable" },
    { item: "Labour", amount: 2.9, type: "Fixed" }, { item: "Depot and equipment finance", amount: 1.6, type: "Fixed" },
    { item: "Insurance and overheads", amount: 1.1, type: "Fixed" },
  ],
  breakEven: "39% of planned litres",
  costNote: "Almost all cost is fuel itself; profit is made or lost on losses, transport and the margin per litre.",
  segments: [
    ["Large open-pit mines", "Mogalakwena, Sishen (current, 61% of revenue)", "Fuel on site every hour", "Never run dry; full reconciliation", "Tenders", "3-year supply contracts", "61%"],
    ["Mines in neighbouring countries", "Kolwezi, Jwaneng (current)", "Reliable cross-border supply", "Customs and permits handled for them", "Tenders", "2-year supply contracts", "37%"],
    ["Contractors on mine sites", "Load and haul contractors (target)", "Fuel without their own farm", "Dispensing on the same farm", "Direct sales", "Monthly accounts", "2%"],
  ],
  segmentNote: "The top customer is 34% of revenue. Kolwezi carries the most cross-border risk.",
  edge: ["Fuel loss below the industry average", "Cross-border permits and customs in house", "Daily reconciliation the customer can see"],
  edgeGap: "Still to prove: the margin holds when fuel prices swing.",
  competitors: [
    ["Oil majors' commercial arms", "Supply and price", "Less flexible on site services"],
    ["Other fuel management companies", "Price", "Weaker reconciliation and reporting"],
    ["Mine's own fuel farm", "Control", "Losses and staff burden"],
  ],
  partners: [
    ["Refiners and importers", "Diesel supply", "High", "Allocation can be cut at short notice"],
    ["Road tanker hauliers", "Delivery to sites", "High", "Border delays to Kolwezi"],
    ["Bank", "Trade finance", "High", "Facility limit at 85% used"],
    ["Equipment supplier", "Dispensers and meters", "Medium", "Meter calibration every 6 months"],
  ],
  capabilities: [["Account for every litre", 3, 5], ["Keep stock at every site", 4, 4], ["Manage cross-border supply", 3, 4], ["Manage price and credit risk", 2, 4], ["Win new mines", 2, 3]],
  partly: ["Competitive advantage and competitors", "Licence to operate and regulation", "Growth options and scalability"],
  chain: {
    stages: [
      ["Buy fuel", "coins", "supply", "Refiner contracts", 3, "Allocation confirmed", "100%", "green"],
      ["Transport", "truck", "supply", "Tankers (hauliers)", 0, "Deliveries on time", "91%", "amber", "Kasumbalesa border delay"],
      ["Store", "building", "production", "Fuel farms", 18, "Stock cover at sites", "4.6 days (plan 5)", "amber"],
      ["Dispense", "gauge", "production", "Bowsers and dispensers", 58, "Litres dispensed today", "1.9m", "green"],
      ["Reconcile and invoice", "scale", "finance", "Fuel management system", 6, "Loss, dispensed vs received", "0.42% (plan 0.25%)", "red"],
    ],
    support: [["engineering", "Calibrates meters and services bowsers"], ["safety", "Spill and fire controls at every farm"], ["legal", "Permits, customs and fuel licences"], ["finance", "Trade finance and weekly invoicing"]],
    flow: "About 13 million litres a month, from refinery to machine",
  },
  org: [["md", null, "Managing director", "M. Banda", "lead"], ["om", "md", "Operations manager", "C. Pretorius", "manager", "Production"], ["sc", "md", "Supply manager", "F. Ilunga", "manager", "Supply"], ["fm", "md", "Financial manager", "H. Patel", "manager", "Finance"], ["sh", "md", "SHEQ manager", "D. Mokoena", "manager", "Safety"], ["s1", "om", "Site supervisors", "5 sites", "crew"], ["s2", "om", "Fuel attendants", "52 people", "crew"]],
  people: [["production", 70], ["supply", 6], ["finance", 7], ["safety", 5], ["engineering", 4], ["legal", 2], ["people", 2]],
  systems: [["Litres dispensed", "Fuel management system (tags on machines)", "Automatic"], ["Tank levels", "Tank probes", "Automatic"], ["Deliveries", "Hauliers' delivery notes", "Manual"], ["Accounts", "Sage 300", "Import"]],
};

const N1 = {
  name: "Site services",
  canvas: {
    customers: ["Mogalakwena, Leeuwfontein and Sishen mines", "Target: two more mines", "Target: consulting for smaller suppliers"],
    value: ["Fed, healthy and safe workforce", "Services run every shift without fail", "Local jobs and suppliers", "Monthly SLA scorecard"],
    activities: ["Run canteens", "Run clinics and medical surveillance", "Clean and secure the site", "Advise suppliers on HR, finance and B-BBEE"],
    resources: ["310 people, mostly from local communities", "Clinics, canteens and vehicles on site", "Nurses and occupational health staff", "Local supplier network"],
    partners: ["Food wholesalers", "Medical supplier", "Security company for armed response", "Local cooperatives"],
    rhythm: ["Three shifts at most sites", "Weekly service meeting per site", "Monthly SLA review"],
  },
  earn: ["Fixed monthly fee per service", "Meals charged per meal served", "Consulting by the hour", "Paid in 47 days"],
  revenue: [
    { stream: "Canteens", basis: "R46 a meal", share: 34, monthly: 3.33 },
    { stream: "Clinic", basis: "Fixed monthly fee", share: 20, monthly: 1.96 },
    { stream: "Cleaning", basis: "Fixed monthly fee", share: 20, monthly: 1.96 },
    { stream: "Security", basis: "Rate per guard post", share: 18, monthly: 1.76 },
    { stream: "Consulting", basis: "R950 an hour", share: 8, monthly: 0.79 },
  ],
  revenueNote: "Most fees are fixed, so the risk is cost creep, not volume.",
  cash: [["Service delivered", "Every shift"], ["Scored", "Monthly SLA scorecard"], ["Invoiced", "Monthly, by day 5"], ["Paid", "Day 47 average"]],
  cashNote: "SLA penalties are deducted before payment: two missed SLAs cost R0.2m last quarter.",
  costs: [
    { item: "Labour", amount: 5.4, type: "Fixed" }, { item: "Vehicles", amount: 0.42, type: "Fixed" },
    { item: "Overheads and insurance", amount: 0.4, type: "Fixed" }, { item: "Food", amount: 1.9, type: "Variable" },
    { item: "Chemicals and medical stock", amount: 0.6, type: "Variable" },
  ],
  breakEven: "85% of contracted services",
  costNote: "Labour is 62% of cost and fixed by the contract's staffing levels: overtime is the margin lever.",
  segments: [
    ["Large mines", "Mogalakwena, Leeuwfontein, Sishen (current)", "Services that never stop", "Every shift covered; local jobs", "Tenders", "3-year service contracts", "92%"],
    ["Mine suppliers needing compliance help", "Small suppliers on our sites (current)", "HR, finance and B-BBEE help", "Practical advice from people who run services", "Referrals", "Hourly or retainer", "8%"],
    ["Other mines", "Two mines in Limpopo (target)", "Local-content service providers", "Local jobs from day one", "Tenders", "Target: 3-year contracts", "Target"],
  ],
  segmentNote: "Mogalakwena is 47% of revenue. Consulting is small but uses skills we already have.",
  edge: ["Local hires: 71% from host communities", "Five services under one contract and one scorecard", "Clinic staff who know mining medicals"],
  edgeGap: "Still to prove: price per meal against national caterers.",
  competitors: [
    ["National facilities companies", "Scale and buying power", "Fewer local hires"],
    ["Specialist caterers or security firms", "Depth in one service", "Customer has to manage many contracts"],
    ["Community cooperatives", "Local support", "Limited capacity and systems"],
  ],
  partners: [
    ["Food wholesaler", "Weekly food deliveries", "High", "Price changes every month"],
    ["Medical supplier", "Medicines and clinic consumables", "Medium", "Schedule 5 stock control"],
    ["Armed response company", "Back-up for guards", "Medium", "Response time in the contract"],
    ["Local cooperatives", "Vegetables and cleaning materials", "Medium", "Quality and invoices vary"],
  ],
  capabilities: [["Cover every shift", 3, 4], ["Keep food and clinic costs down", 2, 4], ["Meet every SLA", 3, 4], ["Develop local supervisors", 2, 4], ["Win new sites", 2, 3]],
  partly: ["Competitive advantage and competitors", "Capital and funding structure", "Growth options and scalability"],
  chain: {
    stages: [
      ["Roster and cover", "users", "people", "310 people", 6, "Posts covered", "97%", "amber"],
      ["Canteens", "package", "production", "4 canteens", 106, "Meals served today", "5 820", "green"],
      ["Clinic", "heart", "production", "3 clinics, 2 ambulances", 38, "Medicals done on time", "94%", "amber"],
      ["Cleaning and security", "shield", "production", "Patrol vehicles", 140, "Patrols completed", "100%", "green"],
      ["SLA scorecard", "list", "commercial", "Monthly scorecard", 2, "SLAs met", "93% (plan 98%)", "red", "Canteen hygiene audit failed at Sishen"],
    ],
    support: [["supply", "Food, chemicals and medical stock"], ["safety", "Food safety and clinic standards"], ["finance", "Monthly invoicing and SLA deductions"], ["esg", "Local hires and local suppliers"]],
    flow: "Five services, every shift, at three mines",
  },
  org: [["md", null, "Managing director", "B. Shabangu", "lead"], ["om", "md", "Operations manager", "G. Maluleke", "manager", "Production"], ["cl", "md", "Clinic manager (sister)", "E. Ngobeni", "manager", "Production"], ["hr", "md", "HR manager", "Z. Mthethwa", "manager", "People"], ["fm", "md", "Finance manager", "R. Pillay", "manager", "Finance"], ["c1", "om", "Canteen supervisors", "106 people", "crew"], ["c2", "om", "Cleaning and security supervisors", "140 people", "crew"]],
  people: [["production", 284], ["people", 8], ["finance", 6], ["commercial", 3], ["supply", 4], ["safety", 3], ["esg", 2]],
  systems: [["Meals served", "Canteen till system", "Automatic"], ["Medicals", "Clinic records system", "Import"], ["Patrols", "Patrol app (tag points)", "Automatic"], ["Payroll", "Sage Payroll", "Import"]],
};

const E1 = {
  name: "Earthworks and civils",
  canvas: {
    customers: ["Municipality: district road upgrade", "Coal mine: access road", "Plant owner: yard and drainage"],
    value: ["Work accepted by the engineer first time", "Finish each work package on the programme", "Zero harm on public roads", "Weekly progress to the engineer"],
    activities: ["Bulk earthworks", "Layer works", "Drainage and culverts", "Measure and certify"],
    resources: ["Excavators, ADTs, graders and rollers", "118 people on three sites", "Site agents and a quantity surveyor", "Survey equipment"],
    partners: ["Plant hire companies", "Materials suppliers (aggregate, cement)", "Consulting engineers", "Bank: guarantees"],
    rhythm: ["Day shift, 6 days a week", "Weekly site meetings with the engineer", "Monthly payment certificates"],
  },
  earn: ["Rates per cubic metre in the bill of quantities", "Monthly payment certificate", "10% retention held until completion", "Paid in 58 days"],
  revenue: [
    { stream: "Earthworks", basis: "R48 to R95 per m³", share: 58, monthly: 6.5 },
    { stream: "Layer works", basis: "R110 per m³ compacted", share: 27, monthly: 3.02 },
    { stream: "Drainage", basis: "Per metre of pipe and per culvert", share: 15, monthly: 1.68 },
  ],
  revenueNote: "Only work the engineer accepts is paid. Rework costs twice: no revenue and the cost of doing it again.",
  cash: [["Work done", "Daily"], ["Measured", "Engineer's measurement, monthly"], ["Certified", "Payment certificate, by day 10"], ["Paid", "Day 58 average, less 10% retention"]],
  cashNote: "Retention of R3.4m is held until each project is complete.",
  costs: [
    { item: "Labour", amount: 3.4, type: "Fixed" }, { item: "Fleet finance", amount: 1.9, type: "Fixed" },
    { item: "Overheads and insurance", amount: 0.38, type: "Fixed" }, { item: "Diesel", amount: 1.9, type: "Variable" },
    { item: "Plant hire", amount: 1.2, type: "Variable" }, { item: "Materials", amount: 0.7, type: "Variable" },
    { item: "Maintenance", amount: 0.6, type: "Variable" },
  ],
  breakEven: "84% of programmed work",
  costNote: "Rain days and rework carry fixed cost with no certified work: programme recovery is the margin lever.",
  segments: [
    ["Municipal roads", "District municipality (current, 46% of revenue)", "Roads upgraded on budget", "Finish on programme; local labour", "Public tenders", "Project contracts (GCC)", "46%"],
    ["Mine infrastructure", "Coal mine access road (current)", "Roads and pads that carry heavy trucks", "Mine-standard safety and quality", "Invited tenders", "Project contracts", "34%"],
    ["Industrial yards", "Plant owner (current)", "Yards and drainage that last", "Fast mobilisation", "Direct and referrals", "Project contracts", "20%"],
  ],
  segmentNote: "Three customers, but all project-based: the pipeline must refill as each project ends.",
  edge: ["CIDB grade for roads up to R13m", "Own fleet, so fast mobilisation", "First-time acceptance by the engineer"],
  edgeGap: "Still to prove: a project above R20m.",
  competitors: [
    ["Large civil contractors", "Capacity and balance sheet", "High overheads on small projects"],
    ["Other SME civils contractors", "Price", "Weaker quality and programme control"],
    ["Plant hire companies doing work", "Fleet", "No engineering or supervision"],
  ],
  partners: [
    ["Plant hire", "Extra rollers and water bowsers", "Medium", "Peak season shortages"],
    ["Aggregate supplier", "G5 and G7 material", "High", "One quarry within range"],
    ["Consulting engineer", "Approves and measures the work", "High", "Slow inspections hold up layers"],
    ["Bank", "Performance guarantees", "High", "Guarantee limit decides tender size"],
  ],
  capabilities: [["Get it right first time", 3, 4], ["Recover the programme", 2, 4], ["Measure and certify every month", 3, 4], ["Price tenders accurately", 2, 4], ["Manage a bigger project", 1, 3]],
  partly: ["Competitive advantage and competitors", "Capital and funding structure", "Growth options and scalability"],
  chain: {
    stages: [
      ["Set out and survey", "compass", "production", "Survey team", 3, "Set-out ahead of plant", "2 days", "green"],
      ["Bulk earthworks", "excavator", "production", "Excavators and ADTs", 46, "m³ moved vs programme", "94%", "amber"],
      ["Layer works", "dozer", "production", "Graders and rollers", 32, "Layers accepted first time", "88%", "amber", "Layer 4 rework at chainage 2+400"],
      ["Drainage", "wrench", "production", "Excavators, pipe crew", 18, "Culverts installed", "6 of 8", "green"],
      ["Measure and certify", "scale", "commercial", "Quantity surveyor", 2, "Certified vs done", "91%", "amber"],
    ],
    support: [["engineering", "Keeps the fleet available"], ["safety", "Traffic accommodation on public roads"], ["supply", "Aggregate, cement and hire"], ["finance", "Payment certificates and retention"]],
    flow: "About 63 000 m³ a month, from set-out to certificate",
  },
  org: [["md", null, "Managing director", "V. Nkosi", "lead"], ["cm", "md", "Contracts manager", "P. Smit", "manager", "Production"], ["qs", "md", "Quantity surveyor", "O. Adebayo", "manager", "Commercial"], ["pm", "md", "Plant manager", "W. Botha", "manager", "Engineering"], ["fm", "md", "Finance manager", "T. Mahlangu", "manager", "Finance"], ["a1", "cm", "Site agent, road upgrade", "54 people", "crew"], ["a2", "cm", "Site agent, access road", "38 people", "crew"]],
  people: [["production", 92], ["engineering", 12], ["commercial", 3], ["finance", 4], ["safety", 4], ["people", 2], ["supply", 1]],
  systems: [["Quantities", "Survey and engineer's measurements", "Manual"], ["Machine hours", "Telematics", "Automatic"], ["Programme", "MS Project", "Import"], ["Accounts", "Sage 300", "Import"]],
};

const P1 = {
  name: "Crushing and screening",
  canvas: {
    customers: ["Mine processing plant: ore crushing contract", "Aggregates quarry", "Target: a second mine"],
    value: ["Product to size, every hour", "Plant available 90% or more", "Belt-scale tonnes the customer can see", "Zero harm around moving plant"],
    activities: ["Crush", "Screen", "Stockpile and load out", "Maintain the plant"],
    resources: ["Jaw and cone crushers, screens, conveyors", "74 people in 3 shifts", "Workshop and liner stock", "Belt scales and plant control system"],
    partners: ["Crusher OEM", "Liner and screen-mesh suppliers", "Electricity supplier", "Customer's mine planners"],
    rhythm: ["Three 8-hour shifts", "Daily production meeting with the customer", "Weekly maintenance window"],
  },
  earn: ["Rate per tonne of product", "Minimum monthly tonnes in the ore contract", "Aggregates sold per tonne by size", "Paid in 41 days"],
  revenue: [
    { stream: "Ore crushing", basis: "R31 per tonne of product", share: 62, monthly: 4.71 },
    { stream: "Aggregates", basis: "R85 to R140 per tonne by size", share: 38, monthly: 2.89 },
  ],
  revenueNote: "Every hour the plant stands is lost tonnes. The ore contract's minimum protects part of the revenue.",
  cash: [["Product made", "Every shift"], ["Weighed", "Belt scale, hourly"], ["Invoiced", "Monthly, by day 3"], ["Paid", "Day 41 average"]],
  cashNote: "The quarry pays in 30 days; the mine in 48.",
  costs: [
    { item: "Labour", amount: 2.1, type: "Fixed" }, { item: "Plant finance", amount: 1.3, type: "Fixed" },
    { item: "Overheads and insurance", amount: 0.51, type: "Fixed" }, { item: "Power", amount: 1.4, type: "Variable" },
    { item: "Liners, screens and belts", amount: 0.9, type: "Variable" }, { item: "Diesel for loaders", amount: 0.4, type: "Variable" },
  ],
  breakEven: "80% of planned product tonnes",
  costNote: "Fixed costs run whether the plant runs or not: availability and throughput per hour are the levers.",
  segments: [
    ["Mines with processing plants", "Mine processing plant, Limpopo (current, 62% of revenue)", "Crushed ore to size for the mill", "Tonnes every hour; plant availability", "Tender", "5-year contract with minimum tonnes", "62%"],
    ["Aggregate buyers", "Quarry owner's customers (current)", "Road and concrete aggregates to specification", "Consistent grading", "Quarry sales team", "Monthly orders", "38%"],
    ["Another mine", "Two mines expanding plants (target)", "Contract crushing during expansion", "Mobile plant in 10 weeks", "Invited tenders", "Target: 3-year contract", "Target"],
  ],
  segmentNote: "The mine contract is 62% of revenue, protected by a minimum.",
  edge: ["Availability above 90% for 9 months", "Belt-scale tonnes shared live with the customer", "Liner changes planned with the customer's schedule"],
  edgeGap: "Still to prove: running a second plant at the same standard.",
  competitors: [
    ["Large contract crushing firms", "Mobile fleets and scale", "Higher rates"],
    ["Mine's own plant team", "Control", "Capital and skills burden"],
    ["Quarry owners crushing for themselves", "Own resource", "Less focus on mine contracts"],
  ],
  partners: [
    ["Crusher OEM", "Parts, rebuilds and support", "High", "Cone crusher rebuild takes 3 weeks"],
    ["Liner supplier", "Manganese liners", "High", "8-week lead time"],
    ["Screen-mesh supplier", "Screen panels", "Medium", "Two sizes stocked locally"],
    ["Electricity supplier", "Power", "High", "Load curtailment in winter"],
  ],
  capabilities: [["Keep the plant available", 4, 4], ["Hold throughput per hour", 3, 4], ["Plan liner and mesh changes", 3, 4], ["Manage power cost", 2, 3], ["Set up a second plant", 1, 3]],
  partly: ["Competitive advantage and competitors", "Capital and funding structure", "Growth options and scalability"],
  chain: {
    stages: [
      ["Feed", "excavator", "production", "Loader and feed bin", 6, "Feed rate", "620 t/h (plan 650)", "amber"],
      ["Primary crush", "settings", "production", "Jaw crusher", 4, "Hours run today", "6.1 of 8", "amber", "Feed chute blocked 08:00 to 09:10"],
      ["Secondary crush", "settings", "production", "Cone crusher", 4, "Product to size", "96%", "green"],
      ["Screen", "grid", "production", "Double-deck screens", 4, "Oversize recirculated", "11%", "green"],
      ["Stockpile and load out", "truck", "commercial", "Conveyors, belt scale", 8, "Product tonnes today", "4 820 t", "green"],
    ],
    support: [["engineering", "Liners, rebuilds and the weekly maintenance window"], ["supply", "Liners, mesh and belts in stock"], ["safety", "Isolation and guarding on moving plant"], ["finance", "Invoices from belt-scale tonnes"]],
    flow: "About 120 000 tonnes of product a month, from feed bin to stockpile",
  },
  org: [["md", null, "Managing director", "J. Mokoena", "lead"], ["pm", "md", "Plant manager", "D. Erasmus", "manager", "Production"], ["em", "md", "Engineering foreman", "S. Khumalo", "manager", "Engineering"], ["fm", "md", "Finance and admin", "M. Naidoo", "manager", "Finance"], ["sh", "md", "Safety officer", "L. Radebe", "manager", "Safety"], ["c1", "pm", "Shift A, B and C", "48 people", "crew"], ["c2", "em", "Fitters and electricians", "16 people", "crew"]],
  people: [["production", 50], ["engineering", 16], ["finance", 3], ["safety", 2], ["supply", 2], ["people", 1]],
  systems: [["Product tonnes", "Belt scales", "Automatic"], ["Plant hours and stops", "Plant control system (PLC)", "Automatic"], ["Maintenance", "Growth Suite work orders", "Manual"], ["Accounts", "Xero", "Import"]],
};

const H1 = {
  name: "Haulage (made-up data)",
  canvas: {
    customers: ["Mine: ore haulage to the rail siding", "Target: a second route from the same mine", "Target: coal haulage contracts"],
    value: ["Every planned load delivered", "Weighbridge tonnes, not estimates", "Trucks safe on public roads", "Daily load report by 07:00"],
    activities: ["Load at the mine", "Haul to the siding", "Weigh and tip", "Manage subcontracted trucks"],
    resources: ["2 own side tippers", "2 subcontracted trucks", "9 people", "Tally workbook (moving to Growth Suite)"],
    partners: ["Subcontract truck owners", "Fuel supplier", "Tyre supplier", "Mine's weighbridge"],
    rhythm: ["One 12-hour day shift", "Weekly RAP pack", "Monthly invoice from the weighbridge statement"],
  },
  earn: ["Rate per tonne on the weighbridge", "Monthly invoice from the customer's statement", "Standby claims for customer delays", "Paid in 44 days"],
  revenue: [
    { stream: "Own trucks", basis: "R195 per tonne", share: 54, monthly: 0.52 },
    { stream: "Subcontracted trucks", basis: "R195 per tonne (we pay the owner R170)", share: 46, monthly: 0.45 },
  ],
  revenueNote: "Nearly half the revenue comes through subcontracted trucks at a R25 a tonne margin, and they are not on the tally.",
  cash: [["Load hauled", "Every trip"], ["Weighed", "Customer weighbridge"], ["Invoiced", "Monthly, from the statement"], ["Paid", "Day 44 average"]],
  cashNote: "Subcontractors are paid in 30 days; the customer pays in 44.",
  costs: [
    { item: "Drivers and admin", amount: 0.09, type: "Fixed" }, { item: "Truck finance", amount: 0.11, type: "Fixed" },
    { item: "Insurance and licences", amount: 0.04, type: "Fixed" }, { item: "Subcontracted trucks", amount: 0.4, type: "Variable" },
    { item: "Diesel", amount: 0.17, type: "Variable" }, { item: "Tyres and repairs", amount: 0.05, type: "Variable" },
  ],
  breakEven: "69% of planned loads",
  costNote: "Subcontractors are most of the cost: their tonnes need to be in the reports, not only on the invoice.",
  segments: [
    ["Mine ore haulage", "One mine (current, 100% of revenue)", "Ore at the siding on time", "Planned loads; weighed tonnes", "Tender", "2-year haulage contract", "100%"],
    ["Second route at the same mine", "Same mine, waste rock route (target)", "Extra trucks at short notice", "Subcontract capacity in a week", "Direct", "Target: add to the contract", "Target"],
  ],
  segmentNote: "One customer and one route: losing the contract would stop all revenue.",
  edge: ["Subcontract trucks give capacity without capital", "Weighbridge-based reporting", "Small and close to the customer"],
  edgeGap: "Still to prove: own trucks available above 90%.",
  competitors: [
    ["Large hauliers", "Fleet size", "Higher rates"],
    ["Owner-drivers", "Low price", "No reporting or back-up"],
  ],
  partners: [
    ["Subcontract truck owners", "Two trucks with drivers", "High", "Their tonnes only show on the invoice"],
    ["Fuel supplier", "Diesel on account", "Medium", "Price changes monthly"],
    ["Tyre supplier", "Tyres and repairs", "Medium", "Spare tyres not stocked"],
    ["Mine weighbridge", "Weighbridge statement", "High", "Tickets corrected after the daily report"],
  ],
  capabilities: [["Keep own trucks available", 2, 4], ["Record every load and ticket once", 2, 4], ["Manage subcontractors", 2, 3], ["Claim customer delays", 1, 3]],
  partly: ["Competitive advantage and competitors", "Capital and funding structure", "Growth options and scalability", "Information and systems"],
  chain: {
    stages: [
      ["Load at the mine", "excavator", "production", "Customer loader", 0, "Wait to load", "35 min", "amber"],
      ["Haul", "truck", "production", "2 own, 2 subcontracted", 6, "Loads today", "8 of 8", "green"],
      ["Weigh and tip", "scale", "commercial", "Customer weighbridge", 0, "Average payload", "32.3 t (plan 35)", "amber"],
      ["Report and invoice", "list", "finance", "Tally and invoice", 2, "Tally vs invoice", "54% of invoiced tonnes on the tally", "red", "Subcontracted tonnes only reach the invoice"],
    ],
    support: [["engineering", "Truck services and repairs"], ["supply", "Diesel and tyres"], ["safety", "Driver hours and road safety"], ["finance", "Invoices and subcontractor payments"]],
    flow: "About 154 loads a month, from mine to siding",
  },
  org: [["md", null, "Owner and manager", "N. Dlamini", "lead"], ["ad", "md", "Administrator", "P. Zwane", "manager", "Finance"], ["dr", "md", "Drivers", "4 people", "crew"], ["sc", "md", "Subcontract owners", "2 trucks", "crew"]],
  people: [["production", 6], ["finance", 1], ["engineering", 1], ["commercial", 1]],
  systems: [["Loads and tickets", "Tally workbook (Excel)", "Manual"], ["Weighbridge statement", "Customer weighbridge, monthly", "Import"], ["Accounts", "Excel", "Manual"]],
};

export const OPMODELS = { ob: OB, w1: W1, s1: S1, f1: F1, n1: N1, e1: E1, p1: P1, h1: H1 };

const money = (v) => (v >= 100 ? `R${Math.round(v)}m` : v >= 1 ? `R${v.toFixed(1)}m` : `R${Math.round(v * 1000)}k`);

/** The analysis headline for a company's operating model, worked out from its own figures. */
export function opModelInsight(reg) {
  if (reg === "ob") return null;
  const m = OPMODELS[reg];
  if (!m) return { headline: "This company's operating model is not set up yet.", observations: ["Rates, costs, equipment, people and structure fill in from Setup and Finance as they are added."], complications: ["Without it, KPIs and plans have no picture of how the organisation makes money to hang off."], recommendations: ["Start the operating model: customers, promise, partners and capabilities first."] };
  const rev = m.revenue.reduce((n, r) => n + r.monthly, 0);
  const cost = m.costs.reduce((n, c) => n + c.amount, 0);
  const fixed = Math.round((m.costs.filter((c) => c.type === "Fixed").reduce((n, c) => n + c.amount, 0) / cost) * 100);
  const top = [...m.revenue].sort((a, b) => b.monthly - a.monthly)[0];
  const big = [...m.costs].sort((a, b) => b.amount - a.amount)[0];
  return {
    headline: `${top.stream} brings ${top.share}% of revenue and ${fixed}% of cost is fixed, so ${fixed >= 50 ? "lost volume hurts margin directly" : `margin rests on rates and ${big.item.toLowerCase()}`}.`,
    observations: [`Revenue is ${money(rev)} a month from ${m.revenue.length} stream${m.revenue.length === 1 ? "" : "s"}; cost is ${money(cost)}.`, `The biggest cost is ${big.item.toLowerCase()} at ${money(big.amount)} a month.`, `Break-even is at ${m.breakEven}.`],
    complications: [m.segmentNote, m.cashNote].filter(Boolean),
    recommendations: [m.costNote, m.edgeGap ? `${m.edgeGap.replace(/^Still to prove: /, "Prove that ").replace(/\.$/, "")}.` : null].filter(Boolean),
  };
}
