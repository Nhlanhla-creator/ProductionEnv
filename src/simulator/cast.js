/**
 * The simulator's made-up members (23 Dec 2026). Every person and organisation here is invented.
 * Each is written to match some of the others and not the rest, so a wrong match shows up.
 * Dates are fixed, so results don't change from one day to the next.
 */
const intern = (id, name, { field, degree, skills, provinces, cities, flexibility, start, interests = [] }) => ({
  id, name,
  profile: {
    formData: {
      personalOverview: { fullName: name, provinces, cities },
      academicOverview: { fieldOfStudy: field, degree, graduationYear: "2026", locationFlexibility: flexibility },
      skillsInterests: { technicalSkills: skills, industryInterests: interests, availabilityStart: start },
    },
  },
})
const internship = (id, host, title, { skills, province, cities, type, start }) => ({
  id, host, title,
  request: {
    status: "submitted",
    jobOverview: { internshipTitle: title, preferredSkills: skills, province, cities },
    internshipRequest: { internRolesText: title, internType: type, startDate: start },
  },
})

export const INTERNS = [
  intern("sim-intern-env", "Naledi Simelane-Test", { field: "Environmental Science", degree: "Bachelor of Science (BSc)", skills: ["Water Quality Testing", "Soil Sampling"], provinces: ["Gauteng"], cities: ["Johannesburg"], flexibility: ["In-person"], start: "2027-01-15" }),
  intern("sim-intern-dev", "Thabo Digital-Test", { field: "Computer Science", degree: "Bachelor of Science (BSc)", skills: ["JavaScript", "Web Development"], provinces: ["Western Cape"], cities: ["Cape Town"], flexibility: ["Remote"], start: "2027-02-01" }),
  intern("sim-intern-fin", "Aisha Ledger-Test", { field: "Accounting", degree: "Bachelor of Commerce (BCom)", skills: ["Bookkeeping", "Excel"], provinces: ["KwaZulu-Natal"], cities: ["Durban"], flexibility: ["Hybrid"], start: "2027-01-10" }),
]

export const INTERNSHIPS = [
  internship("sim-job-water", "Simulated Water Works", "Environmental Monitoring Intern", { skills: ["Water Quality Testing"], province: "Gauteng", cities: ["Johannesburg"], type: "In-person", start: "2027-02-01" }),
  internship("sim-job-web", "Simulated Web Studio", "Web Developer Intern", { skills: ["JavaScript"], province: "Western Cape", cities: ["Cape Town"], type: "Remote", start: "2027-02-01" }),
  internship("sim-job-books", "Simulated Books Co", "Finance and Bookkeeping Intern", { skills: ["Bookkeeping"], province: "KwaZulu-Natal", cities: ["Durban"], type: "Hybrid", start: "2027-02-01" }),
  internship("sim-job-cyber", "Simulated Security Desk", "Cybersecurity Intern", { skills: ["Network Security"], province: "Gauteng", cities: ["Johannesburg"], type: "In-person", start: "2027-02-01" }),
]

/** INT-02: an Environmental Science graduate listing everyday skills and wide interests scored 67 to 100% for all of these. */
export const EVERYDAY_INTERN = intern("sim-intern-everyday", "Lindiwe Everyday-Test", { field: "Environmental Science", degree: "Bachelor of Science (BSc)", skills: ["Water Quality Testing", "Communication", "Microsoft Office", "Problem Solving", "R"], interests: ["Information Technology", "Human Resources", "Customer Service"], provinces: ["Gauteng"], cities: ["Johannesburg"], flexibility: ["All"], start: "2027-01-10" })
export const UNRELATED_INTERNSHIPS = [
  internship("sim-job-hr", "Simulated People Co", "HR Assistant Intern", { skills: ["Communication", "Microsoft Office"], province: "Gauteng", cities: ["Johannesburg"], type: "In-person", start: "2027-02-01" }),
  internship("sim-job-dev", "Simulated Web Studio", "Software Developer Intern", { skills: ["JavaScript", "Problem Solving"], province: "Gauteng", cities: ["Johannesburg"], type: "In-person", start: "2027-02-01" }),
  internship("sim-job-care", "Simulated Call Centre", "Customer Service Intern", { skills: ["Communication skills"], province: "Gauteng", cities: ["Johannesburg"], type: "In-person", start: "2027-02-01" }),
  internship("sim-job-it", "Simulated Help Desk", "IT Support Intern", { skills: ["Troubleshooting", "Communication"], province: "Gauteng", cities: ["Johannesburg"], type: "In-person", start: "2027-02-01" }),
]

/** Who should match whom. Every other pair should be a weak match. */
export const RIGHT_INTERN_PAIRS = [
  ["sim-intern-env", "sim-job-water"],
  ["sim-intern-dev", "sim-job-web"],
  ["sim-intern-fin", "sim-job-books"],
]
