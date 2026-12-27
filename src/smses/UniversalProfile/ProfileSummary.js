import { useState } from "react"
import {
  ChevronDown, ChevronUp, FileText, ExternalLink, Building, Users, Mail,
  Shield, Package, CheckSquare, Linkedin, DollarSign, FileCheck, Target,
  AlertTriangle, Phone, MapPin, Layers, Briefcase, Star, Image as ImageIcon,
} from "lucide-react"
import { BRAND, INK, ROLE, ui } from "../../design/kit"
import { formatYearEnd } from "./fyEnd"
import { TERMS_PUBLISHED } from "./legal"
import { checkIsNGO, NGO_FOCUS_AREAS, NGO_TARGET_BENEFICIARIES } from "./ngoTaxonomy"

// Money for display: blanks read "Not provided", never R0; "R 1,200" and 1200 both read R 1,200.
const money = (v) => {
  const digits = String(v ?? "").replace(/[^\d.]/g, "")
  if (!digits || !Number.isFinite(Number(digits))) return "Not provided"
  return `R ${Number(digits).toLocaleString("en-ZA")}`
}
const ProfileSummary = ({
  data,
  visibleSections = null,
}) => {
  const isNGO = checkIsNGO(data)
  const isSectionVisible = (sectionId) =>
    !Array.isArray(visibleSections) || visibleSections.includes(sectionId)

  const [expandedSections, setExpandedSections] = useState({
    entityOverview: false, brandAssets: false, productsServices: false,
    ownershipManagement: false, contactDetails: false, legalCompliance: false,
    operationsOverview: false, financialOverview: false, governance: false,
    declarationConsent: false,
  })

  const toggleSection = (section) => setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }))

  const formatLabel = (value) => {
    if (!value) return "Not provided"
    if (typeof value === "boolean") return value ? "Yes" : "No"
    if (typeof value === "object") return "Not provided"
    try { return String(value).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) } catch { return "Not provided" }
  }

  const formatDate = (value) => {
    if (!value) return "Not provided"
    if (typeof value === "object") return "Not provided"
    try { const d = new Date(value); if (isNaN(d.getTime())) return value; return d.toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" }) } catch { return "Not provided" }
  }

  const renderDocumentLink = (url, label = "View Document") => {
    if (!url) return "No document uploaded"
    if (typeof url !== "string") return "Invalid document"
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 12px", background: "#372C27", color: "#F6F5F2", borderRadius: "8px", fontSize: 14, fontWeight: "500", cursor: "pointer", maxWidth: "fit-content" }} onClick={() => window.open(url, "_blank", "noopener,noreferrer")}>
        <FileText size={14} /><span>{label}</span><ExternalLink size={12} />
      </div>
    )
  }

  const renderLinkedInLink = (url) => {
    if (!url || typeof url !== "string") return "Not provided"
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "5px 9px", background: "#372C27", color: "#ffffff", borderRadius: "6px", fontSize: 13, fontWeight: "500", cursor: "pointer", maxWidth: "fit-content" }} onClick={() => window.open(url, "_blank", "noopener,noreferrer")}>
        <Linkedin size={12} /><span>LinkedIn</span><ExternalLink size={10} />
      </div>
    )
  }

  const formatBoolean = (value) => (value ? "Yes" : "No")

  const sectionCardStyle = { ...ui.card, overflow: "hidden" }
  const sectionContentStyle = { padding: 18, borderTop: `1px solid ${INK.line}` }
  const fieldCardStyle = { background: INK.canvas, borderRadius: 10, padding: 12, minWidth: 0, overflowWrap: "anywhere" }
  const fieldLabelStyle = { display: "block", fontSize: 13, color: INK.muted, marginBottom: 3, fontWeight: 500 }
  const fieldValueStyle = { fontSize: 14, color: INK.ink, fontWeight: 500 }
  const grid3 = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 12 }

  const renderSectionHeader = (sectionKey, icon, title) => {
    const Icon = icon
    const open = expandedSections[sectionKey]
    return (
      <h3 style={{ margin: 0 }}>
        <button type="button" aria-expanded={open} onClick={() => toggleSection(sectionKey)} style={{ width: "100%", minHeight: 56, display: "flex", alignItems: "center", gap: 12, padding: "12px 18px", border: 0, background: open ? ROLE.tagBg : "#fff", color: INK.ink, fontFamily: "inherit", fontSize: 16, fontWeight: 600, textAlign: "left", cursor: "pointer" }}>
          <Icon size={19} color={BRAND.oldCopper} aria-hidden="true" /><span style={{ flex: 1 }}>{title}</span>
          {open ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
        </button>
      </h3>
    )
  }

  // Brand Assets
  const renderBrandAssets = () => {
    const ba = data?.brandAssets || {}
    const legacy = data?.entityOverview || {}
    const brandsOwned = ba.brandsOwned || legacy.brandsOwned
    const brandsRepresented = ba.brandsRepresented || legacy.brandsRepresented
    const holdsFranchises = ba.holdsFranchises || legacy.holdsFranchises
    const holdsAgencies = ba.holdsAgencies || legacy.holdsAgencies
    const companyLogo = ba.companyLogo || legacy.companyLogo
    const companyLetterhead = ba.companyLetterhead || legacy.companyLetterhead
    const orgStructure = ba.orgStructure || legacy.orgStructure
    const hasAny = brandsOwned || brandsRepresented || holdsFranchises || holdsAgencies || companyLogo || companyLetterhead || orgStructure

    return (
      <div style={sectionCardStyle}>
        {renderSectionHeader("brandAssets", ImageIcon, isNGO ? "Organisation Brand Assets" : "Brand Assets")}
        {expandedSections.brandAssets && (
          <div style={sectionContentStyle}>
            {!hasAny ? (
              <div style={{ textAlign: "center", color: "#6B6B6B", padding: "16px", fontSize: 14 }}>No brand asset information provided.</div>
            ) : (
              <>
                <div style={grid3}>
                  <div style={fieldCardStyle}>
                    <span style={fieldLabelStyle}>{isNGO ? "Programmes or Initiatives Owned" : "Brands Owned"}</span>
                    <span style={fieldValueStyle}>{brandsOwned || "Not provided"}</span>
                  </div>
                  <div style={fieldCardStyle}>
                    <span style={fieldLabelStyle}>{isNGO ? "Affiliated Programmes or Campaigns" : "Brands Represented"}</span>
                    <span style={fieldValueStyle}>{brandsRepresented || "Not provided"}</span>
                  </div>
                  <div style={fieldCardStyle}>
                    <span style={fieldLabelStyle}>{isNGO ? "Operates Under Franchise / Network" : "Holds Franchises"}</span>
                    <span style={fieldValueStyle}>{holdsFranchises === "yes" ? "Yes" : holdsFranchises === "no" ? "No" : "Not provided"}</span>
                  </div>
                  <div style={fieldCardStyle}>
                    <span style={fieldLabelStyle}>{isNGO ? "Official Implementation Agency Status" : "Holds Agencies"}</span>
                    <span style={fieldValueStyle}>{holdsAgencies === "yes" ? "Yes" : holdsAgencies === "no" ? "No" : "Not provided"}</span>
                  </div>
                </div>
                <div style={{ ...grid3, marginTop: "12px" }}>
                  {companyLogo && (
                    <div style={fieldCardStyle}>
                      <span style={fieldLabelStyle}>{isNGO ? "Organisation Logo" : "Company Logo"}</span>
                      <img src={companyLogo} alt="Logo" style={{ maxWidth: "120px", maxHeight: "120px", objectFit: "contain", borderRadius: "6px", border: "1px solid #F2F0E6", backgroundColor: "white", padding: "4px" }} />
                    </div>
                  )}
                  {companyLetterhead && (
                    <div style={fieldCardStyle}>
                      <span style={fieldLabelStyle}>{isNGO ? "Official Letterhead" : "Company Letterhead"}</span>
                      {renderDocumentLink(companyLetterhead, isNGO ? "View Official Letterhead" : "View Letterhead")}
                    </div>
                  )}
                  {orgStructure && (
                    <div style={fieldCardStyle}>
                      <span style={fieldLabelStyle}>{isNGO ? "Governance & Organogram" : "Organisational Structure"}</span>
                      {renderDocumentLink(orgStructure, "View Org Structure")}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    )
  }

  // Products & Services / Programmes & Services
  const renderProductsServices = () => {
    const ps = data?.productsServices || {}
    const getOfferingTypeLabel = () => {
      if (isNGO) {
        if (ps.offeringType === "programmes") return "Core Programmes only"
        if (ps.offeringType === "services") return "Direct Beneficiary Support Services only"
        if (ps.offeringType === "both") return "Both Programmes and Support Services"
      }
      if (ps.offeringType === "products") return "Products only"
      if (ps.offeringType === "services") return "Services only"
      if (ps.offeringType === "both") return "Both products and services"
      return "Not specified"
    }

    const renderOfferingCard = (offering, idx) => (
      <div key={offering.id || idx} style={{ ...fieldCardStyle, marginBottom: "10px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", marginBottom: "6px" }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: "14px", fontWeight: "600", color: "#372C27", display: "flex", alignItems: "center", gap: "6px" }}>
              {offering.isPrimary && <Star size={13} fill="#8B4513" color="#8B4513" />}
              {offering.name || "Untitled offering"}
            </div>
            {offering.breadcrumb && <div style={{ fontSize: 13, color: "#6B6B6B", marginTop: "2px" }}>{offering.breadcrumb}</div>}
            {!offering.breadcrumb && (offering.customCategoryRequest || offering.customCategory) && (
              <div style={{ fontSize: 13, color: "#92400e", marginTop: "2px", fontStyle: "italic" }}>Custom category (pending review): "{offering.customCategoryRequest || offering.customCategory}"</div>
            )}
          </div>
        </div>
        {offering.description && <p style={{ fontSize: 13, color: "#372C27", margin: "4px 0 8px", lineHeight: 1.5 }}>{offering.description}</p>}
        <div style={grid3}>
          {offering.deliveryRole?.length > 0 && <div><div style={{ fontSize: 13, fontWeight: "600", color: "#6B6B6B", marginBottom: "1px" }}>{isNGO ? "Delivery Model" : "Delivery Role"}</div><div style={{ color: "#372C27", fontSize: 13 }}>{offering.deliveryRole.join(" • ")}</div></div>}
          {offering.industries?.length > 0 && <div><div style={{ fontSize: 13, fontWeight: "600", color: "#6B6B6B", marginBottom: "1px" }}>{isNGO ? "Thematic Sectors" : "Industries Served"}</div><div style={{ color: "#372C27", fontSize: 13 }}>{offering.industries.join(" • ")}</div></div>}
          {offering.geographicCoverage?.length > 0 && <div><div style={{ fontSize: 13, fontWeight: "600", color: "#6B6B6B", marginBottom: "1px" }}>Coverage</div><div style={{ color: "#372C27", fontSize: 13 }}>{offering.geographicCoverage.join(" • ")}</div></div>}
          {offering.deliveryStandard && <div><div style={{ fontSize: 13, fontWeight: "600", color: "#6B6B6B", marginBottom: "1px" }}>Delivery Standard</div><div style={{ color: "#372C27", fontSize: 13 }}>{offering.deliveryStandard}</div></div>}
        </div>
      </div>
    )

    const renderOfferings = () => {
      const offerings = Array.isArray(ps.offerings) ? ps.offerings : []
      if (offerings.length === 0) return null
      const products = offerings.filter((o) => o.offeringType === "Product")
      const services = offerings.filter((o) => o.offeringType === "Service")
      return (
        <>
          {products.length > 0 && <div style={{ marginBottom: "16px" }}><h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "10px" }}><Layers size={14} style={{ display: "inline", marginRight: "6px" }} /> {isNGO ? "Core Programmes" : "Products"} ({products.length})</h4>{products.map(renderOfferingCard)}</div>}
          {services.length > 0 && <div style={{ marginBottom: "16px" }}><h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "10px" }}><Briefcase size={14} style={{ display: "inline", marginRight: "6px" }} /> {isNGO ? "Support Services" : "Services"} ({services.length})</h4>{services.map(renderOfferingCard)}</div>}
        </>
      )
    }

    const renderNgoProgrammes = () => {
      const programmes = ps.programmes || []
      if (programmes.length === 0) return null

      return (
        <div style={{ marginBottom: "16px" }}>
          <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "10px" }}>
            <Layers size={14} style={{ display: "inline", marginRight: "6px" }} /> Active Programmes ({programmes.length})
          </h4>
          {programmes.map((prog, idx) => (
            <div key={idx} style={{ ...fieldCardStyle, marginBottom: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", marginBottom: "6px" }}>
                <div style={{ fontSize: "14px", fontWeight: "600", color: "#372C27" }}>
                  {prog.name || `Programme ${idx + 1}`}
                </div>
                {prog.fundingStatus && (
                  <span style={{
                    padding: "2px 8px",
                    borderRadius: "10px",
                    fontSize: 13,
                    fontWeight: "600",
                    backgroundColor: prog.fundingStatus === "fully_funded" ? "#e8f5e9" : "#FFF1DC",
                    color: prog.fundingStatus === "fully_funded" ? "#2e7d32" : "#b78103",
                  }}>
                    {formatLabel(prog.fundingStatus)}
                  </span>
                )}
              </div>
              {prog.objective && (
                <p style={{ fontSize: 13, color: "#372C27", margin: "4px 0 8px", lineHeight: 1.5 }}>{prog.objective}</p>
              )}
              <div style={grid3}>
                {prog.targetBeneficiaries && (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: "600", color: "#6B6B6B", marginBottom: "2px" }}>Target Beneficiaries</div>
                    <div style={{ color: "#372C27", fontSize: 13 }}>{prog.targetBeneficiaries}</div>
                  </div>
                )}
                {prog.beneficiariesPerCycle && (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: "600", color: "#6B6B6B", marginBottom: "2px" }}>Reach per Cycle</div>
                    <div style={{ color: "#372C27", fontSize: 13 }}>{prog.beneficiariesPerCycle}</div>
                  </div>
                )}
                {prog.geographicReach && (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: "600", color: "#6B6B6B", marginBottom: "2px" }}>Geographic Scope</div>
                    <div style={{ color: "#372C27", fontSize: 13 }}>{formatLabel(prog.geographicReach)}</div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )
    }

    const renderTargetMarket = () => {
      const selectedTypes = Array.isArray(ps.customerTypes) && ps.customerTypes.length
        ? ps.customerTypes
        : isNGO && Array.isArray(ps.targetBeneficiaryGroups) ? ps.targetBeneficiaryGroups : []
      const labels = selectedTypes.map((type) => isNGO
        ? NGO_TARGET_BENEFICIARIES.find((option) => option.value === type)?.label || type
        : type)
      if (!labels.length && !ps.targetMarket) return null
      return (
        <div style={{ marginBottom: "16px" }}>
          <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "10px" }}>
            <Target size={14} style={{ display: "inline", marginRight: "6px" }} /> {isNGO ? "Target Beneficiaries & Communities" : "Target Market"}
          </h4>
          <div style={fieldCardStyle}>
            {labels.length > 0 && <span style={fieldValueStyle}>{labels.join(" • ")}</span>}
            {ps.targetMarket && <span style={fieldValueStyle}>{ps.targetMarket}</span>}
          </div>
        </div>
      )
    }

    const renderKeyClients = () => {
      const clients = ps.keyClients || []
      if (clients.length === 0) return null
      const totalRevenuePercent = clients.reduce((s, c) => s + (parseFloat(c.revenuePercentage) || 0), 0)
      return (
        <div>
          <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "10px" }}>
            {isNGO ? "Key Institutional Donors & Delivery Partners" : "Key Clients"}
          </h4>
          {totalRevenuePercent > 0 && (
            <div style={{ ...fieldCardStyle, marginBottom: "12px", background: totalRevenuePercent > 100 ? "rgba(207,19,34,0.05)" : "rgba(56,158,13,0.05)", border: `1px solid ${totalRevenuePercent > 100 ? "#ffccc7" : "#b7eb8f"}` }}>
              <span style={fieldLabelStyle}>{isNGO ? "Funding Allocation" : "Revenue Allocation"}</span>
              <span style={{ fontSize: 13, fontWeight: "600", color: totalRevenuePercent > 100 ? "#cf1322" : "#389e0d" }}>
                {totalRevenuePercent > 100 ? `Total exceeds 100% (${totalRevenuePercent}%)` : totalRevenuePercent === 100 ? (isNGO ? "Full funding allocated" : "Full revenue allocated") : (isNGO ? `Funding allocated: ${totalRevenuePercent}%` : `Revenue allocated: ${totalRevenuePercent}%`)}
              </span>
            </div>
          )}
          {clients.map((client, idx) => {
            const type = /^other$/i.test(client.clientType || "") ? client.clientTypeOther || "Other" : client.clientType
            const industries = (client.industries || []).map((industry) => isNGO
              ? NGO_FOCUS_AREAS.find((option) => option.value === industry)?.label || industry
              : industry)
            const details = [
              ["Contact name", client.contactName ?? client.contactPerson],
              ["Contact role", client.contactRole],
              ["Email", client.contactEmail],
              ["Phone", client.contactNumber],
              [isNGO ? "Focus areas" : "Industries", industries.join(" • ")],
              [isNGO ? "Programmes supported" : "Offerings delivered", (client.offeringsDelivered || []).join(" • ")],
              ["Period", [client.deliveryStart, client.deliveryEnd].filter(Boolean).map(formatDate).join(" – ")],
              ["Reference consent", client.referencePermission],
              [isNGO ? "Continuation potential" : "Growth potential", client.growthPotential],
              [isNGO ? "Continuation details" : "Growth details", client.growthDetails],
            ].filter(([, value]) => value)
            return (
              <details key={client.id || idx} style={{ ...fieldCardStyle, marginBottom: 10 }}>
                <summary style={{ cursor: "pointer", color: "#372C27", fontWeight: 600, overflowWrap: "anywhere" }}>
                  {[client.name || (isNGO ? "Unnamed partner" : "Unnamed client"), type,
                    client.revenuePercentage !== "" && client.revenuePercentage != null
                      ? `${client.revenuePercentage}% ${isNGO ? "funding" : "revenue"}` : ""].filter(Boolean).join(" · ")}
                </summary>
                {details.length > 0 && (
                  <div style={{ ...grid3, marginTop: 10, overflowWrap: "anywhere" }}>
                    {details.map(([label, value]) => (
                      <div key={label}><span style={fieldLabelStyle}>{label}</span><span style={fieldValueStyle}>{value}</span></div>
                    ))}
                  </div>
                )}
              </details>
            )
          })}
        </div>
      )
    }

    return (
      <div style={sectionCardStyle}>
        {renderSectionHeader("productsServices", Package, isNGO ? "Programmes & Services" : "Products & Services")}
        {expandedSections.productsServices && (
          <div style={sectionContentStyle}>
            <div style={fieldCardStyle}><span style={fieldLabelStyle}>Offering Type</span><span style={fieldValueStyle}>{getOfferingTypeLabel()}</span></div>
            <div style={{ marginTop: "14px" }}>
              {isNGO && renderNgoProgrammes()}
              {renderOfferings()}
              {renderTargetMarket()}
              {renderKeyClients()}
            </div>
          </div>
        )}
      </div>
    )
  }

  const renderContactDetails = () => {
    const contact = data?.contactDetails || {}
    return (
      <div style={sectionCardStyle}>
        {renderSectionHeader("contactDetails", Mail, "Contact Details")}
        {expandedSections.contactDetails && (
          <div style={sectionContentStyle}>
            <div style={grid3}>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}>{isNGO ? "Primary Representative" : "Primary Contact"}</span><div style={{ fontSize: "14px", fontWeight: "600", color: "#372C27" }}>{contact.contactTitle || ""} {contact.contactName || "Not provided"}</div><div style={{ fontSize: 13, color: "#6B6B6B", marginTop: "2px" }}>{contact.position || "Position not specified"}</div></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}><Phone size={11} style={{ display: "inline", marginRight: "3px" }} /> {isNGO ? "Organisation Phone" : "Business Phone"}</span><span style={fieldValueStyle}>{contact.businessPhone || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}><Phone size={11} style={{ display: "inline", marginRight: "3px" }} /> {isNGO ? "Organisation WhatsApp / Mobile" : "Mobile"}</span><span style={fieldValueStyle}>{contact.mobile || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}><Mail size={11} style={{ display: "inline", marginRight: "3px" }} /> {isNGO ? "Official Email" : "Email"}</span><span style={fieldValueStyle}>{contact.email || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}><MapPin size={11} style={{ display: "inline", marginRight: "3px" }} /> Physical</span><span style={fieldValueStyle}>{contact.physicalAddress || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}><MapPin size={11} style={{ display: "inline", marginRight: "3px" }} /> Postal</span><span style={fieldValueStyle}>{contact.sameAsPhysical ? "Same as physical" : (contact.postalAddress || "Not provided")}</span></div>
            </div>
          </div>
        )}
      </div>
    )
  }

  const renderLegalCompliance = () => {
    const legal = data?.legalCompliance || {}

    if (isNGO) {
      return (
        <div style={sectionCardStyle}>
          {renderSectionHeader("legalCompliance", Shield, "Legal & Compliance")}
          {expandedSections.legalCompliance && (
            <div style={sectionContentStyle}>
              <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "10px" }}>Non-Profit Registrations & Approvals</h4>
              <div style={grid3}>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>DSD NPO Status</span><span style={fieldValueStyle}>{formatLabel(legal.dsdRegistrationStatus) || "Not registered"}</span></div>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>DSD NPO Number</span><span style={fieldValueStyle}>{legal.dsdRegistrationNumber || "Not provided"}</span></div>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>SARS Section 18A Status</span><span style={fieldValueStyle}>{legal.sars18aApproved === "yes" ? "Approved (Can issue tax receipts)" : "Not approved"}</span></div>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>PBO Reference Number</span><span style={fieldValueStyle}>{legal.pboReferenceNumber || "Not provided"}</span></div>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>VAT Exemption Status</span><span style={fieldValueStyle}>{legal.vatExempt === "yes" ? "VAT Exempt" : "Standard VAT Registered"}</span></div>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>Constitution / Founding Doc</span>{legal.constitutionDocument ? renderDocumentLink(legal.constitutionDocument.url || legal.constitutionDocument, "Constitution / Trust Deed") : <span style={fieldValueStyle}>Not uploaded</span>}</div>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>Annual DSD Narrative Report</span>{legal.annualDsdReport ? renderDocumentLink(legal.annualDsdReport.url || legal.annualDsdReport, "Latest DSD Report") : <span style={fieldValueStyle}>Not uploaded</span>}</div>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>B-BBEE / SED Recognition</span><span style={fieldValueStyle}>{legal.bbbeeLevel || legal.sedRecognition || "Not provided"}</span></div>
              </div>
            </div>
          )}
        </div>
      )
    }

    return (
      <div style={sectionCardStyle}>
        {renderSectionHeader("legalCompliance", Shield, "Legal & Compliance")}
        {expandedSections.legalCompliance && (
          <div style={sectionContentStyle}>
            <div style={grid3}>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}>Tax Number</span><span style={fieldValueStyle}>{legal.taxNumber || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}>Tax Clearance PIN</span><span style={fieldValueStyle}>{legal.taxClearancePin || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}>PAYE Number</span><span style={fieldValueStyle}>{legal.payeNumber || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}>VAT Number</span><span style={fieldValueStyle}>{legal.vatNumber || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}>UIF Status</span><span style={fieldValueStyle}>{formatLabel(legal.uifStatus) || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}>UIF Number</span><span style={fieldValueStyle}>{legal.uifNumber || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}>COIDA Number</span><span style={fieldValueStyle}>{legal.coidaNumber || "Not provided"}</span></div>
              <div style={fieldCardStyle}><span style={fieldLabelStyle}>B-BBEE Level</span><span style={fieldValueStyle}>{legal.bbbeeLevel || "Not provided"}</span></div>
              <div style={{ ...fieldCardStyle, gridColumn: '1 / -1' }}>
                <span style={fieldLabelStyle}><AlertTriangle size={11} /> Pending Legal Judgments</span>
                <span style={fieldValueStyle}>{legal.pendingLegalJudgments || "Not provided"}</span>
                {legal.pendingLegalJudgments === "Yes" && legal.pendingLegalJudgmentsDetails && <div style={{ marginTop: "6px", padding: "6px", background: "rgba(158, 110, 60,0.05)", borderRadius: "4px", fontSize: 13 }}>{legal.pendingLegalJudgmentsDetails}</div>}
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  const renderOwnershipManagement = () => {
    const om = data?.ownershipManagement || {}

    const renderFounders = () => {
      const founders = om.founders || []
      if (founders.length === 0) return null
      return (
        <div style={{ marginTop: "16px" }}>
          <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px" }}>Founders</h4>
          <div style={{ ...fieldCardStyle, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #BCAE9C" }}>
                  {["Name", "Country", "Contribution", "Active", "Race", "Gender", "Youth", "Disabled"].map((h) => (
                    <th key={h} style={{ padding: "6px 4px", textAlign: "left", fontSize: 13, fontWeight: "700", color: "#6B6B6B", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {founders.map((f, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #F2F0E6" }}>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontWeight: "600", fontSize: 13 }}>{f.name || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{f.country || f.nationality || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{f.roleDescription || f.contribution || "Founder"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{formatBoolean(f.isActive)}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{f.race || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{f.gender || "Not given"}</td>
                    <td style={{ padding: "5px 4px", fontSize: 13 }}>{formatBoolean(f.isYouth)}</td>
                    <td style={{ padding: "5px 4px", fontSize: 13 }}>{formatBoolean(f.isDisabled)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )
    }

    const renderShareholders = () => {
      const shareholders = om.shareholders || []
      if (shareholders.length === 0) return null
      return (
        <div style={{ marginTop: "16px" }}>
          <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px" }}>Shareholders</h4>
          <div style={{ ...fieldCardStyle, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #BCAE9C" }}>
                  {["Name", "Country", "%", "Issued", "Race", "Gender", "Appointment Date", "LinkedIn", "Youth", "Disabled", "Also Director"].map((h) => (
                    <th key={h} style={{ padding: "6px 4px", textAlign: "left", fontSize: 13, fontWeight: "700", color: "#6B6B6B", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shareholders.map((sh, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #F2F0E6" }}>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontWeight: "500", fontSize: 13 }}>{sh.name || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{sh.country || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontWeight: "600", fontSize: 13 }}>{sh.shareholding || "0"}%</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{sh.issuedShares || "0"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{sh.race || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{sh.gender || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{formatDate(sh.doa)}</td>
                    <td style={{ padding: "5px 4px" }}>{sh.linkedin ? renderLinkedInLink(sh.linkedin) : "Not given"}</td>
                    <td style={{ padding: "5px 4px", fontSize: 13 }}>{formatBoolean(sh.isYouth)}</td>
                    <td style={{ padding: "5px 4px", fontSize: 13 }}>{formatBoolean(sh.isDisabled)}</td>
                    <td style={{ padding: "5px 4px", fontSize: 13 }}>{formatBoolean(sh.isAlsoDirector)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )
    }

    const renderGoverningBody = () => {
      const directors = om.directors || om.governingBody || []
      if (directors.length === 0) return null
      const structure = data?.entityOverview?.legalStructure
      const bodyTitle = structure === "Trust"
        ? "Board of Trustees"
        : structure?.toLowerCase() === "voluntary association"
          ? "Management Committee"
          : isNGO ? "Governing Board / Directors" : "Directors"

      return (
        <div style={{ marginTop: "16px" }}>
          <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px" }}>{bodyTitle}</h4>
          <div style={{ ...fieldCardStyle, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #BCAE9C" }}>
                  {["Name", "Roles", "Nationality", "Appointment Date", ...(isNGO ? ["Term End"] : []), "Committee Membership", "Exec/Non-Exec", "Race", "Gender", "LinkedIn & CV", "Youth", "Disabled"].map((h) => (
                    <th key={h} style={{ padding: "6px 4px", textAlign: "left", fontSize: 13, fontWeight: "700", color: "#6B6B6B", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {directors.map((d, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #F2F0E6" }}>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontWeight: "500", fontSize: 13 }}>
                      {d.name || "Not given"}
                      {d.isChairperson && <span style={{ marginLeft: "4px", fontSize: 13, color: "#b45309", fontWeight: "700" }}>Chair</span>}
                    </td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{(d.roles || []).map((r) => r === "Other" ? (d.customRole || "Other") : r).join(", ") || "Member"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{d.nationality || "Not given"}</td>
                    <td style={{ padding: "5px 4px" }}>{formatDate(d.doa)}</td>
                    {isNGO && <td style={{ padding: "5px 4px" }}>{formatDate(d.termEndDate)}</td>}
                    <td style={{ padding: "5px 4px" }}>{(d.committeeMembership || []).map((item) => item === "Other" ? d.customCommittee || item : item).join(", ") || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{d.execType || "Non-Executive"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{d.race || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{d.gender || "Not given"}</td>
                    <td style={{ padding: "5px 4px" }}>
                      <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                        {d.linkedin && renderLinkedInLink(d.linkedin)}
                        {d.cv && renderDocumentLink(d.cv.url || d.cv, "CV")}
                        {!d.linkedin && !d.cv && "Not given"}
                      </div>
                    </td>
                    <td style={{ padding: "5px 4px" }}>{formatBoolean(d.isYouth)}</td>
                    <td style={{ padding: "5px 4px" }}>{formatBoolean(d.isDisabled)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )
    }

    const renderExecutives = () => {
      const executives = om.executives || []
      if (executives.length === 0) return null
      return (
        <div style={{ marginTop: "16px" }}>
          <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px" }}>
            {isNGO ? "Executive Leadership & Programme Leads" : "Executive Management"}
          </h4>
          <div style={{ ...fieldCardStyle, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #BCAE9C" }}>
                  {["Name", "Position", "Nationality", "Race", "Gender"].map((h) => (
                    <th key={h} style={{ padding: "6px 4px", textAlign: "left", fontSize: 13, fontWeight: "700", color: "#6B6B6B", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {executives.map((ex, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #F2F0E6" }}>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontWeight: "500", fontSize: 13 }}>{ex.name || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{ex.position === "Other" ? (ex.customPosition || "Other") : (ex.position || "Not given")}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{ex.nationality || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{ex.race || "Not given"}</td>
                    <td style={{ padding: "5px 4px", color: "#372C27", fontSize: 13 }}>{ex.gender || "Not given"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )
    }

    return (
      <div style={sectionCardStyle}>
        {renderSectionHeader("ownershipManagement", Users, isNGO ? "Leadership & Governance" : "Ownership & Management")}
        {expandedSections.ownershipManagement && (
          <div style={sectionContentStyle}>
            {!isNGO && (
              <div style={grid3}>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>Total Authorised Shares</span><span style={fieldValueStyle}>{om.totalAuthorisedShares || om.totalShares || "Not provided"}</span></div>
                <div style={fieldCardStyle}><span style={fieldLabelStyle}>Total Issued Shares</span><span style={fieldValueStyle}>{om.totalIssuedShares || "Not provided"}</span></div>
              </div>
            )}

            {isNGO ? renderFounders() : renderShareholders()}
            {renderGoverningBody()}
            {renderExecutives()}
          </div>
        )}
      </div>
    )
  }

  const renderOperationsOverview = () => {
    const ops = data?.operationsOverview || {}
    return (
      <div style={sectionCardStyle}>
        {renderSectionHeader("operationsOverview", FileCheck, "Operations Overview")}
        {expandedSections.operationsOverview && (
          <div style={sectionContentStyle}>
            {isNGO ? (
              <>
                <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px" }}>Delivery Capacity & Safeguarding</h4>
                <div style={grid3}>
                  <div style={fieldCardStyle}><span style={fieldLabelStyle}>Delivery Partners & Sub-Contracting</span><span style={fieldValueStyle}>{ops.deliveryPartners === "yes" ? "Engages delivery partners" : "Direct delivery"}</span></div>
                  <div style={fieldCardStyle}><span style={fieldLabelStyle}>Delivery Continuity & Partner Risk</span><span style={fieldValueStyle}>{ops.deliveryContinuityRisk === "yes" ? "Documented contingency in place" : "No formal contingency"}</span></div>
                  <div style={fieldCardStyle}><span style={fieldLabelStyle}>Premises & Venues</span><span style={fieldValueStyle}>{formatLabel(ops.premisesType) || "Field / Community Venues"}</span></div>
                  <div style={fieldCardStyle}><span style={fieldLabelStyle}>Active Volunteers</span><span style={fieldValueStyle}>{ops.activeVolunteersCount || data?.entityOverview?.volunteerCount || "0"}</span></div>
                  <div style={fieldCardStyle}><span style={fieldLabelStyle}>Beneficiary Safeguarding Policy</span><span style={fieldValueStyle}>{ops.safeguardingPolicies === "yes" ? "Formal safeguarding policy in place" : "In development"}</span></div>
                  <div style={fieldCardStyle}><span style={fieldLabelStyle}>Beneficiary Complaints Mechanism</span><span style={fieldValueStyle}>{ops.incidentReportingMechanism === "yes" ? "Documented feedback/complaints mechanism" : "Informal"}</span></div>
                </div>
              </>
            ) : (
              <div style={grid3}>
                {[
                  { q: "Multiple Key Suppliers", key: "multipleSuppliers" },
                  { q: "Documented Contingency Plan", key: "contingencyPlan" },
                  { q: "Track Performance Metrics", key: "trackPerformanceMetrics" },
                  { q: "3+ Successful Deliveries", key: "threeSuccessfulDeliveries" },
                  { q: "Capacity to Increase Output", key: "hasCapacityToIncrease" },
                  { q: "Formal Safety/Compliance", key: "hasFormalProcedures" },
                  { q: "Major Incidents (24m)", key: "hasMajorIncidents" },
                ].map(({ q, key }) => {
                  const v = ops[key]
                  return (
                    <div key={key} style={fieldCardStyle}>
                      <span style={fieldLabelStyle}>{q}</span>
                      <span style={fieldValueStyle}>{v === "yes" ? "Yes" : v === "no" ? "No" : "Not answered"}</span>
                    </div>
                  )
                })}
              </div>
            )}

            {ops.suppliers?.length > 0 && (
              <div style={{ marginTop: "16px" }}>
                <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px" }}>Suppliers</h4>
                <div style={{ ...fieldCardStyle, overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead><tr style={{ borderBottom: "2px solid #BCAE9C", backgroundColor: "#372C27" }}><th style={{ padding: "6px 8px", textAlign: "left", color: "#fff", fontWeight: "600", fontSize: 13 }}>#</th><th style={{ padding: "6px 8px", textAlign: "left", color: "#fff", fontWeight: "600", fontSize: 13 }}>Company</th><th style={{ padding: "6px 8px", textAlign: "left", color: "#fff", fontWeight: "600", fontSize: 13 }}>Contact</th></tr></thead>
                    <tbody>{ops.suppliers.map((s, i) => (<tr key={i} style={{ borderBottom: "1px solid #F2F0E6" }}><td style={{ padding: "5px 8px", color: "#372C27", fontSize: 13 }}>{i + 1}</td><td style={{ padding: "5px 8px", color: "#372C27", fontSize: 13 }}>{s.name || "Not given"}</td><td style={{ padding: "5px 8px", color: "#372C27", fontSize: 13 }}>{s.contact || "Not given"}</td></tr>))}</tbody>
                  </table>
                </div>
              </div>
            )}

            {ops.premisesStatus && (
              <div style={{ marginTop: "16px" }}>
                <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px" }}>Premises</h4>
                <div style={grid3}>
                  <div style={fieldCardStyle}><span style={fieldLabelStyle}>Status</span><span style={fieldValueStyle}>{formatLabel(ops.premisesStatus)}</span></div>
                  {ops.premisesType && <div style={fieldCardStyle}><span style={fieldLabelStyle}>Type</span><span style={fieldValueStyle}>{formatLabel(ops.premisesType)}</span></div>}
                  {ops.premisesSize && <div style={fieldCardStyle}><span style={fieldLabelStyle}>Size (sqm)</span><span style={fieldValueStyle}>{ops.premisesSize}</span></div>}
                  {ops.leaseExpiryDate && <div style={fieldCardStyle}><span style={fieldLabelStyle}>Lease Expiry</span><span style={fieldValueStyle}>{formatDate(ops.leaseExpiryDate)}</span></div>}
                </div>
              </div>
            )}

            {ops.industryAccreditations?.length > 0 && (
              <div style={{ marginTop: "16px" }}>
                <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px" }}>Industry Accreditations</h4>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                  {ops.industryAccreditations.map((acc, i) => (
                    <span key={i} style={{ padding: "3px 10px", borderRadius: "12px", fontSize: 13, fontWeight: "600", backgroundColor: "#f3ebe0", color: "#372C27", border: "1px solid #d6c4a8" }}>{acc}</span>
                  ))}
                </div>
              </div>
            )}

            {ops.operationalChallenges && (
              <div style={{ marginTop: "16px" }}>
                <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px" }}>{isNGO ? "Delivery & Operational Constraints" : "Operational Challenges"}</h4>
                <div style={{ background: "rgba(158, 110, 60,0.1)", borderRadius: "10px", padding: "12px", border: "1px solid rgba(158, 110, 60,0.2)" }}>
                  <p style={{ fontSize: 13, color: "#372C27", lineHeight: "1.6", margin: 0 }}>{ops.operationalChallenges}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
          <div style={{ display: "grid", gap: 12 }}>
            {/* Entity Overview */}
            {isSectionVisible("entityOverview") && <div style={sectionCardStyle}>
              {renderSectionHeader("entityOverview", Building, "Entity Overview")}
              {expandedSections.entityOverview && (
                <div style={sectionContentStyle}>
                  <div style={grid3}>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Registered Name</span><span style={fieldValueStyle}>{data?.entityOverview?.registeredName || "Not provided"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>{isNGO ? "Operating Name" : "Trading Name"}</span><span style={fieldValueStyle}>{data?.entityOverview?.tradingName || "Same as registered"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>{isNGO ? "Registration / Establishment Number" : "Registration Number"}</span><span style={fieldValueStyle}>{data?.entityOverview?.registrationNumber || "Not provided"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Entity Type</span><span style={fieldValueStyle}>{data?.entityOverview?.entityType || (isNGO ? "Non-Profit Organisation" : "SME")}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Legal Structure</span><span style={fieldValueStyle}>{data?.entityOverview?.legalStructure || "Not provided"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Entity Size</span><span style={fieldValueStyle}>{data?.entityOverview?.entitySize || "Not provided"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Financial Year End</span><span style={fieldValueStyle}>{formatYearEnd(data?.entityOverview?.financialYearEnd) || "Not provided"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Years in Operation</span><span style={fieldValueStyle}>{data?.entityOverview?.yearsInOperation || "Not provided"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Operation Stage</span><span style={fieldValueStyle}>{data?.entityOverview?.operationStage || "Not provided"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>{isNGO ? "Focus Sectors" : "Economic Sectors"}</span><span style={fieldValueStyle}>{data?.entityOverview?.economicSectors?.length > 0 ? data.entityOverview.economicSectors.map((s) => formatLabel(s)).join(" • ") : "Not provided"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>{isNGO ? "Countries of Operation" : "Countries"}</span><span style={fieldValueStyle}>{data?.entityOverview?.operatingCountries?.length > 0 ? data.entityOverview.operatingCountries.map((c) => formatLabel(c)).join(" • ") : "Not provided"}</span></div>
                    {data?.entityOverview?.operatingCountries?.includes("South Africa") && data?.entityOverview?.operatingProvinces?.length > 0 && (
                      <div style={fieldCardStyle}><span style={fieldLabelStyle}>Provinces (SA)</span><span style={fieldValueStyle}>{data.entityOverview.operatingProvinces.map((p) => formatLabel(p)).join(" • ")}</span></div>
                    )}
                    {isNGO && data?.entityOverview?.targetBeneficiaryGroups?.length > 0 && (
                      <div style={fieldCardStyle}><span style={fieldLabelStyle}>Target Beneficiary Groups</span><span style={fieldValueStyle}>{data.entityOverview.targetBeneficiaryGroups.map((b) => formatLabel(b)).join(" • ")}</span></div>
                    )}
                    {isNGO && data?.entityOverview?.communitiesServed && (
                      <div style={fieldCardStyle}><span style={fieldLabelStyle}>Communities Served</span><span style={fieldValueStyle}>{data.entityOverview.communitiesServed}</span></div>
                    )}
                  </div>
                  {isNGO && data?.entityOverview?.mission && (
                    <div style={{ background: "rgba(158, 110, 60,0.1)", borderRadius: "10px", padding: "12px", border: "1px solid rgba(158, 110, 60,0.2)", marginTop: "12px" }}>
                      <span style={{ ...fieldLabelStyle, fontWeight: "700" }}>Mission Statement</span>
                      <p style={{ fontSize: 14, color: "#372C27", lineHeight: "1.6", margin: 0 }}>{data.entityOverview.mission}</p>
                    </div>
                  )}
                  {data?.entityOverview?.businessDescription && (
                    <div style={{ background: "rgba(158, 110, 60,0.1)", borderRadius: "10px", padding: "12px", border: "1px solid rgba(158, 110, 60,0.2)", marginTop: "12px" }}>
                      <span style={{ ...fieldLabelStyle, fontWeight: "700" }}>{isNGO ? "Organisation Overview" : "Business Description"}</span>
                      <p style={{ fontSize: 14, color: "#372C27", lineHeight: "1.6", margin: 0 }}>{data.entityOverview.businessDescription}</p>
                    </div>
                  )}
                </div>
              )}
            </div>}

            {/* Brand Assets */}
            {isSectionVisible("brandAssets") && renderBrandAssets()}

            {/* Products & Services / Programmes & Services */}
            {isSectionVisible("productsServices") && renderProductsServices()}

            {/* Ownership & Management / Leadership & Governance */}
            {isSectionVisible("ownershipManagement") && renderOwnershipManagement()}

            {/* Contact Details */}
            {isSectionVisible("contactDetails") && renderContactDetails()}

            {/* Legal & Compliance */}
            {isSectionVisible("legalCompliance") && renderLegalCompliance()}

            {/* Financial Overview */}
            {isSectionVisible("financialOverview") && <div style={sectionCardStyle}>
              {renderSectionHeader("financialOverview", DollarSign, "Financial Overview")}
              {expandedSections.financialOverview && (
                <div style={sectionContentStyle}>
                  <h4 style={{ fontSize: "15px", fontWeight: "700", color: "#372C27", marginBottom: "10px" }}>A. Financial Performance</h4>

                  <h5 style={{ fontSize: 14, fontWeight: "600", color: "#372C27", marginBottom: "6px" }}>
                    {isNGO ? "Statement of Comprehensive Income (Surplus / Deficit)" : "Income Statement"}
                  </h5>
                  <div style={{ ...fieldCardStyle, overflowX: "auto", marginBottom: "12px" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead><tr style={{ backgroundColor: "#372C27" }}><th style={{ padding: "6px 8px", textAlign: "left", color: "#fff", fontWeight: "600", fontSize: 13 }}>Line</th><th style={{ padding: "6px 8px", textAlign: "right", color: "#fff", fontWeight: "600", fontSize: 13 }}>Current</th><th style={{ padding: "6px 8px", textAlign: "right", color: "#fff", fontWeight: "600", fontSize: 13 }}>Previous</th></tr></thead>
                      <tbody>
                        {[
                          { label: "Currency", current: data?.financialOverview?.incomeCurrency || "ZAR" },
                          { label: isNGO ? "Total Income (Grants, Donations & Subsidies)" : "Turnover", current: data?.financialOverview?.incomeTurnoverCurrent, previous: data?.financialOverview?.incomeTurnoverPrevious },
                          { label: isNGO ? "Direct Programme Costs" : "COGS", current: data?.financialOverview?.incomeCOGSCurrent, previous: data?.financialOverview?.incomeCOGSPrevious },
                          { label: isNGO ? "Net Programme Contribution" : "Gross Profit", current: data?.financialOverview?.incomeGrossProfitCurrent, previous: data?.financialOverview?.incomeGrossProfitPrevious, hl: true },
                          { label: isNGO ? "Operating Surplus / (Deficit)" : "Operating Profit", current: data?.financialOverview?.incomeOperatingProfitCurrent, previous: data?.financialOverview?.incomeOperatingProfitPrevious },
                          { label: isNGO ? "Total Surplus / (Deficit)" : "Net Profit", current: data?.financialOverview?.incomeNetProfitCurrent, previous: data?.financialOverview?.incomeNetProfitPrevious, hl: true },
                        ].filter((r) => r.current || r.previous || r.label === "Currency").map((row, i) => (
                          <tr key={i} style={{ borderBottom: "1px solid #F2F0E6", backgroundColor: row.hl ? "#f9f7f3" : "transparent" }}>
                            <td style={{ padding: "5px 8px", fontWeight: row.hl ? "600" : "400", color: "#372C27", fontSize: 13 }}>{row.label}</td>
                            <td style={{ padding: "5px 8px", textAlign: "right", color: "#372C27", fontSize: 13 }}>{row.current || "Not given"}</td>
                            <td style={{ padding: "5px 8px", textAlign: "right", color: "#372C27", fontSize: 13 }}>{row.previous || "Not given"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* NGO Income Sources Breakdown */}
                  {isNGO && data?.financialOverview?.incomeSources?.length > 0 && (
                    <>
                      <h5 style={{ fontSize: 14, fontWeight: "600", color: "#372C27", marginBottom: "6px", marginTop: "14px" }}>Income Sources Breakdown</h5>
                      <div style={{ ...fieldCardStyle, overflowX: "auto", marginBottom: "12px" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                          <thead>
                            <tr style={{ borderBottom: "2px solid #BCAE9C", backgroundColor: "#6B6B6B" }}>
                              <th style={{ padding: "6px 8px", textAlign: "left", color: "#ffffff", fontWeight: "600", fontSize: 13 }}>Source Type</th>
                              <th style={{ padding: "6px 8px", textAlign: "right", color: "#ffffff", fontWeight: "600", fontSize: 13 }}>Amount (ZAR)</th>
                              <th style={{ padding: "6px 8px", textAlign: "right", color: "#ffffff", fontWeight: "600", fontSize: 13 }}>Share</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.financialOverview.incomeSources.map((src, i) => (
                              <tr key={i} style={{ borderBottom: "1px solid #F2F0E6" }}>
                                <td style={{ padding: "5px 8px", color: "#372C27", fontSize: 13 }}>{src.sourceName || formatLabel(src.sourceType)}</td>
                                <td style={{ padding: "5px 8px", textAlign: "right", color: "#372C27", fontSize: 13 }}>{money(src.amount)}</td>
                                <td style={{ padding: "5px 8px", textAlign: "right", color: "#372C27", fontSize: 13 }}>{src.percentage || 0}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}

                  {/* NGO Key Funders & Funding Commitments */}
                  {isNGO && data?.financialOverview?.keyFunders?.length > 0 && (
                    <>
                      <h5 style={{ fontSize: 14, fontWeight: "600", color: "#372C27", marginBottom: "6px", marginTop: "14px" }}>Key Funders & Funding Commitments</h5>
                      <div style={{ ...fieldCardStyle, overflowX: "auto", marginBottom: "12px" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                          <thead>
                            <tr style={{ borderBottom: "2px solid #BCAE9C", backgroundColor: "#6B6B6B" }}>
                              <th style={{ padding: "6px 8px", textAlign: "left", color: "#ffffff", fontWeight: "600", fontSize: 13 }}>Funder Name</th>
                              <th style={{ padding: "6px 8px", textAlign: "left", color: "#ffffff", fontWeight: "600", fontSize: 13 }}>Purpose</th>
                              <th style={{ padding: "6px 8px", textAlign: "right", color: "#ffffff", fontWeight: "600", fontSize: 13 }}>Amount</th>
                              <th style={{ padding: "6px 8px", textAlign: "center", color: "#ffffff", fontWeight: "600", fontSize: 13 }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.financialOverview.keyFunders.map((funder, i) => (
                              <tr key={i} style={{ borderBottom: "1px solid #F2F0E6" }}>
                                <td style={{ padding: "5px 8px", fontWeight: "600", color: "#372C27", fontSize: 13 }}>{funder.funderName || "Confidential"}</td>
                                <td style={{ padding: "5px 8px", color: "#372C27", fontSize: 13 }}>{funder.programmePurpose || "General Support"}</td>
                                <td style={{ padding: "5px 8px", textAlign: "right", color: "#372C27", fontSize: 13 }}>{money(funder.committedAmount)}</td>
                                <td style={{ padding: "5px 8px", textAlign: "center", color: "#372C27", fontSize: 13 }}>{formatLabel(funder.status || "Committed")}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}

                  {/* NGO Financial Sustainability & Cash Runway */}
                  {isNGO && (
                    <>
                      <h5 style={{ fontSize: 14, fontWeight: "600", color: "#372C27", marginBottom: "6px", marginTop: "14px" }}>Financial Sustainability & Cash Runway</h5>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px", marginBottom: "14px" }}>
                        <div style={fieldCardStyle}><span style={fieldLabelStyle}>Unrestricted Cash</span><span style={fieldValueStyle}>{money(data.financialOverview.unrestrictedCash)}</span></div>
                        <div style={fieldCardStyle}><span style={fieldLabelStyle}>Monthly Burn</span><span style={fieldValueStyle}>{money(data.financialOverview.monthlyOperatingBurn)}</span></div>
                        <div style={fieldCardStyle}><span style={fieldLabelStyle}>Calculated Runway</span><span style={{ ...fieldValueStyle, fontWeight: "700", color: "#6B6B6B" }}>{data.financialOverview.cashRunwayMonths ? `${data.financialOverview.cashRunwayMonths} Months` : "Not calculated"}</span></div>
                        <div style={fieldCardStyle}><span style={fieldLabelStyle}>Restricted Balances</span><span style={fieldValueStyle}>{money(data.financialOverview.restrictedBalances)}</span></div>
                      </div>
                    </>
                  )}

                  <h5 style={{ fontSize: 14, fontWeight: "600", color: "#372C27", marginBottom: "6px", marginTop: "12px" }}>Balance Sheet</h5>
                  <div style={{ ...fieldCardStyle, overflowX: "auto", marginBottom: "12px" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead><tr style={{ backgroundColor: "#372C27" }}><th style={{ padding: "6px 8px", textAlign: "left", color: "#fff", fontWeight: "600", fontSize: 13 }}>Line</th><th style={{ padding: "6px 8px", textAlign: "right", color: "#fff", fontWeight: "600", fontSize: 13 }}>Current</th><th style={{ padding: "6px 8px", textAlign: "right", color: "#fff", fontWeight: "600", fontSize: 13 }}>Previous</th></tr></thead>
                      <tbody>
                        {[
                          { label: "Current Assets", current: data?.financialOverview?.balanceCurrentAssetsCurrent, previous: data?.financialOverview?.balanceCurrentAssetsPrevious },
                          { label: "Total Assets", current: data?.financialOverview?.balanceTotalAssetsCurrent, previous: data?.financialOverview?.balanceTotalAssetsPrevious, hl: true },
                          { label: "Current Liabilities", current: data?.financialOverview?.balanceCurrentLiabilitiesCurrent, previous: data?.financialOverview?.balanceCurrentLiabilitiesPrevious },
                          { label: "Long Term Liabilities", current: data?.financialOverview?.balanceLongTermLiabilitiesCurrent, previous: data?.financialOverview?.balanceLongTermLiabilitiesPrevious },
                          { label: isNGO ? "Accumulated Funds / Net Assets" : "Equity", current: data?.financialOverview?.balanceEquityCurrent, previous: data?.financialOverview?.balanceEquityPrevious },
                          { label: "Total Liabilities", current: data?.financialOverview?.balanceTotalLiabilitiesCurrent, previous: data?.financialOverview?.balanceTotalLiabilitiesPrevious, hl: true },
                        ].filter((r) => r.current || r.previous).map((row, i) => (
                          <tr key={i} style={{ borderBottom: "1px solid #F2F0E6", backgroundColor: row.hl ? "#f9f7f3" : "transparent" }}>
                            <td style={{ padding: "5px 8px", fontWeight: row.hl ? "600" : "400", color: "#372C27", fontSize: 13 }}>{row.label}</td>
                            <td style={{ padding: "5px 8px", textAlign: "right", color: "#372C27", fontSize: 13 }}>{row.current || "Not given"}</td>
                            <td style={{ padding: "5px 8px", textAlign: "right", color: "#372C27", fontSize: 13 }}>{row.previous || "Not given"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <h4 style={{ fontSize: "15px", fontWeight: "700", color: "#372C27", marginBottom: "10px", marginTop: "16px" }}>B. Financial Management &amp; Systems</h4>
                  <div style={grid3}>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Books Up to Date</span><span style={fieldValueStyle}>{formatLabel(data?.financialOverview?.booksUpToDate)}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Management Accounts</span><span style={fieldValueStyle}>{formatLabel(data?.financialOverview?.hasManagementAccounts)}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Accounting Software</span><span style={fieldValueStyle}>{formatLabel(data?.financialOverview?.hasAccountingSoftware)}{data?.financialOverview?.accountingSoftwareName ? ` (${data.financialOverview.accountingSoftwareName})` : ""}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Insured</span><span style={fieldValueStyle}>{data?.financialOverview?.isInsured === "yes" ? "Yes" : data?.financialOverview?.isInsured === "no" ? "No" : "Not provided"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Financial Statements</span><span style={fieldValueStyle}>{formatLabel(data?.financialOverview?.hasFinancialStatements || data?.financialOverview?.preparedStatements)}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>{isNGO ? "Financials Audited / Reviewed" : "Financials Audited"}</span><span style={fieldValueStyle}>{formatLabel(data?.financialOverview?.financialsAudited)}</span></div>
                  </div>

                  <h4 style={{ fontSize: "15px", fontWeight: "700", color: "#372C27", marginBottom: "10px", marginTop: "16px" }}>C. Support Intent</h4>
                  <div style={grid3}>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>{isNGO ? "Seeking Funding & Donor Support" : "Seeking Funding"}</span><span style={fieldValueStyle}>{formatLabel(data?.financialOverview?.seekingFunding)}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Support Type Needed</span><span style={fieldValueStyle}>{data?.financialOverview?.supportTypeNeeded?.length > 0 ? data.financialOverview.supportTypeNeeded.map((s) => formatLabel(s)).join(" • ") : "None"}</span></div>
                  </div>
                </div>
              )}
            </div>}

            {/* Operations Overview */}
            {isSectionVisible("operationsOverview") && renderOperationsOverview()}

            {/* Governance & ESG Overview */}
            {isSectionVisible("governance") && <div style={sectionCardStyle}>
              {renderSectionHeader("governance", FileCheck, isNGO ? "Governance & ESG" : "ESG Overview")}
              {expandedSections.governance && (
                <div style={sectionContentStyle}>
                  <h4 style={{ fontSize: "15px", fontWeight: "700", color: "#372C27", marginBottom: "10px" }}>Policies &amp; Controls</h4>
                  {data?.governance?.governanceChecklist && Object.keys(data.governance.governanceChecklist).length > 0 ? (
                    <>
                      <div style={{ background: "rgba(158, 110, 60,0.1)", borderRadius: "10px", padding: "14px", border: "1px solid rgba(158, 110, 60,0.2)", marginBottom: "14px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                          <span style={{ fontSize: 14, fontWeight: "600", color: "#372C27" }}>Progress</span>
                          <span style={{ fontSize: 14, fontWeight: "600", color: "#6B6B6B" }}>{Object.values(data.governance.governanceChecklist).filter(Boolean).length} completed</span>
                        </div>
                        <div style={{ width: "100%", background: "rgba(188, 174, 156,0.3)", borderRadius: "6px", height: "10px", overflow: "hidden" }}>
                          <div style={{ height: "100%", background: "#372C27", width: `${(Object.values(data.governance.governanceChecklist).filter(Boolean).length / Object.keys(data.governance.governanceChecklist).length) * 100}%`, borderRadius: "6px" }} />
                        </div>
                      </div>
                      <div style={grid3}>
                        {Object.entries(data.governance.governanceChecklist).filter(([, v]) => v === true).map(([key], i) => (
                          <div key={i} style={{ background: "rgba(158, 110, 60,0.1)", borderRadius: "8px", padding: "8px 10px", border: "1px solid rgba(158, 110, 60,0.2)", display: "flex", alignItems: "center", gap: "6px" }}>
                            <CheckSquare size={13} color="#9E6E3C" />
                            <span style={{ fontSize: 13, color: "#372C27", fontWeight: "500" }}>{key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div style={{ background: "rgba(188, 174, 156,0.1)", borderRadius: "10px", padding: "18px", border: "1px solid rgba(188, 174, 156,0.2)", textAlign: "center", color: "#6B6B6B", fontSize: 13 }}>
                      No policies &amp; controls completed yet.
                    </div>
                  )}

                  <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px", marginTop: "16px" }}>
                    {isNGO ? "Governing Body & Accountability" : "Conflict of Interest"}
                  </h4>
                  <div style={fieldCardStyle}>
                    <span style={fieldLabelStyle}>{isNGO ? "Board Members with Multiple Directorships / Interests" : "Members Have Multiple SMEs/NGOs"}</span>
                    <span style={fieldValueStyle}>{data?.governance?.membersHaveMultipleBusinesses || "Not specified"}</span>
                  </div>

                  <h4 style={{ fontSize: "14px", fontWeight: "700", color: "#372C27", marginBottom: "8px", marginTop: "16px" }}>Ethics Training</h4>
                  <div style={grid3}>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Ethics Training Frequency</span><span style={fieldValueStyle}>{data?.governance?.ethicsTrainingFrequency || "Not specified"}</span></div>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Last Ethics Training Date</span><span style={fieldValueStyle}>{formatDate(data?.governance?.lastEthicsTrainingDate) || "Not specified"}</span></div>
                  </div>
                </div>
              )}
            </div>}

            {/* Declaration & Consent — includes How Did You Hear at the END */}
            {isSectionVisible("declarationConsent") && <div style={sectionCardStyle}>
              {renderSectionHeader("declarationConsent", CheckSquare, "Declaration & Consent")}
              {expandedSections.declarationConsent && (
                <div style={sectionContentStyle}>
                  <div style={grid3}>
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>Declaration of Accuracy</span><span style={fieldValueStyle}>{data?.declarationConsent?.accuracy ? "Confirmed" : "Not confirmed"}</span></div>
                    {isNGO && (
                      <div style={fieldCardStyle}><span style={fieldLabelStyle}>Authority to Submit Profile</span><span style={fieldValueStyle}>{data?.declarationConsent?.authorisedSubmitter ? "Confirmed" : "Not confirmed"}</span></div>
                    )}
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>{isNGO ? "Organisation Data Processing" : "Consent for Data Processing"}</span><span style={fieldValueStyle}>{data?.declarationConsent?.dataProcessing ? "Confirmed" : "Not confirmed"}</span></div>
                    {TERMS_PUBLISHED && <div style={fieldCardStyle}><span style={fieldLabelStyle}>Terms and Conditions</span><span style={fieldValueStyle}>{data?.declarationConsent?.termsConditions ? "Accepted" : "Not accepted"}</span></div>}
                    <div style={fieldCardStyle}><span style={fieldLabelStyle}>{isNGO ? "Marketplace Directory Listing" : "Opt-in for Promotional Visibility"}</span><span style={fieldValueStyle}>{(data?.declarationConsent?.promotionalVisibility ?? data?.declarationConsent?.termsConditions) ? "Yes" : "No"}</span></div>
                  </div>

                  {(data?.howDidYouHear?.source || data?.declarationConsent?.howDidYouHear?.source) && (
                    <>
                      <h4 style={{ fontSize: "15px", fontWeight: "700", color: "#372C27", marginBottom: "10px", marginTop: "16px" }}>How Did You Hear About Us?</h4>
                      <div style={grid3}>
                        <div style={fieldCardStyle}><span style={fieldLabelStyle}>Source</span><span style={fieldValueStyle}>{formatLabel(data?.howDidYouHear?.source || data?.declarationConsent?.howDidYouHear?.source) || "Not provided"}</span></div>
                        {(data?.howDidYouHear?.otherSource || data?.declarationConsent?.howDidYouHear?.otherSource) && (
                          <div style={fieldCardStyle}><span style={fieldLabelStyle}>Other Source</span><span style={fieldValueStyle}>{data.howDidYouHear?.otherSource || data.declarationConsent?.otherSource}</span></div>
                        )}
                        {(data?.howDidYouHear?.referralName || data?.declarationConsent?.howDidYouHear?.referralName) && (
                          <div style={fieldCardStyle}><span style={fieldLabelStyle}>Referred By</span><span style={fieldValueStyle}>{data.howDidYouHear?.referralName || data.declarationConsent?.howDidYouHear?.referralName}</span></div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>}
          </div>
  )
}

export default ProfileSummary
