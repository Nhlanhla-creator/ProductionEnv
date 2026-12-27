import { createContext, useContext } from "react";

/** The section people work in every week. NGOs run an organisation, SMEs run a business (agreed 24 Dec 2026). */
export const runLabel = (ngo) => (ngo ? "Run my organisation" : "Run my business");
export const OrgContext = createContext({ ngo: false, name: "", sectors: [] });
/** The name of a section, in the organisation's own words. */
export const useSectionLabel = () => { const { ngo } = useContext(OrgContext); return (b) => (b?.id === "mos" ? runLabel(ngo) : b?.label); };
