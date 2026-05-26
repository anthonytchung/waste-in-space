export type Screen = "home" | "challenge" | "learn" | "compare" | "quiz" | "leaderboard";

export type ToiletMode = "earth" | "space";

export type CounterSnapshot = {
  attempts: number;
  captures: number;
};

export type CounterState = CounterSnapshot & {
  history: CounterSnapshot[];
};

export type ExhibitCounterState = {
  activeMode: ToiletMode;
  counters: Record<ToiletMode, CounterState>;
};

export type LeaderboardEntry = {
  id: string;
  name: string;
  mode: ToiletMode;
  attempts: number;
  captures: number;
  captureRate: number;
  savedAt: string;
};

export type LearnCard = {
  id: string;
  icon: IconName;
  title: string;
  summary: string;
  detail: string;
};

export type CompareColumn = {
  title: string;
  icon: IconName;
  tone: "earth" | "space";
  items: string[];
};

export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  answer: string;
};

export type IconName =
  | "circle"
  | "down"
  | "home"
  | "leaderboard"
  | "mute"
  | "play"
  | "reset"
  | "sound"
  | "spark"
  | "swirl"
  | "target";
