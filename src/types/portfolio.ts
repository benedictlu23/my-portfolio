export type ProjectCategory = 'Full-Stack Web' | 'SaaS & Mobile' | 'Systems & ERP';

export interface PortfolioProfile {
  fullName: string;
  displayName: string;
  roleTitle: string;
  headline: string;
  bio: string;
  location: string;
  origin?: string;
  contactEmail?: string;
  avatarUrl?: string;
  githubAccounts: string[];
  aiDescription?: string;
  aiInstructions?: string;
}

export interface PortfolioProject {
  id: string;
  title: string;
  slug: string;
  category: ProjectCategory;
  summary: string;
  description: string;
  problemSolved?: string;
  highlights: string[];
  stack: string[];
  liveUrl?: string;
  repoUrl?: string;
  imageUrl?: string;
  galleryImages?: string[];
  featured: boolean;
  published: boolean;
  order: number;
}

export interface WorkExperience {
  id: string;
  role: string;
  organization: string;
  location?: string;
  period: string;
  details: string;
  highlights?: string[];
  published: boolean;
  order: number;
}

export type CredentialKind = 'Education' | 'Certification';

export interface CredentialItem {
  id: string;
  title: string;
  issuer: string;
  period: string;
  details?: string;
  kind: CredentialKind;
  published: boolean;
  order: number;
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string[];
  published: boolean;
  order: number;
}

export interface AiKnowledgeNote {
  id: string;
  topic: string;
  answer: string;
  published: boolean;
  order: number;
}

export interface PortfolioData {
  profile: PortfolioProfile;
  projects: PortfolioProject[];
  experiences: WorkExperience[];
  credentials: CredentialItem[];
  skillGroups: SkillGroup[];
  aiKnowledgeNotes: AiKnowledgeNote[];
}
