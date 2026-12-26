export type Localized = { nameEn: string; nameTa: string };

export type Topic = Localized & { id: string; stageCount: number; questionCount: number };

export type Category = Localized & { id: string; subject: string; topics: Topic[] };

export type Letter = 'A' | 'B' | 'C' | 'D';

export type PracticeQuestion = {
  id: string;
  textTa: string;
  textEn: string;
  optionsTa: string[];
  optionsEn: string[];
  answer: Letter;
  explanationTa: string;
  explanationEn: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  type: string;
  reference: string | null;
  factCheck: string;
};

export type StageDetail = Topic & {
  stage: number;
  category: Localized & { id: string };
  questions: PracticeQuestion[];
};

export type Paper = {
  id: string;
  year: number;
  examDate: string;
  subject: string;
  finalKey: boolean;
  questionCount: number;
};

export type PaperQuestion = {
  id: string;
  number: number;
  topic: string;
  /** General Tamil papers have no English version, and General English no Tamil. */
  textTa: string | null;
  textEn: string | null;
  optionsTa: string[];
  optionsEn: string[];
  accepted: Letter[];
  note: string | null;
  usage: string;
  type: string;
  figure: string | null;
};

export type PaperDetail = Paper & { questions: PaperQuestion[] };
