import type { ScenarioPreview } from './types';

export const previewScenarios: ScenarioPreview[] = [
  {
    slug: 'business-interview',
    title: '商务面试',
    description: '自我介绍、项目经历与追问练习',
    difficulty: '进阶',
    duration: '8 分钟',
    skill: '表达逻辑',
    icon: 'briefcase-outline',
    tone: 'blue',
  },
  {
    slug: 'travel',
    title: '旅行交流',
    description: '机场、酒店、餐厅等高频场景',
    difficulty: '入门',
    duration: '5 分钟',
    skill: '实用表达',
    icon: 'airplane-outline',
    tone: 'green',
  },
  {
    slug: 'free-chat',
    title: '自由对话',
    description: '围绕日常话题自然表达',
    difficulty: '自由',
    duration: '不限时',
    skill: '自然交流',
    icon: 'chatbubbles-outline',
    tone: 'coral',
  },
];
