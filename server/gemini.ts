import { GoogleGenAI, Type } from '@google/genai';
import type {
  CvAnalysisResult,
  InterviewPrepResult,
  Job,
  JobMatchResult,
  RefugeeProfile,
} from '../src/types.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to use AI features.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function analyzeCvWithGemini(input: {
  cvText?: string;
  pdfBase64?: string;
  mimeType?: string;
}): Promise<CvAnalysisResult> {
  const ai = getAiClient();

  const instruction = `You are a careful, ethical career analyst for Refugee Talent Connect.
Extract ONLY facts explicitly stated in the provided CV/resume.
CRITICAL RULES:
- NEVER fabricate, invent, or embellish qualifications, degrees, job titles, employers, dates, or certifications.
- If dates or fields are missing, use an empty string "" or "Not specified".
- Keep improvement suggestions, career recommendations, skill gaps, and interview preparation practical, respectful, and constructive.
- Return valid JSON matching the exact schema.`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (input.pdfBase64 && input.mimeType === 'application/pdf') {
    parts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: input.pdfBase64,
      },
    });
  }
  parts.push({
    text: input.cvText?.trim()
      ? `Analyze this CV content:\n\n${input.cvText.slice(0, 28000)}`
      : 'Analyze the attached PDF resume and extract the factual profile data.',
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction: instruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          professionalSummary: { type: Type.STRING },
          skills: { type: Type.ARRAY, items: { type: Type.STRING } },
          languages: { type: Type.ARRAY, items: { type: Type.STRING } },
          experience: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                company: { type: Type.STRING },
                location: { type: Type.STRING },
                startDate: { type: Type.STRING },
                endDate: { type: Type.STRING },
                current: { type: Type.BOOLEAN },
                description: { type: Type.STRING },
              },
            },
          },
          education: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                institution: { type: Type.STRING },
                degree: { type: Type.STRING },
                fieldOfStudy: { type: Type.STRING },
                startYear: { type: Type.STRING },
                endYear: { type: Type.STRING },
              },
            },
          },
          improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          careerRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          skillGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
          interviewPreparation: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
  });

  const raw = (response.text ?? '').trim();
  if (!raw) {
    throw new Error('AI CV Analyzer returned an empty response. Please try again.');
  }
  return JSON.parse(raw) as CvAnalysisResult;
}

export async function matchJobsWithGemini(
  profile: RefugeeProfile,
  jobs: Job[]
): Promise<JobMatchResult[]> {
  if (!jobs.length) return [];
  const ai = getAiClient();

  const candidateSnapshot = {
    headline: profile.headline,
    summary: profile.summary,
    location: profile.location,
    remotePreference: profile.remotePreference,
    employmentPreference: profile.employmentPreference,
    industry: profile.industry,
    skills: profile.skills,
    languages: profile.languages,
    qualifications: profile.qualifications,
    experience: profile.experience.map((e) => ({
      title: e.title,
      description: e.description,
    })),
  };

  const jobSnapshots = jobs.slice(0, 20).map((j) => ({
    jobId: j.id,
    title: j.title,
    industry: j.industry,
    location: j.location,
    remoteType: j.remoteType,
    employmentType: j.employmentType,
    requiredSkills: j.requiredSkills,
    languages: j.languages,
    requirements: j.requirements,
  }));

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Evaluate candidate compatibility with each job.
Candidate profile: ${JSON.stringify(candidateSnapshot)}
Jobs: ${JSON.stringify(jobSnapshots)}`,
    config: {
      systemInstruction: `You are an ethical, unbiased talent matching engine for Refugee Talent Connect.
Match solely on skills, qualifications, experience, industry alignment, languages, location preference, employment preference, and remote work preference.
STRICT NON-DISCRIMINATION RULE: Never discriminate or penalize based on refugee status, displacement history, ethnicity, religion, gender, or nationality.
Give realistic integer matchPercentage (0 to 100) and clear concise explanations.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            jobId: { type: Type.STRING },
            matchPercentage: { type: Type.INTEGER },
            explanation: { type: Type.STRING },
            matchingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedFocus: { type: Type.STRING },
          },
        },
      },
    },
  });

  const raw = (response.text ?? '[]').trim();
  return JSON.parse(raw) as JobMatchResult[];
}

export async function getCredentialGuidanceWithGemini(input: {
  title: string;
  issuingInstitution: string;
  country: string;
  fieldOfStudy: string;
  hasOriginalDocument: boolean;
  notes: string;
}): Promise<string> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Provide practical, step-by-step credential recognition guidance for this qualification:
Title: ${input.title}
Issuing Institution: ${input.issuingInstitution}
Country of Origin: ${input.country}
Field of Study: ${input.fieldOfStudy}
Original Documents Available: ${input.hasOriginalDocument ? 'Yes' : 'Incomplete / Unavailable due to displacement'}
Candidate Notes: ${input.notes || 'None'}`,
    config: {
      systemInstruction: `You are a credential recognition advisor. Provide clear informational guidance covering:
1. Relevant recognition frameworks (e.g., UNESCO Qualifications Passport, ENIC-NARIC, WES, or local licensing boards depending on field).
2. Alternative skills assessment or bridging pathways when original documents are unavailable.
3. Next practical steps the candidate can take.
Keep the response concise (under 220 words) and explicitly state at the top: "Informational AI Guidance (Not an official credential verification decision)."`,
    },
  });

  return (response.text ?? '').trim();
}

export async function getInterviewPrepWithGemini(
  profile: RefugeeProfile,
  job: Job
): Promise<InterviewPrepResult> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Generate tailored interview preparation for:
Job: ${job.title} at ${job.companyName} (${job.industry}, ${job.remoteType})
Requirements: ${job.requirements.join('; ')}
Required skills: ${job.requiredSkills.join(', ')}
Candidate skills: ${profile.skills.join(', ')}
Candidate headline: ${profile.headline}`,
    config: {
      systemInstruction:
        'Provide 4 realistic, respectful interview questions tailored to the role and candidate background, plus a concise 4-point preparation checklist.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          roleFocus: { type: Type.STRING },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                whatInterviewersLookFor: { type: Type.STRING },
                suggestedStructure: { type: Type.STRING },
              },
            },
          },
          preparationChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
  });

  const raw = (response.text ?? '').trim();
  if (!raw) {
    throw new Error('Could not generate interview preparation right now.');
  }
  return JSON.parse(raw) as InterviewPrepResult;
}
