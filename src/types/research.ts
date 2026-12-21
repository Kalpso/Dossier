export type ResearchDepth = 'focused' | 'comprehensive';
export type ResearchLens = 'balanced' | 'financial' | 'lifestyle' | 'technical' | 'long-term';
export type AppView = 'new' | 'report' | 'library' | 'compare' | 'sources';

export interface ResearchSource {
  index: number;
  title: string;
  url: string;
  domain: string;
  snippet?: string;
}

export interface ActivityEvent {
  id: string;
  kind: 'thought' | 'search' | 'url' | 'status';
  label: string;
  detail?: string;
  timestamp: number;
}

export interface CitedPoint {
  text: string;
  citations: number[];
}

export interface ProsConsGroup {
  option: string;
  summary?: string;
  pros: CitedPoint[];
  cons: CitedPoint[];
}

export interface ComparisonRow {
  criterion: string;
  priority: 'high' | 'medium' | 'low';
  values: Record<string, string>;
  winner?: string;
  note?: string;
}

export interface StructuredSynthesis {
  title: string;
  verdict: string;
  bestFor?: string;
  caveat?: string;
  takeaways: CitedPoint[];
  prosCons: ProsConsGroup[];
  comparisonOptions: string[];
  comparisonRows: ComparisonRow[];
}

export interface FollowUpMessage {
  id: string;
  question: string;
  answerMarkdown: string;
  sources: ResearchSource[];
  timestamp: number;
  isStreaming?: boolean;
}

export interface ResearchBrief {
  id: string;
  interactionId?: string;
  query: string;
  title: string;
  options: string[];
  depth: ResearchDepth;
  lens: ResearchLens;
  status: 'streaming' | 'synthesizing' | 'completed' | 'error';
  errorMessage?: string;
  markdown: string;
  synthesis: StructuredSynthesis | null;
  sources: ResearchSource[];
  activity: ActivityEvent[];
  followUps: FollowUpMessage[];
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ResearchRequestPayload {
  query: string;
  options: string[];
  depth: ResearchDepth;
  lens: ResearchLens;
}
