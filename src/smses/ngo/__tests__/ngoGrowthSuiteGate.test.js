import { render, screen } from "@testing-library/react"

let mockAccount = { loading: false, isNgo: true, growthSuite: false }
jest.mock("../useNgoAccount", () => ({ useNgoAccount: () => mockAccount }))
jest.mock("../../../opportunities/visuals", () => ({ PageHero: ({ title, line }) => <div><h1>{title}</h1><p>{line}</p></div>, VisStyle: () => null }))

const Gate = require("../NgoGrowthSuiteGate").default

describe("Growth Suite pages for NGOs (23 Dec)", () => {
  test("an NGO without Growth Suite (NGO) sees what the plan includes", () => {
    mockAccount = { loading: false, isNgo: true, growthSuite: false }
    render(<Gate><p>Page</p></Gate>)
    expect(screen.getByText("This comes with Growth Suite (NGO).")).toBeInTheDocument()
    expect(screen.queryByText("Page")).toBeNull()
  })
  test("an NGO on the plan, and every SME, get the page", () => {
    mockAccount = { loading: false, isNgo: true, growthSuite: true }
    const a = render(<Gate><p>Page</p></Gate>)
    expect(screen.getByText("Page")).toBeInTheDocument()
    a.unmount()
    mockAccount = { loading: false, isNgo: false, growthSuite: false }
    render(<Gate><p>Page</p></Gate>)
    expect(screen.getByText("Page")).toBeInTheDocument()
  })
})
