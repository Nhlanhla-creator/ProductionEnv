import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { isNgoProfileData } from "../../smses/UniversalProfile/ngoTaxonomy";
import { isNgoAccount } from "../../smses/ngo/ngoMenu";

/** The company's type, name and sector from its account and profile. If they can't be read, the SME wording shows. */
export async function readOrg(companyId) {
  if (!companyId) return { ngo: false, name: "", sectors: [] };
  const read = async (name) => {
    try { const snap = await getDoc(doc(db, name, companyId)); return snap.exists() ? snap.data() : {}; } catch { return {}; }
  };
  const [user, profile] = await Promise.all([read("users"), read("universalProfiles")]);
  const about = profile.entityOverview || {};
  return { ngo: isNgoAccount(user, isNgoProfileData(profile)), name: about.tradingName || about.registeredName || "", sectors: [].concat(about.economicSectors || []).filter((x) => typeof x === "string") };
}
export const isNgoCompany = async (companyId) => (await readOrg(companyId)).ngo;
