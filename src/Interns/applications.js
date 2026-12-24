/**
 * Applying for an internship, and a host moving an application along (simulator, 24 Dec 2026).
 * The intern's page, the host's page and the simulator all use these, so a simulated application is a real one.
 */
import { doc, serverTimestamp, setDoc } from "firebase/firestore"
import { db } from "../firebaseConfig"
import { matchForIntern } from "./internMatch"
import { buildShared } from "./sharing/sharing"

export const APPLICATIONS = "internshipApplications"
/** One application per intern and host. The security rule checks this id. */
export const applicationIdOf = (sponsorId, internId) => `${sponsorId}_${internId}`

/** The record a host receives. `job` is the row the intern applied from; `request` is the host's own internship record. */
export function buildApplication({ internId, sponsorId, profile, choices, accountEmail, job, request, scores }) {
  // Get user details
  const userFormData = profile.formData || {}
  const userProfile = profile.entityOverview || {}

  // Calculate match score
  const match = matchForIntern(profile, request)

  // Build application data
  const application = {
    applicantId: internId,
    // Only what the intern chose to share with this company.
    shared: buildShared(profile, choices, accountEmail),
    applicantName: buildShared(profile, choices, accountEmail).fullName || "Intern",
    applicantEmail: buildShared(profile, choices, accountEmail).email || "Not shared",
    institution: userFormData.academicOverview?.institution || userProfile.organizationName || "Not Provided",
    degree: userFormData.academicOverview?.degree || userFormData.studyLevel || "Not Provided",
    field: userFormData.academicOverview?.fieldOfStudy || userFormData.sector || "Not Provided",
    locationFlexibility:
      userFormData.academicOverview?.locationFlexibility || userFormData.locationFlexibility || "Not Provided",
    technicalSkills: userFormData.skillsInterests?.technicalSkills || [],
    availabilityStart: userFormData.skillsInterests?.availabilityStart || "Not specified",
    provinces: userFormData.personalOverview?.provinces || [],
    cities: userFormData.personalOverview?.cities || [],
    sponsorId: sponsorId,
    smeApplicationId: job.applicationId || job.id || null,
    sponsorName: job.smseName,
    location: job.location || "N/A",
    type: "Internship",
    role: job.internshipRole || "N/A",
    sector: job.sector || "N/A",
    funding: job.stipend === "Pro-Bono" || job.stipend === "not specified" ? "No" : "Yes",
    fundType: job.stipend || "not specified",
    startDate: job.startDate || "TBD",
    appliedDate: new Date().toISOString(),
    aiAcademicScore: scores.academic,
    aiProfessionalSkillsScore: scores.professionalSkills,
    aiWorkExperienceScore: scores.workExperience,
    aiPresentationScore: scores.professionalPresentation,
    bigInternScore: scores.bigInternScore,
    evaluationLastUpdated: scores.lastUpdated,
    evaluationUpdatedAt: scores.updatedAt,
    matchAnalysis: {
      overallScore: match.score,
      calculatedAt: new Date().toISOString(),
      breakdown: {
        skillsMatch: {
          score: match.breakdown.skillsMatch.score,
          maxScore: match.breakdown.skillsMatch.maxScore,
          matched: match.breakdown.skillsMatch.matched,
          description: match.breakdown.skillsMatch.description,
          applicantSkills: match.breakdown.skillsMatch.details.internSkills,
          requiredRole: match.breakdown.skillsMatch.details.sponsorRole,
          preferredSkills: match.breakdown.skillsMatch.details.sponsorSkills,
        },
        workModeCompatibility: {
          score: match.breakdown.workModeMatch.score,
          maxScore: match.breakdown.workModeMatch.maxScore,
          matched: match.breakdown.workModeMatch.matched,
          description: match.breakdown.workModeMatch.description,
          applicantFlexibility: match.breakdown.workModeMatch.details.internFlexibility,
          requiredType: match.breakdown.workModeMatch.details.sponsorType,
        },
        locationCompatibility: {
          score: match.breakdown.locationMatch.score,
          maxScore: match.breakdown.locationMatch.maxScore,
          description: match.breakdown.locationMatch.description,
          applicantProvinces: match.breakdown.locationMatch.details.internProvinces,
          applicantCities: match.breakdown.locationMatch.details.internCities,
          requiredProvince: match.breakdown.locationMatch.details.sponsorProvince,
          requiredCities: match.breakdown.locationMatch.details.sponsorCities,
          isLocationRelevant: match.breakdown.locationMatch.details.isLocationRelevant,
        },
        availabilityAlignment: {
          score: match.breakdown.availabilityMatch.score,
          maxScore: match.breakdown.availabilityMatch.maxScore,
          matched: match.breakdown.availabilityMatch.matched,
          description: match.breakdown.availabilityMatch.description,
          applicantStartDate: match.breakdown.availabilityMatch.details.internStartDate,
          requiredStartDate: match.breakdown.availabilityMatch.details.sponsorStartDate,
        },
        profileCompleteness: {
          score: match.breakdown.additionalFactors.score,
          maxScore: match.breakdown.additionalFactors.maxScore,
          matched: match.breakdown.additionalFactors.matched,
          description: match.breakdown.additionalFactors.description,
          hasGraduationYear: match.breakdown.additionalFactors.details.hasGradYear,
          hasInternshipType: match.breakdown.additionalFactors.details.hasInternType,
        },
      },
      matchSummary: {
        strongPoints: [],
        weakPoints: [],
        recommendations: [],
        overallAssessment:
          match.score >= 80
            ? "Excellent Match"
            : match.score >= 60
              ? "Good Match"
              : match.score >= 40
                ? "Fair Match"
                : "Poor Match",
      },
    },
    status: "Applied",
    action: job.action || "Send Application",
    rating: job.ratingRecommendation || "Pending",
    submittedAt: new Date().toISOString(),
    lastUpdated: new Date().toISOString(),
    applicationVersion: "2.1",
  }

  // Build match summary
  const breakdown = match.breakdown
  const strongPoints = []
  const weakPoints = []
  const recommendations = []

  if (breakdown.skillsMatch.matched) {
    strongPoints.push("Skills align well with role requirements")
  } else {
    weakPoints.push("Skills don't match role requirements")
    recommendations.push("Consider highlighting transferable skills or willingness to learn")
  }

  if (breakdown.workModeMatch.matched) {
    strongPoints.push("Work mode preferences are compatible")
  } else {
    weakPoints.push("Work mode preferences don't align")
    recommendations.push("Consider discussing flexibility in work arrangements")
  }

  if (breakdown.locationMatch.score >= 15) {
    strongPoints.push("Good location compatibility")
  } else if (breakdown.locationMatch.score > 0) {
    strongPoints.push("Some location flexibility")
  } else {
    weakPoints.push("Location requirements not met")
    recommendations.push("Discuss remote work possibilities or relocation")
  }

  if (breakdown.availabilityMatch.matched) {
    strongPoints.push("Availability aligns with timeline")
  } else {
    weakPoints.push("Availability doesn't match preferred timeline")
    recommendations.push("Discuss flexible start dates")
  }

  if (scores.bigInternScore >= 70) {
    strongPoints.push("High overall evaluation score")
  } else if (scores.bigInternScore >= 50) {
    strongPoints.push("Good evaluation score")
  } else if (scores.bigInternScore > 0) {
    weakPoints.push("Lower evaluation score")
    recommendations.push("Consider highlighting achievements and growth potential")
  }

  application.matchAnalysis.matchSummary.strongPoints = strongPoints
  application.matchAnalysis.matchSummary.weakPoints = weakPoints
  application.matchAnalysis.matchSummary.recommendations = recommendations

  return { application, match }
}

export const saveApplication = (application, database = db) =>
  setDoc(doc(database, APPLICATIONS, applicationIdOf(application.sponsorId, application.applicantId)), application, { merge: true })

/** What changes on the application when the host moves it to a new stage. */
export function stageUpdate({ stage, userId, userRole, note, interview, availabilities = [] }) {
  return {
    status: stage,
    pipelineStage: stage,
    updatedAt: serverTimestamp(),
    lastUpdatedBy: userId,
    lastUpdatedByRole: userRole,
    ...(note && { lastMessage: note }),
    ...(interview && { interviewDetails: interview }),
    ...(availabilities.length > 0 && {
      availableDates: availabilities.map((a) => ({ date: a.date.toISOString(), timeSlots: a.timeSlots, timeZone: a.timeZone, status: a.status })),
    }),
  }
}
