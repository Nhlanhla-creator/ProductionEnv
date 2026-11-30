export const siteUrl = 'https://bigmarketplace.africa';
export const logoPath = '/MainLogo.png';
export const socialImagePath = '/big-marketplace-social.png';
export const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${siteUrl}/#organization`,
  name: 'BIG Marketplace Africa',
  url: `${siteUrl}/`,
  logo: siteUrl + logoPath,
  sameAs: ['https://www.linkedin.com/company/big-marketplace/'],
};

const vision = "To corporatise Africa's boldest businesses.";

const routes = [
  ['/', 'Africa’s Trust Infrastructure for Growth', 'Build business credibility and connect with funders, partners and opportunities across Africa through BIG Marketplace and the BIG Score.', "Africa's Trust Infrastructure for Growth.", [vision, 'Building Africa', 'a seat at every table that matters']],
  ['/about', 'About Us', 'Learn why BIG Marketplace exists, our vision to corporatise Africa’s boldest businesses, and our mission to connect them with credibility, connections and capital.', 'Who We Are', [vision, 'Building Africa', 'a seat at every table that matters']],
  ['/solutions', 'Marketplace Solutions', 'Explore BIG Marketplace solutions for businesses, corporates, investors, catalysts, advisors, graduates and ecosystem organisations.', 'Solutions for Every Stakeholder'],
  ['/solutions/smes', 'Solutions for SMEs and NPOs', 'Build credibility with the BIG Score and connect your business or nonprofit to funding, customers and growth support.', 'Build Credibility. Access Opportunities. Grow with Confidence.'],
  ['/solutions/corporates', 'Solutions for Corporates', 'Discover and assess suppliers, manage development programmes and measure results with BIG Marketplace.', 'Building Better Suppliers, Better Programmes and Better Outcomes'],
  ['/solutions/investors', 'Solutions for Investors', 'Find and evaluate African businesses using structured profiles, opportunity matching and the BIG Score.', 'Better Deal Flow. Better Decisions. Better Outcomes.'],
  ['/solutions/catalysts', 'Solutions for Catalysts', 'Manage and track business support programmes with tools for readiness assessment, matching and ecosystem insights.', 'From Programme Management to Ecosystem Intelligence.'],
  ['/solutions/capital-market', 'Solutions for Capital and Market Facilitators', 'Use BIG Marketplace to identify opportunities, match businesses and manage relationships across your network.', 'Turn Your Network Into a Scalable Business'],
  ['/solutions/associations', 'Solutions for Associations', 'Support members with tools for business readiness, connections and ecosystem reporting.', 'Solutions for Associations & Ecosystem Organisations'],
  ['/solutions/advisors', 'Solutions for Advisors', 'Connect with growth-oriented businesses that need strategic, financial and operational advisory support.', 'Work with Businesses That Are Serious About Growth.'],
  ['/solutions/graduates', 'Solutions for Graduates and Interns', 'Explore how BIG Marketplace connects early-career talent and businesses through practical work experience.', 'Experience Should Not Depend on Who You Know.'],
  ['/infrastructure', 'BIG Infrastructure', 'Explore the BIG Score, matching infrastructure, Growth Suite and Supply Engine that support African business growth.', 'Building the Infrastructure Behind Better Business'],
  ['/BigScorePage', 'BIG Score', 'Learn what the BIG Score measures and how African businesses can improve their credibility and growth readiness.', 'The BIG Score'],
  ['/matching-infrastructure', 'Matching Infrastructure', 'See how BIG Marketplace matches businesses with relevant funding, markets, partners and other growth opportunities.', 'BIG Marketplace™'],
  ['/growth-suite', 'Growth Suite', 'Explore the tools that help African businesses understand their performance, plan for growth and track progress.', 'Growth Suite™'],
  ['/supply-engine', 'Supply Engine', 'Learn how BIG Marketplace helps build supplier pipelines and connects buyers with credible businesses.', 'Supply Engine™'],
];

// Add /opportunities and /tenders with their final copy when the corresponding public routes ship.
export const publicRoutes = routes.map(([path, label, description, heading, requiredText = []]) => ({
  path,
  label,
  title: `${label} | BIG Marketplace Africa`,
  description,
  heading,
  requiredText,
  canonical: siteUrl + path,
  file: path === '/' ? 'index.html' : `__public-html${path}.html`,
}));
