import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Initialize Gemini SDK with User-Agent telemetry
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    console.log("Gemini API client initialized successfully.");
  } catch (error) {
    console.error("Failed to initialize Gemini API client:", error);
  }
} else {
  console.log("No GEMINI_API_KEY found or default key used. Server will run in robust simulator mode.");
}

app.use(express.json({ limit: "10mb" }));

// Simple IP-based in-memory rate limiter for GenAI endpoints to mitigate API abuse and Dos attacks
const rateLimitWindowMs = 60 * 1000; // 1 minute
const maxRequestsPerWindow = 15; // Max 15 requests per minute
const rateLimits: { [ip: string]: { count: number; windowStart: number } } = {};

function aiRateLimiter(req: any, res: any, next: any) {
  const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "anonymous";
  const now = Date.now();
  
  if (!rateLimits[ip]) {
    rateLimits[ip] = { count: 1, windowStart: now };
    return next();
  }
  
  const limit = rateLimits[ip];
  if (now - limit.windowStart > rateLimitWindowMs) {
    limit.count = 1;
    limit.windowStart = now;
    return next();
  }
  
  limit.count++;
  if (limit.count > maxRequestsPerWindow) {
    return res.status(429).json({
      error: "Too many requests to AI services. Please wait a minute before trying again."
    });
  }
  
  next();
}

// In-Memory Database States for the full-stack container
let users: any[] = [
  {
    id: "user-1",
    email: "siddheshpatne6@gmail.com",
    name: "Siddhesh Patne",
    onboardingCompleted: false,
    onboardingStep: 0,
    activeResumeId: "v-3",
  }
];

let activeUser = users[0];

// Multi-tenant saved jobs dictionary
let savedJobIdsByUser: { [userId: string]: string[] } = {
  "user-1": ["job-1", "job-3"]
};

// Base mock jobs database
const jobListings = [
  {
    id: "job-1",
    title: "Principal Architect",
    company: "Netflix",
    location: "Los Gatos",
    experienceLevel: "Principal",
    salaryRange: "$220,000 - $310,000",
    skills: ["React", "Node.js", "Kubernetes", "gRPC", "Distributed Systems", "AWS", "Terraform"],
    remoteType: "Remote",
    industry: "Entertainment",
    employmentType: "Full-time",
    description: "Responsible for designing core microservices architecture, scaling high-throughput streaming protocols, and leading foundational platform engineering teams.",
    postedDate: "2026-06-29",
    cultureAttributes: ["High Autonomy", "Freedom & Responsibility", "Innovation-focused"],
  },
  {
    id: "job-2",
    title: "Lead AI Engineer",
    company: "Stripe",
    location: "San Francisco",
    experienceLevel: "Lead",
    salaryRange: "$180,000 - $250,000",
    skills: ["Python", "PyTorch", "LLMs", "Node.js", "Vector Databases", "Prompt Engineering", "TypeScript"],
    remoteType: "Hybrid",
    industry: "Fintech",
    employmentType: "Full-time",
    description: "Building the future of global payment processing with advanced LLM-powered fraud detection systems, semantic search, and intelligent checkout agents.",
    postedDate: "2026-06-30",
    cultureAttributes: ["Detail-oriented", "High Quality", "Collaborative"],
  },
  {
    id: "job-3",
    title: "Senior SDE - Platform",
    company: "Airbnb",
    location: "New York",
    experienceLevel: "Senior",
    salaryRange: "$160,000 - $210,000",
    skills: ["Java", "Kubernetes", "React", "GraphQL", "Redis", "Distributed Caching"],
    remoteType: "On-site",
    industry: "Hospitality",
    employmentType: "Full-time",
    description: "Scale global developer platform infrastructure, optimize render times for core booking streams, and support millions of active listings.",
    postedDate: "2026-06-28",
    cultureAttributes: ["Belonging-led", "Design-driven", "Open source supportive"],
  },
  {
    id: "job-4",
    title: "Frontend Developer",
    company: "Vercel",
    location: "Remote",
    experienceLevel: "Mid",
    salaryRange: "$110,000 - $150,000",
    skills: ["React", "Next.js", "TypeScript", "Tailwind CSS", "Web Vitals", "State Management"],
    remoteType: "Remote",
    industry: "Software",
    employmentType: "Full-time",
    description: "Craft developer-centric user interfaces for deployment workflows, collaborate with Open Source engineering, and push edge rendering boundaries.",
    postedDate: "2026-06-30",
    cultureAttributes: ["Fast Pace", "Remote-first", "Developer Obsessed"],
  },
  {
    id: "job-5",
    title: "Security Engineer",
    company: "Cloudflare",
    location: "Austin",
    experienceLevel: "Senior",
    salaryRange: "$150,000 - $190,000",
    skills: ["Rust", "WASM", "DNS", "Network Security", "Cryptography", "Linux Systems"],
    remoteType: "On-site",
    industry: "Cybersecurity",
    employmentType: "Full-time",
    description: "Protect global internet routing layers, implement high-performance WebAssembly sandboxes at the edge, and analyze zero-day attacks.",
    postedDate: "2026-06-27",
    cultureAttributes: ["Engineering-focused", "Transparent", "Security-first"],
  },
  {
    id: "job-6",
    title: "Data Scientist",
    company: "Meta",
    location: "Seattle",
    experienceLevel: "Mid",
    salaryRange: "$130,000 - $170,000",
    skills: ["Python", "SQL", "A/B Testing", "Statistics", "Data Visualization", "Pandas"],
    remoteType: "Hybrid",
    industry: "Social Media",
    employmentType: "Full-time",
    description: "Derive key engagement metrics for recommendation algorithms, run multi-variant statistical tests, and design analytical dashboard views.",
    postedDate: "2026-06-25",
    cultureAttributes: ["Data-driven", "Impact-first", "Bold execution"],
  }
];

// In-memory resumes database (contains historical versions with userId property)
let resumeVersions: any[] = [
  {
    id: "v-1",
    userId: "user-1",
    version: "v1.0",
    label: "Initial Draft",
    filename: "Siddhesh_Resume_v1.pdf",
    content: "Siddhesh Patne\nEmail: siddheshpatne6@gmail.com\nExperience: Software Developer for 2 years. Built web apps using React, HTML, and basic JavaScript. Worked with CSS and Postgres. Interested in senior software roles or platform architect jobs.",
    uploadedAt: "2026-06-28T10:15:00.000Z",
    analysis: {
      score: 45,
      keywordScore: 35,
      readabilityScore: 60,
      formattingScore: 40,
      formattingIssues: ["Missing standard summary block", "Contact information in header footer overlap", "Skills listed without categories"],
      matchedKeywords: ["React", "Postgres", "JavaScript"],
      missingKeywords: ["Kubernetes", "gRPC", "Distributed Systems", "Next.js", "Docker", "AWS"],
      missingSkills: ["Cloud Platforms", "Microservices Design", "CI/CD Pipelines", "Containerization"],
      strengths: ["Core front-end basics", "Clear email point of contact"],
      weaknesses: ["Lacks quantifiable metrics", "Very brief professional descriptions", "No advanced cloud/containerization tags"],
      aiRecommendations: "Your draft is a good starting point. However, it lacks deep architectural details and keywords like Kubernetes, Docker, and Microservices required for higher-tier roles."
    }
  },
  {
    id: "v-2",
    userId: "user-1",
    version: "v2.1",
    label: "General Engineering",
    filename: "Siddhesh_Resume_v2_1.pdf",
    content: "Siddhesh Patne\nEmail: siddheshpatne6@gmail.com\nSummary: Software Engineer with 3+ years experience designing robust APIs, working with React, and configuring database models. Experienced in Cloud Architecture and Node.js.\nExperience:\n- Software Engineer at TechCorp: Built REST APIs in Node.js, handled state managers, and deployed simple Docker configurations.\n- Deployed cloud services onto AWS and optimized Postgres indexes.",
    uploadedAt: "2026-06-30T14:45:00.000Z",
    analysis: {
      score: 72,
      keywordScore: 68,
      readabilityScore: 75,
      formattingScore: 80,
      formattingIssues: ["No major issues", "Summary could be more descriptive"],
      matchedKeywords: ["React", "Node.js", "Docker", "AWS", "API", "Postgres"],
      missingKeywords: ["Kubernetes", "gRPC", "Distributed Systems", "Terraform"],
      missingSkills: ["Infrastructure as Code", "Container Orchestration", "Service Mesh Architecture"],
      strengths: ["Demonstrated API building", "Quantified AWS optimizations", "Strong clean sections"],
      weaknesses: ["Does not detail high-throughput architectural trade-offs", "No testing frameworks mentioned"],
      aiRecommendations: "Great improvement in layout and action words. To push beyond 80+, detail your containerization strategies and emphasize Infrastructure-as-Code tools."
    }
  },
  {
    id: "v-3",
    userId: "user-1",
    version: "v3.0",
    label: "Optimized for Google/Netflix",
    filename: "Siddhesh_Resume_v3_Final.pdf",
    content: "Siddhesh Patne\nEmail: siddheshpatne6@gmail.com\nSummary: Advanced Software Architect with 5 years experience scaling distributed platform architectures. Proficient with React, Node.js, Kubernetes, gRPC, and Docker.\nExperience:\n- Lead Architect at FastScale: Designed enterprise microservices architecture with Kubernetes and AWS Lambda, increasing throughput by 40%.\n- Implemented Infrastructure as Code using Terraform, speeding deployments.",
    uploadedAt: "2026-07-01T02:30:00.000Z",
    analysis: {
      score: 85,
      keywordScore: 92,
      readabilityScore: 68,
      formattingScore: 100,
      formattingIssues: [],
      matchedKeywords: ["React", "Node.js", "Kubernetes", "Docker", "gRPC", "AWS", "Terraform"],
      missingKeywords: ["Distributed Systems", "Redis", "Next.js"],
      missingSkills: ["Multi-region replication", "Message Brokers"],
      strengths: ["High-impact project highlights", "Strong technical keyword coverage", "Clear chronological layout"],
      weaknesses: ["Dense technical jargon reduces readability scores for basic non-tech recruiters"],
      aiRecommendations: "Highly optimized for Enterprise Architect roles. Your AWS Lambda references are strong, but adding distributed caching could push this to 95%."
    }
  }
];

// Tracking applications tagged with userId
let applications: any[] = [
  {
    id: "app-1",
    userId: "user-1",
    jobId: "job-1",
    resumeVersionId: "v-3",
    status: "Applied",
    appliedDate: "2026-07-01",
    notes: "Followed up with hiring manager over platform dashboard.",
  }
];

// In-memory Saved Searches database tagged with userId
let savedSearches: any[] = [
  {
    id: "search-1",
    userId: "user-1",
    name: "Remote React Roles",
    filters: {
      keyword: "React",
      location: "Remote",
      remote: "Remote",
      experience: "Senior",
      mandatorySkills: "React, Node.js",
      cultureAttributes: "High Autonomy"
    },
    createdAt: "2026-06-30T12:00:00.000Z",
    emailAlerts: true,
    inAppAlerts: true
  }
];

// Helper to simulate analysis with AI fallback
async function runATSAnalysis(resumeText: string): Promise<any> {
  if (ai) {
    try {
      const prompt = `Analyze this resume content for ATS (Applicant Tracking System) compatibility. Provide output in JSON format matching this exact TypeScript structure:
{
  "score": number (0-100),
  "keywordScore": number (0-100),
  "readabilityScore": number (0-100),
  "formattingScore": number (0-100),
  "formattingIssues": string[],
  "matchedKeywords": string[],
  "missingKeywords": string[],
  "missingSkills": string[],
  "strengths": string[],
  "weaknesses": string[],
  "aiRecommendations": string
}

Resume content to analyze:
"${resumeText}"`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              keywordScore: { type: Type.INTEGER },
              readabilityScore: { type: Type.INTEGER },
              formattingScore: { type: Type.INTEGER },
              formattingIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
              matchedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
              aiRecommendations: { type: Type.STRING },
            },
            required: ["score", "keywordScore", "readabilityScore", "formattingScore", "formattingIssues", "matchedKeywords", "missingKeywords", "missingSkills", "strengths", "weaknesses", "aiRecommendations"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return parsed;
    } catch (err) {
      console.error("Gemini ATS analysis error, running fallback:", err);
    }
  }

  // Fallback Simulator Engine (Robust logic detecting words)
  const score = Math.min(100, Math.max(30, 40 + (resumeText.match(/(react|node|kubernetes|docker|aws|cloud)/gi) || []).length * 10));
  const hasFormatting = resumeText.includes("Summary:") || resumeText.includes("Experience:");
  
  return {
    score: score,
    keywordScore: Math.min(100, score + 5),
    readabilityScore: Math.max(50, 95 - (resumeText.length / 100)),
    formattingScore: hasFormatting ? 90 : 40,
    formattingIssues: hasFormatting ? [] : ["Missing clear section headings (Summary, Experience)"],
    matchedKeywords: Array.from(new Set(resumeText.match(/(react|node|javascript|css|aws|docker|kubernetes|typescript|postgres)/gi) || [])).map(s => s.charAt(0).toUpperCase() + s.slice(1)),
    missingKeywords: ["gRPC", "Distributed Systems", "Terraform", "Next.js"],
    missingSkills: ["Infrastructure as Code", "Container Orchestration", "API Optimization"],
    strengths: ["Clear primary skill set", "Simple presentation format"],
    weaknesses: ["Limited action verbs and project scopes", "Formatting does not optimize spacing"],
    aiRecommendations: "Your resume represents basic engineering competencies correctly. Focus on highlighting major enterprise metrics and cloud platforms to trigger modern ATS algorithms."
  };
}

// REST API Endpoints

// Authentication API
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email);
  if (user) {
    activeUser = user;
    return res.json({ token: "simulated-jwt-token", user });
  }
  // Register dynamically for ease of sandbox interaction
  const newUser = {
    id: `user-${Date.now()}`,
    email: email || "user@example.com",
    name: email ? email.split("@")[0] : "New User",
    onboardingCompleted: false,
    onboardingStep: 1,
  };
  users.push(newUser);
  activeUser = newUser;
  res.json({ token: "simulated-jwt-token", user: newUser });
});

app.post("/api/auth/register", (req, res) => {
  const { name, email } = req.body;
  const newUser = {
    id: `user-${Date.now()}`,
    email: email || "user@example.com",
    name: name || "New User",
    onboardingCompleted: false,
    onboardingStep: 1,
  };
  users.push(newUser);
  activeUser = newUser;
  res.json({ token: "simulated-jwt-token", user: newUser });
});

app.get("/api/auth/me", (req, res) => {
  res.json({ user: activeUser });
});

app.post("/api/auth/reset-password", (req, res) => {
  res.json({ message: "Password reset link sent to your registered email address" });
});

// Profile / Onboarding State API
app.post("/api/profile/onboarding", (req, res) => {
  const { onboardingCompleted, onboardingStep } = req.body;
  if (activeUser) {
    if (onboardingCompleted !== undefined) activeUser.onboardingCompleted = onboardingCompleted;
    if (onboardingStep !== undefined) activeUser.onboardingStep = onboardingStep;
  }
  res.json({ user: activeUser });
});

// Resumes & Versioning API
app.get("/api/resumes", (req, res) => {
  const userId = activeUser ? activeUser.id : "user-1";
  const userVersions = resumeVersions.filter(v => v.userId === userId);
  const activeResumeId = activeUser ? activeUser.activeResumeId : "v-3";
  res.json({ versions: userVersions, activeResumeId });
});

app.post("/api/resumes/upload", aiRateLimiter, async (req, res) => {
  const { filename, content, label } = req.body;
  if (!content) {
    return res.status(400).json({ error: "Content is required to upload a resume version" });
  }

  const userId = activeUser ? activeUser.id : "user-1";

  // Safe content length validation
  if (content.length > 100000) {
    return res.status(400).json({ error: "Resume content exceeds maximum safe size limit of 100KB" });
  }

  const analysis = await runATSAnalysis(content);
  const userVersions = resumeVersions.filter(v => v.userId === userId);
  const nextVerNum = (userVersions.length + 1).toFixed(1);
  const newVer = {
    id: `v-${Date.now()}`,
    userId,
    version: `v${nextVerNum}`,
    label: label || `Upload v${nextVerNum}`,
    filename: filename || `Resume_${nextVerNum}.pdf`,
    content,
    uploadedAt: new Date().toISOString(),
    analysis
  };

  resumeVersions.push(newVer);
  if (activeUser) {
    activeUser.activeResumeId = newVer.id;
  }

  // Progress onboarding if at upload step
  if (activeUser && activeUser.onboardingStep === 1) {
    activeUser.onboardingStep = 2; // move to ATS analysis step
  }

  const updatedVersions = resumeVersions.filter(v => v.userId === userId);
  res.status(201).json({ activeResumeId: newVer.id, version: newVer, versions: updatedVersions });
});

app.post("/api/resumes/restore/:id", (req, res) => {
  const { id } = req.params;
  const userId = activeUser ? activeUser.id : "user-1";
  const match = resumeVersions.find(v => v.id === id && v.userId === userId);
  if (!match) {
    return res.status(404).json({ error: "Resume version not found" });
  }
  if (activeUser) {
    activeUser.activeResumeId = id;
  }
  res.json({ activeResumeId: id, activeVersion: match });
});

app.delete("/api/resumes/:id", (req, res) => {
  const { id } = req.params;
  const userId = activeUser ? activeUser.id : "user-1";
  const match = resumeVersions.find(v => v.id === id && v.userId === userId);
  if (!match) {
    return res.status(404).json({ error: "Resume version not found or unauthorized" });
  }
  resumeVersions = resumeVersions.filter(v => !(v.id === id && v.userId === userId));
  const userVersions = resumeVersions.filter(v => v.userId === userId);
  let activeResumeId = activeUser ? activeUser.activeResumeId : null;
  if (activeResumeId === id) {
    activeResumeId = userVersions.length > 0 ? userVersions[userVersions.length - 1].id : null;
    if (activeUser) {
      activeUser.activeResumeId = activeResumeId;
    }
  }
  res.json({ message: "Resume version deleted", versions: userVersions, activeResumeId });
});

// Compare Resume with custom JD with multi-tenant scoping and AI rate-limiting
app.post("/api/analyze/compare", aiRateLimiter, async (req, res) => {
  const { jdText, resumeId } = req.body;
  
  const userId = activeUser ? activeUser.id : "user-1";
  const activeResumeId = activeUser ? activeUser.activeResumeId : null;
  const targetId = resumeId || activeResumeId;
  const selectedVer = resumeVersions.find(v => v.id === targetId && v.userId === userId);

  if (!selectedVer) {
    return res.status(400).json({ error: "No active resume to compare" });
  }

  // Safe input length check to prevent massive input exploitation
  if (jdText && jdText.length > 100000) {
    return res.status(400).json({ error: "Job Description exceeds maximum safe size of 100KB" });
  }

  if (ai) {
    try {
      const prompt = `Compare this resume against the following Job Description (JD). Provide your evaluation output strictly in JSON format matching this structure:
{
  "matchScore": number (0-100),
  "matchingSkills": string[],
  "missingSkills": string[],
  "improvementSuggestions": string[],
  "certificationSuggestions": string[],
  "projectSuggestions": string[],
  "resumeOptimizationTips": string
}

Resume Content:
"${selectedVer.content}"

Job Description:
"${jdText}"`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matchScore: { type: Type.INTEGER },
              matchingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              certificationSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              projectSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              resumeOptimizationTips: { type: Type.STRING },
            },
            required: ["matchScore", "matchingSkills", "missingSkills", "improvementSuggestions", "certificationSuggestions", "projectSuggestions", "resumeOptimizationTips"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return res.json({ comparison: parsed });
    } catch (err) {
      console.error("Gemini Compare API error, running fallback:", err);
    }
  }

  // Fallback simulator for Job Description Comparison
  const score = Math.floor(Math.random() * 20) + 70; // 70-90% match
  res.json({
    comparison: {
      matchScore: score,
      matchingSkills: ["React", "Node.js", "TypeScript"],
      missingSkills: ["gRPC", "Kubernetes", "Redis", "Distributed Systems"],
      improvementSuggestions: [
        "Detail container orchestration experience using Kubernetes clusters",
        "Add standard key-value indexing details for caching layers"
      ],
      certificationSuggestions: [
        "AWS Certified Solutions Architect",
        "Certified Kubernetes Administrator (CKA)"
      ],
      projectSuggestions: [
        "Build a scalable message broker pipeline with distributed queues",
        "Implement a Redis-backed session cacher handling high concurrency"
      ],
      resumeOptimizationTips: "Quantify your achievements under AWS Lambda & Node.js functions. Emphasize multi-region replication and serverless architectures."
    }
  });
});

// Job Listings & Recommendations with AI explanation
app.get("/api/jobs/search", async (req, res) => {
  const {
    keyword = "",
    location = "",
    experience = "",
    salary = "",
    remote = "",
    employmentType = "",
    industry = "",
    seniority = ""
  } = req.query;

  // Filter local listings
  let filtered = [...jobListings];

  if (keyword) {
    const kLower = (keyword as string).toLowerCase();
    filtered = filtered.filter(j =>
      j.title.toLowerCase().includes(kLower) ||
      j.company.toLowerCase().includes(kLower) ||
      j.skills.some(s => s.toLowerCase().includes(kLower)) ||
      j.description.toLowerCase().includes(kLower)
    );
  }

  if (location) {
    const lLower = (location as string).toLowerCase();
    filtered = filtered.filter(j => j.location.toLowerCase().includes(lLower));
  }

  if (experience) {
    filtered = filtered.filter(j => j.experienceLevel.toLowerCase() === (experience as string).toLowerCase());
  }

  if (remote) {
    filtered = filtered.filter(j => j.remoteType.toLowerCase() === (remote as string).toLowerCase());
  }

  if (employmentType) {
    filtered = filtered.filter(j => j.employmentType.toLowerCase() === (employmentType as string).toLowerCase());
  }

  if (industry) {
    filtered = filtered.filter(j => j.industry.toLowerCase() === (industry as string).toLowerCase());
  }

  // Inject dynamic AI explanation for matches if active resume is present with multi-tenant scoping
  const userId = activeUser ? activeUser.id : "user-1";
  const activeResumeId = activeUser ? activeUser.activeResumeId : null;
  const currentResume = resumeVersions.find(v => v.id === activeResumeId && v.userId === userId);
  const decorated = await Promise.all(filtered.map(async (job) => {
    let matchScore = 75;
    let explanation = `Good match based on core ${job.skills.slice(0, 3).join(", ")} skills found in your active resume.`;
    
    if (currentResume) {
      // Direct comparison count
      const matched = job.skills.filter(s =>
        currentResume.content.toLowerCase().includes(s.toLowerCase())
      );
      matchScore = Math.min(100, Math.max(30, Math.round((matched.length / job.skills.length) * 100)));
      explanation = `Matches ${matched.length} of ${job.skills.length} listed requirements. Add ${job.skills.filter(s => !matched.includes(s)).slice(0, 2).join(", ")} to increase confidence.`;
    }

    return {
      ...job,
      matchScore,
      matchExplanation: explanation,
    };
  }));

  res.json({ jobs: decorated });
});

// Recommendations API
app.get("/api/jobs/recommendations", async (req, res) => {
  const userId = activeUser ? activeUser.id : "user-1";
  const activeResumeId = activeUser ? activeUser.activeResumeId : null;
  const currentResume = resumeVersions.find(v => v.id === activeResumeId && v.userId === userId);
  
  const decorated = jobListings.map(job => {
    let matchScore = 65;
    let explanation = "Based on general background matches.";
    
    if (currentResume) {
      const matched = job.skills.filter(s =>
        currentResume.content.toLowerCase().includes(s.toLowerCase())
      );
      matchScore = Math.min(100, Math.max(45, Math.round((matched.length / job.skills.length) * 100)));
      explanation = `Excellent compatibility with ${matched.join(", ")}. We found highly relevant alignment with ${job.company}'s active needs.`;
    }

    return {
      ...job,
      matchScore,
      matchExplanation: explanation,
    };
  }).sort((a, b) => b.matchScore - a.matchScore);

  res.json({ recommendations: decorated });
});

// Save job endpoints
app.get("/api/jobs/saved", (req, res) => {
  const userId = activeUser ? activeUser.id : "user-1";
  if (!savedJobIdsByUser[userId]) {
    savedJobIdsByUser[userId] = [];
  }
  const userSavedJobIds = savedJobIdsByUser[userId];
  const savedJobs = jobListings.filter(j => userSavedJobIds.includes(j.id)).map(j => {
    const activeResumeId = activeUser ? activeUser.activeResumeId : null;
    const currentResume = resumeVersions.find(v => v.id === activeResumeId && v.userId === userId);
    let matchScore = 80;
    if (currentResume) {
      const matched = j.skills.filter(s => currentResume.content.toLowerCase().includes(s.toLowerCase()));
      matchScore = Math.min(100, Math.max(40, Math.round((matched.length / j.skills.length) * 100)));
    }
    return { ...j, matchScore };
  });
  res.json({ savedJobIds: userSavedJobIds, savedJobs });
});

app.post("/api/jobs/save", (req, res) => {
  const { jobId } = req.body;
  if (!jobId) return res.status(400).json({ error: "jobId is required" });

  const userId = activeUser ? activeUser.id : "user-1";
  if (!savedJobIdsByUser[userId]) {
    savedJobIdsByUser[userId] = [];
  }
  
  if (savedJobIdsByUser[userId].includes(jobId)) {
    savedJobIdsByUser[userId] = savedJobIdsByUser[userId].filter(id => id !== jobId);
  } else {
    savedJobIdsByUser[userId].push(jobId);
  }
  res.json({ savedJobIds: savedJobIdsByUser[userId] });
});

// Apply to Jobs API
app.get("/api/jobs/applications", (req, res) => {
  const userId = activeUser ? activeUser.id : "user-1";
  const userApps = applications.filter(appItem => appItem.userId === userId);
  const list = userApps.map(appItem => {
    const job = jobListings.find(j => j.id === appItem.jobId);
    const resumeVer = resumeVersions.find(v => v.id === appItem.resumeVersionId && v.userId === userId);
    return {
      ...appItem,
      job,
      resumeVersion: resumeVer ? { version: resumeVer.version, label: resumeVer.label } : null
    };
  });
  res.json({ applications: list });
});

app.post("/api/jobs/apply", (req, res) => {
  const { jobId, resumeVersionId, notes } = req.body;
  if (!jobId) return res.status(400).json({ error: "jobId is required to apply" });

  const userId = activeUser ? activeUser.id : "user-1";
  const activeResumeId = activeUser ? activeUser.activeResumeId : null;
  const targetVerId = resumeVersionId || activeResumeId;
  const existingIndex = applications.findIndex(appItem => appItem.jobId === jobId && appItem.userId === userId);

  const newApp = {
    id: existingIndex >= 0 ? applications[existingIndex].id : `app-${Date.now()}`,
    userId,
    jobId,
    resumeVersionId: targetVerId,
    status: "Applied",
    appliedDate: new Date().toISOString().split("T")[0],
    notes: notes || "Applied via AI Resume Optimizer Platform."
  };

  if (existingIndex >= 0) {
    applications[existingIndex] = newApp;
  } else {
    applications.push(newApp);
  }

  // Progress onboarding checklist
  if (activeUser && activeUser.onboardingStep === 4) {
    activeUser.onboardingStep = 5; // Mark onboarding complete or step 5 (Finished)
  }

  const userApps = applications.filter(appItem => appItem.userId === userId);
  res.json({ message: "Application submitted successfully", application: newApp, applications: userApps });
});

// Saved Searches API
app.get("/api/saved-searches", (req, res) => {
  const userId = activeUser ? activeUser.id : "user-1";
  const userSearches = savedSearches.filter(s => s.userId === userId);
  res.json({ savedSearches: userSearches });
});

app.post("/api/saved-searches", (req, res) => {
  const { name, filters } = req.body;
  if (!name || !filters) {
    return res.status(400).json({ error: "Name and filters are required" });
  }

  const userId = activeUser ? activeUser.id : "user-1";
  const newSearch = {
    id: `search-${Date.now()}`,
    userId,
    name,
    filters: {
      keyword: filters.keyword || "",
      location: filters.location || "",
      remote: filters.remote || "",
      experience: filters.experience || "",
      mandatorySkills: filters.mandatorySkills || "",
      cultureAttributes: filters.cultureAttributes || ""
    },
    createdAt: new Date().toISOString(),
    emailAlerts: true,
    inAppAlerts: true
  };

  savedSearches.push(newSearch);
  const userSearches = savedSearches.filter(s => s.userId === userId);
  res.status(201).json({ savedSearch: newSearch, savedSearches: userSearches });
});

// Update Saved Search Notification Settings
app.patch("/api/saved-searches/:id/notifications", (req, res) => {
  const { id } = req.params;
  const { emailAlerts, inAppAlerts } = req.body;
  const userId = activeUser ? activeUser.id : "user-1";
  const match = savedSearches.find(s => s.id === id && s.userId === userId);
  
  if (!match) {
    return res.status(404).json({ error: "Saved search not found or unauthorized" });
  }

  if (emailAlerts !== undefined) {
    match.emailAlerts = !!emailAlerts;
  }
  if (inAppAlerts !== undefined) {
    match.inAppAlerts = !!inAppAlerts;
  }

  const userSearches = savedSearches.filter(s => s.userId === userId);
  res.json({ message: "Notification preferences updated successfully", savedSearches: userSearches, updatedSearch: match });
});

app.delete("/api/saved-searches/:id", (req, res) => {
  const { id } = req.params;
  const userId = activeUser ? activeUser.id : "user-1";
  const match = savedSearches.find(s => s.id === id && s.userId === userId);
  if (!match) {
    return res.status(404).json({ error: "Saved search not found or unauthorized" });
  }
  savedSearches = savedSearches.filter(s => !(s.id === id && s.userId === userId));
  const userSearches = savedSearches.filter(s => s.userId === userId);
  res.json({ message: "Saved search deleted", savedSearches: userSearches });
});

// Endpoint to simulate checking for newly posted matching jobs and getting a notification
app.post("/api/saved-searches/:id/check", (req, res) => {
  const { id } = req.params;
  const userId = activeUser ? activeUser.id : "user-1";
  const match = savedSearches.find(s => s.id === id && s.userId === userId);
  if (!match) {
    return res.status(404).json({ error: "Saved search not found or unauthorized" });
  }

  // Create a new simulated job matching the filter to trigger a notification!
  const newJobId = `job-new-${Date.now()}`;
  const keywords = match.filters.keyword ? [match.filters.keyword] : ["React", "TypeScript"];
  const location = match.filters.location || "Remote";
  const remoteType = match.filters.remote || "Remote";
  
  const simulatedJob = {
    id: newJobId,
    title: `Newly Posted: Principal ${keywords[0]} Developer`,
    company: "Google AI",
    location: location,
    experienceLevel: "Senior",
    salaryRange: "$195,000 - $265,000",
    skills: [...keywords, "TypeScript", "Node.js", "Docker", "REST API"],
    remoteType: remoteType,
    industry: "Artificial Intelligence",
    employmentType: "Full-time",
    description: `Exciting new opening for a talented software expert specialized in ${keywords.join(", ")} architectures. Come work with the Gemini team!`,
    postedDate: new Date().toISOString().split("T")[0],
    cultureAttributes: ["Innovative", "High Autonomy", "AI First"],
  };

  // Add to jobListings so the user can actually see and apply to it!
  jobListings.unshift(simulatedJob);

  res.json({
    newJob: simulatedJob,
    notificationText: `Alert: 1 new matching job found for saved search '${match.name}' at Google AI!`
  });
});

// Vite Setup for client serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
