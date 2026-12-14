"use client"
import { useEffect, useState } from "react"
import FormField from "./form-field"
import FileUpload from "./file-upload"
import './UniversalProfile.css';
import { db } from "../../firebaseConfig"
import { doc, getDoc } from "firebase/firestore"
import { checkIsNGO } from "./ngoTaxonomy"
import { getProfileOwnerId } from "../../utils/profile-context"

// Phone numbers in any country's format: digits, spaces, brackets, dashes, an optional leading +.
const phoneOk = (v) => !String(v || "").trim() || /^\+?[\d\s()-]{7,20}$/.test(String(v).trim())
const PHONE_HINT = "Include the country code for numbers outside South Africa, e.g. +263 77 123 4567."

export default function ContactDetails({ data = {}, updateData, isNGO: isNgoProp, allFormData }) {
  const [formData, setFormData] = useState({})
  const [touched, setTouched] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const isNGO = typeof isNgoProp === "boolean" ? isNgoProp : checkIsNGO(allFormData || { contactDetails: data });

  // Load data from Firebase when component mounts
  useEffect(() => {
    const loadContactDetails = async () => {
      try {
        setIsLoading(true)
        const isOnboarding = sessionStorage.getItem("isOnboarding") === "true";
        if (isOnboarding) {
          setFormData(data || {});
          setIsLoading(false);
          return;
        }

        const userId = await getProfileOwnerId()
        
        if (!userId) {
          setIsLoading(false)
          return
        }

        // Load from the universalProfiles collection (matching your main structure)
        const docRef = doc(db, "universalProfiles", userId)
        const docSnap = await getDoc(docRef)

        if (docSnap.exists()) {
          const profileData = docSnap.data()
          
          // Check if contactDetails data exists
          if (profileData.contactDetails) {
            const contactData = profileData.contactDetails
            setFormData(contactData)
            updateData(contactData)
          } else {
            // If no data exists, initialize with passed data or default structure
            const initData = Object.keys(data).length > 0 ? data : {
              contactTitle: "",
              contactName: "",
              position: "",
              contactId: "",
              businessPhone: "",
              businessWhatsApp: "",
              mobile: "",
              email: "",
              website: "",
              physicalAddress: "",
              sameAsPhysical: false,
              postalAddress: "",
              linkedin: "",
              facebook: "",
              x: "",
              instagram: "",
              youtube: "",
              proofOfAddress: []
            }
            setFormData(initData)
            updateData(initData)
          }
        } else {
          // No profile exists yet, use passed data or default structure
          const initData = Object.keys(data).length > 0 ? data : {
            contactTitle: "",
            contactName: "",
            position: "",
            contactId: "",
            businessPhone: "",
            businessWhatsApp: "",
            mobile: "",
            email: "",
            website: "",
            physicalAddress: "",
            sameAsPhysical: false,
            postalAddress: "",
            linkedin: "",
            facebook: "",
            x: "",
            instagram: "",
            youtube: "",
            proofOfAddress: []
          }
          setFormData(initData)
          updateData(initData)
        }
      } catch (error) {
        console.error("Error loading contact details:", error)
        // Fallback to passed data on error
        const fallbackData = Object.keys(data).length > 0 ? data : {
          contactTitle: "",
          contactName: "",
          position: "",
          contactId: "",
          businessPhone: "",
          businessWhatsApp: "",
          mobile: "",
          email: "",
          website: "",
          physicalAddress: "",
          sameAsPhysical: false,
          postalAddress: "",
          linkedin: "",
          facebook: "",
          x: "",
          instagram: "",
          youtube: "",
          proofOfAddress: []
        }
        setFormData(fallbackData)
        updateData(fallbackData)
      } finally {
        setIsLoading(false)
      }
    }

    loadContactDetails()
  }, []) // Remove data dependency to prevent infinite loops

  // Update form data when data prop changes (but only if not loading from Firebase)
  useEffect(() => {
    if (!isLoading && Object.keys(formData).length === 0) {
      setFormData(data)
    }
  }, [data, isLoading])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    const updatedValue = type === "checkbox" ? checked : value
    const updatedData = { ...formData, [name]: updatedValue }
    setFormData(updatedData)
    updateData(updatedData)
  }

  const handleFileChange = (name, files) => {
    const updatedData = { ...formData, [name]: files }
    setFormData(updatedData)
    updateData(updatedData)
  }

  // Show loading state while fetching data
  if (isLoading) {
    return (
      <div className="contact-details-loading">
        <h2 className="text-2xl font-bold text-brown-800 mb-6">Contact Details</h2>
        <p>Loading your information...</p>
      </div>
    )
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-brown-800 mb-6">Contact Details</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className="text-lg font-semibold text-brown-700 mb-4">Primary Contact Person</h3>
          {(() => {
            // Reuse people already in the profile instead of typing them again.
            const om = allFormData?.ownershipManagement || {}
            const people = [...(om.directors || []).map((d) => ({ name: d?.name, role: (Array.isArray(d?.roles) && d.roles[0]) || "Director" })), ...(om.executives || []).map((e) => ({ name: e?.name, role: e?.position === "Other" ? e?.customPosition : e?.position }))]
              .filter((p) => typeof p.name === "string" && p.name.trim())
              .filter((p, i, all) => all.findIndex((q) => q.name.trim() === p.name.trim()) === i)
              .slice(0, 4)
            if (!people.length) return null
            return (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 12, fontSize: 13 }}>
                <span style={{ color: "#6B6B6B" }}>Use someone from your profile:</span>
                {people.map((p) => (
                  <button key={p.name} type="button" onClick={() => { const u = { ...formData, contactName: p.name.trim(), position: formData.position || p.role || "" }; setFormData(u); updateData(u) }}
                    style={{ border: "1px solid #D3D2CE", background: "#FFFFFF", borderRadius: 999, padding: "4px 12px", minHeight: 32, fontSize: 13, color: "#372C27", cursor: "pointer" }}>
                    {p.name.trim()}
                  </button>
                ))}
              </div>
            )
          })()}

          <div className="grid grid-cols-3 gap-4 mb-4">
            <FormField label="Title" required>
              <select
                name="contactTitle"
                value={formData.contactTitle || ""}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
                required
              >
                <option value="">Select</option>
                <option value="mr">Mr</option>
                <option value="mrs">Mrs</option>
                <option value="ms">Ms</option>
                <option value="dr">Dr</option>
                <option value="prof">Prof</option>
              </select>
            </FormField>

            <FormField label="Name" required className="col-span-2">
              <input
                type="text"
                name="contactName"
                value={formData.contactName || ""}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
                required
              />
            </FormField>
          </div>

          <FormField label="Position" required>
            <input
              type="text"
              name="position"
              value={formData.position || ""}
              onChange={handleChange}
              placeholder="e.g. CEO, Founder, Director"
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
              required
            />
          </FormField>

         

          <FormField label={isNGO ? "Organisation Phone" : "Business Phone"} required>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              name="businessPhone"
              onBlur={() => setTouched((t) => ({ ...t, businessPhone: true }))}
              aria-invalid={touched.businessPhone && !phoneOk(formData.businessPhone) ? "true" : undefined}
              value={formData.businessPhone || ""}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
              required
            />
            {touched.businessPhone && !phoneOk(formData.businessPhone) && <div className="up-field-error" role="alert">Enter a phone number with digits only, for example +27 82 123 4567.</div>}
            <div style={{ fontSize: 12.5, color: "#6B6B6B", marginTop: 4 }}>{PHONE_HINT}</div>
          </FormField>

          <FormField label={isNGO ? "Organisation WhatsApp" : "Business WhatsApp"}>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              name="businessWhatsApp"
              onBlur={() => setTouched((t) => ({ ...t, businessWhatsApp: true }))}
              aria-invalid={touched.businessWhatsApp && !phoneOk(formData.businessWhatsApp) ? "true" : undefined}
              value={formData.businessWhatsApp || ""}
              onChange={handleChange}
              placeholder="+27 82 123 4567"
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
            />
            {touched.businessWhatsApp && !phoneOk(formData.businessWhatsApp) && <div className="up-field-error" role="alert">Enter a phone number with digits only, for example +27 82 123 4567.</div>}
            {formData.businessPhone && formData.businessWhatsApp !== formData.businessPhone && (
              <button type="button" onClick={() => { const u = { ...formData, businessWhatsApp: formData.businessPhone }; setFormData(u); updateData(u) }}
                style={{ marginTop: 6, border: 0, background: "none", color: "#754A2D", fontWeight: 600, fontSize: 13, cursor: "pointer", padding: 0, minHeight: 28 }}>
                Same as {isNGO ? "organisation" : "business"} phone
              </button>
            )}
          </FormField>

          <FormField label="Mobile" required>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              name="mobile"
              onBlur={() => setTouched((t) => ({ ...t, mobile: true }))}
              aria-invalid={touched.mobile && !phoneOk(formData.mobile) ? "true" : undefined}
              value={formData.mobile || ""}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
              required
            />
            {touched.mobile && !phoneOk(formData.mobile) && <div className="up-field-error" role="alert">Enter a phone number with digits only, for example +27 82 123 4567.</div>}
          </FormField>

          <FormField label={isNGO ? "Organisation Email" : "Email"} required>
            <input
              type="email"
              name="email"
              value={formData.email || ""}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
              required
            />
          </FormField>

          <FormField label="Website">
            <input
              type="text"
              name="website"
              value={formData.website || ""}
              onChange={handleChange}
              placeholder="https://yourbusiness.co.za or yourbusiness.co.za"
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
            />
          </FormField>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-brown-700 mb-4">Address Information</h3>

          <FormField label="Physical Address" required>
            <textarea
              name="physicalAddress"
              value={formData.physicalAddress || ""}
              onChange={handleChange}
              rows={3}
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
              required
            ></textarea>
          </FormField>

          <div className="mb-4">
            <label className="flex items-center">
              <input
                type="checkbox"
                name="sameAsPhysical"
                checked={formData.sameAsPhysical || false}
                onChange={handleChange}
                className="h-4 w-4 text-brown-600 focus:ring-brown-500 border-brown-300 rounded"
              />
              <span className="ml-2 text-sm text-brown-700">Postal address same as physical</span>
            </label>
          </div>

          {!formData.sameAsPhysical && (
            <FormField label="Postal Address" required>
              <textarea
                name="postalAddress"
                value={formData.postalAddress || ""}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
                required={!formData.sameAsPhysical}
              ></textarea>
            </FormField>
          )}

          <h3 className="text-lg font-semibold text-brown-700 mt-6 mb-4">Social Media Links</h3>
          <p style={{ fontSize: 13, color: "#6B6B6B", margin: "-8px 0 12px" }}>Marketing Studio uses these to open your own pages when you publish.</p>

          <FormField label="LinkedIn">
            <input
              type="text"
              name="linkedin"
              value={formData.linkedin || ""}
              onChange={handleChange}
              placeholder="LinkedIn profile or company URL, or handle"
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
            />
          </FormField>

          <FormField label="Facebook">
            <input
              type="text"
              name="facebook"
              value={formData.facebook || ""}
              onChange={handleChange}
              placeholder="Facebook page URL or handle"
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
            />
          </FormField>

          <FormField label="X (formerly Twitter)">
            <input
              type="text"
              name="x"
              value={formData.x || ""}
              onChange={handleChange}
              placeholder="X or Twitter URL, or handle"
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
            />
          </FormField>

          <FormField label="Instagram">
            <input
              type="text"
              name="instagram"
              value={formData.instagram || ""}
              onChange={handleChange}
              placeholder="Instagram URL or handle"
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
            />
          </FormField>

          <FormField label="YouTube">
            <input
              type="text"
              name="youtube"
              value={formData.youtube || ""}
              onChange={handleChange}
              placeholder="YouTube channel URL or handle"
              className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
            />
          </FormField>
        </div>
      </div>


     
    </div>
  )
}