import type { Automaton, MachineType, PageId } from '../types';

export type TopicDemo =
  | { kind: 'machine'; machineType: MachineType; machine: Automaton; defaultInput: string; note: string }
  | { kind: 'regex'; regex: string; defaultInput: string; note: string }
  | { kind: 'grammar'; variables: string[]; terminals: string[]; start: string; rules: string[]; defaultTarget: string; ambiguous?: boolean; note: string }
  | { kind: 'halting' }
  | { kind: 'pcp' };

export interface LessonSection {
  heading: string;
  body: string[];
  math?: string;
  bullets?: string[];
}

export interface LessonExample {
  title: string;
  body: string;
}

export interface LessonPractice {
  question: string;
  answer: string;
}

export interface LearningTopic {
  id: string;
  title: string;
  summary: string;
  intro: string;
  sections: LessonSection[];
  examples: LessonExample[];
  practice: LessonPractice[];
  lab?: { label: string; page: PageId; proof?: boolean };
  demo?: TopicDemo;
}

export interface LearningUnit {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  topics: LearningTopic[];
  explorer?: boolean;
}
