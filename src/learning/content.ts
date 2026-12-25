import type { LearningTopic, LearningUnit } from './types';
import { UNIT_1, UNIT_2 } from './units12';
import { UNIT_3, UNIT_4 } from './units34';
import { UNIT_5, UNIT_6, UNIT_7 } from './units567';

export const LEARNING_UNITS: LearningUnit[] = [UNIT_1, UNIT_2, UNIT_3, UNIT_4, UNIT_5, UNIT_6, UNIT_7];

export const ALL_TOPICS: { unit: LearningUnit; topic: LearningTopic }[] = LEARNING_UNITS.flatMap((unit) =>
  unit.topics.map((topic) => ({ unit, topic })),
);

export function findTopic(id: string): { unit: LearningUnit; topic: LearningTopic } | undefined {
  return ALL_TOPICS.find((t) => t.topic.id === id);
}

export function totalTopics(): number {
  return ALL_TOPICS.length;
}
