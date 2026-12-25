export const LEARNING_PROGRESS_KEY = 'toc-lab-learning-progress-v1';
export const CHALLENGE_PROGRESS_KEY = 'toc-lab-challenge-progress-v1';

export interface LearningProgress {
  completedTopics: string[];
  lastTopic?: string;
  lastOpenedAt?: number;
}

export interface ChallengeProgressEntry {
  passed: boolean;
  attempts: number;
  passedAt?: number;
  lastAttemptAt?: number;
}

export type ChallengeProgress = Record<string, ChallengeProgressEntry>;
