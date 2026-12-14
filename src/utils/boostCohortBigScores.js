import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db as defaultDb } from "../firebaseConfig";
import databaseService from "../services/databaseService";

const DEFAULT_TARGETS = {
  ivory: {
    matchKey: "ivory",
    bigScore: 88,
    compliance: 90,
    legitimacy: 88,
    fundability: 86,
    leadership: 92,
    operational: 85,
  },
  yale: {
    matchKey: "yale",
    bigScore: 91,
    compliance: 92,
    legitimacy: 90,
    fundability: 94,
    leadership: 89,
    operational: 88,
  },
};

const normalizeName = (val) => (val || "").toString().trim().toLowerCase();

const matchTargetKey = (candidateNames, targetsMap) => {
  const cleaned = candidateNames.map(normalizeName).filter(Boolean);
  for (const key of Object.keys(targetsMap)) {
    const needle = normalizeName(key);
    if (cleaned.some((name) => name === needle || name.includes(needle))) {
      return key;
    }
  }
  return null;
};

/**
 * Localhost utility to boost BIG Scores & pillar breakdowns for target SMEs
 * (defaults to ivory -> 88% and yale -> 91%).
 *
 * Works in two sanctioned modes depending on deployed Firestore security rules:
 *  1. Admin session with write access (e.g. *@bigmarketplace.co.za or deployed admin() rule):
 *     updates both ivory and yale in one run.
 *  2. Logged-in SME owner session (ivory or yale):
 *     updates that signed-in SME's own bigEvaluations/{uid} and universalProfiles/{uid}.
 */
export async function boostCohortBigScores(customTargets = null) {
  const isLocal =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  const activeDb = isLocal ? defaultDb : databaseService.getFirestore();
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Not signed in. Please sign in first.");
  }

  const targetsMap = customTargets || DEFAULT_TARGETS;
  const nowIso = new Date().toISOString();

  // Map of smeId -> { smeId, targetKey, displayName, appIds: Set<string> }
  const matchedSmes = new Map();

  const registerMatch = (smeId, targetKey, displayName, appId = null) => {
    if (!smeId || !targetKey) return;
    const existing = matchedSmes.get(smeId) || {
      smeId,
      targetKey,
      displayName: displayName || targetKey,
      appIds: new Set(),
    };
    if (displayName && (!existing.displayName || existing.displayName === existing.targetKey)) {
      existing.displayName = displayName;
    }
    if (appId) existing.appIds.add(appId);
    matchedSmes.set(smeId, existing);
  };

  // 1. Scan universalProfiles (readable by any signed-in user)
  const profilesSnap = await getDocs(collection(activeDb, "universalProfiles"));
  const profileById = new Map();
  profilesSnap.docs.forEach((docSnap) => {
    const data = docSnap.data() || {};
    profileById.set(docSnap.id, data);
    const entity = data.entityOverview || {};
    const candidates = [
      entity.tradingName,
      entity.registeredName,
      data.companyName,
      data.smeName,
      data.username,
    ];
    const targetKey = matchTargetKey(candidates, targetsMap);
    if (targetKey) {
      const displayName =
        entity.tradingName ||
        entity.registeredName ||
        data.companyName ||
        data.smeName ||
        targetKey;
      registerMatch(docSnap.id, targetKey, displayName);
    }
  });

  // 2. Best-effort scan of investorApplications (wrapped so non-admin sessions don't fail here)
  try {
    const appsSnap = await getDocs(collection(activeDb, "investorApplications"));
    appsSnap.docs.forEach((appSnap) => {
      const data = appSnap.data() || {};
      const sid = data.smeId || data.userId;
      const linkedProfile =
        (data.smeId && profileById.get(data.smeId)) ||
        (data.userId && profileById.get(data.userId)) ||
        {};
      const entity = linkedProfile.entityOverview || {};
      const candidates = [
        entity.tradingName,
        entity.registeredName,
        data.companyName,
        data.smeName,
      ];
      const targetKey = matchTargetKey(candidates, targetsMap);
      if (targetKey && sid) {
        const displayName =
          entity.tradingName ||
          entity.registeredName ||
          data.companyName ||
          data.smeName ||
          targetKey;
        registerMatch(sid, targetKey, displayName, appSnap.id);
        if (data.userId && data.userId !== sid && profileById.has(data.userId)) {
          registerMatch(data.userId, targetKey, displayName, appSnap.id);
        }
      }
    });
  } catch {
    // Expected when signed in as an SME owner or when deployed rules restrict full collection listing
  }

  if (matchedSmes.size === 0) {
    return {
      updated: [],
      message: `No SME profiles matched: ${Object.keys(targetsMap).join(", ")}`,
    };
  }

  // If the signed-in user IS one of the matched SMEs, prioritize only their own uid
  const entriesToProcess = matchedSmes.has(currentUser.uid)
    ? [matchedSmes.get(currentUser.uid)]
    : Array.from(matchedSmes.values());

  const updated = [];
  const failures = [];

  for (const entry of entriesToProcess) {
    const target = targetsMap[entry.targetKey];
    if (!target) continue;

    try {
      const evalRef = doc(activeDb, "bigEvaluations", entry.smeId);
      let scoreHistory = [];
      try {
        const existingEval = await getDoc(evalRef);
        if (existingEval.exists()) {
          scoreHistory = Array.isArray(existingEval.data()?.scoreHistory)
            ? [...existingEval.data().scoreHistory]
            : [];
        }
      } catch {
        scoreHistory = [];
      }

      scoreHistory.push({ score: target.bigScore, timestamp: nowIso });
      if (scoreHistory.length > 5) {
        scoreHistory = scoreHistory.slice(-5);
      }

      await setDoc(
        evalRef,
        {
          userId: entry.smeId,
          smeId: entry.smeId,
          smeName: entry.displayName,
          scores: {
            bigScore: target.bigScore,
            compliance: target.compliance,
            legitimacy: target.legitimacy,
            fundability: target.fundability,
            leadership: target.leadership,
            governanceLeadership: target.leadership,
            operational: target.operational,
            pis: target.operational,
            lastUpdated: nowIso,
          },
          totalScore: target.bigScore,
          bigScore: target.bigScore,
          complianceScore: target.compliance,
          legitimacyScore: target.legitimacy,
          fundabilityScore: target.fundability,
          leadershipScore: target.leadership,
          governanceScore: target.leadership,
          operationalScore: target.operational,
          publicInterestScore: target.operational,
          scoreHistory,
          updatedAt: nowIso,
        },
        { merge: true }
      );

      try {
        const profileRef = doc(activeDb, "universalProfiles", entry.smeId);
        await updateDoc(profileRef, {
          bigScore: target.bigScore,
          compliance: target.compliance,
          complianceScore: target.compliance,
          legitimacy: target.legitimacy,
          legitimacyScore: target.legitimacy,
          fundability: target.fundability,
          fundabilityScore: target.fundability,
          leadership: target.leadership,
          leadershipScore: target.leadership,
          governanceScore: target.leadership,
          operationalScore: target.operational,
          pis: target.operational,
          bigScoreUpdatedAt: nowIso,
        });
      } catch (profileErr) {
        console.warn(
          `[boostCohortBigScores] bigEvaluations updated for ${entry.displayName}, universalProfiles update skipped:`,
          profileErr?.message
        );
      }

      for (const appId of entry.appIds) {
        try {
          await updateDoc(doc(activeDb, "investorApplications", appId), {
            bigScore: target.bigScore,
          });
        } catch {
          // Non-fatal
        }
      }

      updated.push({
        smeId: entry.smeId,
        smeName: entry.displayName,
        bigScore: target.bigScore,
      });
    } catch (err) {
      failures.push({
        smeId: entry.smeId,
        smeName: entry.displayName,
        email: profileById.get(entry.smeId)?.contactDetails?.email || profileById.get(entry.smeId)?.email || "",
        error: err?.message || String(err),
      });
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem("investorCohorts_cache");
    } catch {
      // Ignore
    }
  }

  if (updated.length === 0 && failures.length > 0) {
    const matchedSummary = failures
      .map((f) => `${f.smeName} (docId: ${f.smeId}${f.email ? `, email: ${f.email}` : ""})`)
      .join("; ");
    throw new Error(
      `Firestore denied write for signed-in user (${currentUser.email}). ` +
        `The live tuts-7ea8c rules only allow writes from a *@bigmarketplace.co.za Admin email OR each SME's own login. ` +
        `Matched profiles: ${matchedSummary}`
    );
  }

  return {
    updated,
    failures,
    message:
      `Boosted ${updated.length} profile(s): ${updated
        .map((u) => `${u.smeName} -> ${u.bigScore}%`)
        .join(", ")}` +
      (failures.length > 0
        ? ` (Skipped ${failures.length}: ${failures.map((f) => f.smeName).join(", ")})`
        : ""),
  };
}

if (
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
) {
  window.boostCohortBigScores = boostCohortBigScores;
}

export default boostCohortBigScores;
