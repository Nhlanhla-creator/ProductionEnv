import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { isNgoProfileData } from "../../smses/UniversalProfile/ngoTaxonomy";
import { isNgoAccount } from "../../smses/ngo/ngoMenu";

/** Whether the company is an NGO. If it can't be read, the SME wording shows. */
export async function isNgoCompany(companyId) {
  if (!companyId) return false;
  const read = async (name) => {
    try { const snap = await getDoc(doc(db, name, companyId)); return snap.exists() ? snap.data() : {}; } catch { return {}; }
  };
  const [user, profile] = await Promise.all([read("users"), read("universalProfiles")]);
  return isNgoAccount(user, isNgoProfileData(profile));
}
