export interface User {
  id: string;
  email: string;
  name: string;
  onboardingCompleted: boolean;
  onboardingStep: number; // 0: welcome, 1: upload, 2: ats_explanation, 3: jd_upload, 4: search, 5: complete
}

export interface ATSAnalysis {
  score: number;
  keywordScore: number;
  readabilityScore: number;
  formattingScore: number;
  formattingIssues: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  aiRecommendations: string;
}

export interface ResumeVersion {
  id: string;
  version: string;
  label: string;
  filename: string;
  content: string; // Plaintext representation of the parsed resume
  uploadedAt: string;
  analysis: ATSAnalysis;
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  experienceLevel: 'Entry' | 'Mid' | 'Senior' | 'Lead' | 'Principal';
  salaryRange: string;
  skills: string[];
  remoteType: 'Remote' | 'Hybrid' | 'On-site';
  industry: string;
  employmentType: 'Full-time' | 'Part-time' | 'Contract' | 'Internship';
  description: string;
  postedDate: string;
  cultureAttributes?: string[];
  matchScore?: number;
  matchExplanation?: string;
}

export interface JobDescriptionComparison {
  matchScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  improvementSuggestions: string[];
  certificationSuggestions: string[];
  projectSuggestions: string[];
  resumeOptimizationTips: string;
}

export interface Application {
  id: string;
  jobId: string;
  resumeVersionId: string;
  status: 'Saved' | 'Applied' | 'Interviewing' | 'Offered' | 'Rejected';
  appliedDate?: string;
  notes?: string;
}

export interface SavedSearch {
  id: string;
  name: string;
  filters: {
    keyword: string;
    location: string;
    remote: string;
    experience: string;
    mandatorySkills: string;
    cultureAttributes: string;
  };
  createdAt: string;
  emailAlerts?: boolean;
  inAppAlerts?: boolean;
}
