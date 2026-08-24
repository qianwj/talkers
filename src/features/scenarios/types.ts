import type { IconName } from '@/components/icon';

export type ScenarioTone = 'blue' | 'green' | 'coral';

export interface ScenarioPreview {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  duration: string;
  skill: string;
  icon: IconName;
  tone: ScenarioTone;
}
