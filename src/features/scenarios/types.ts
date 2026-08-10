import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

export type ScenarioTone = 'blue' | 'green' | 'coral';

export interface ScenarioPreview {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  duration: string;
  skill: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  tone: ScenarioTone;
}
