import type { CompareColumn, LearnCard, QuizQuestion } from "./types";

export const learnCards: LearnCard[] = [
  {
    id: "gravity",
    icon: "down",
    title: "Gravity",
    summary: "Earth toilets get help from a downward pull.",
    detail: "On Earth, gravity and water flow help waste move into the bowl and through the pipes.",
  },
  {
    id: "microgravity",
    icon: "circle",
    title: "Microgravity",
    summary: "In orbit, things do not simply drop into place.",
    detail: "In space, astronauts feel weightless. Waste can float away instead of falling downward.",
  },
  {
    id: "suction",
    icon: "swirl",
    title: "Suction",
    summary: "Airflow pulls waste where it needs to go.",
    detail: "Space toilets use moving air and suction to pull waste away from the body and into a container.",
  },
  {
    id: "positioning",
    icon: "target",
    title: "Body Positioning",
    summary: "Astronauts must line up carefully.",
    detail: "Foot restraints, handholds, funnels, and special seats help astronauts stay aimed at the right spot.",
  },
  {
    id: "fans",
    icon: "spark",
    title: "Why Our Demo Uses Fans",
    summary: "The exhibit shows the big idea with simple parts.",
    detail: "The fans and vacuum are simplified versions of the airflow systems real space toilets use.",
  },
];

export const compareColumns: CompareColumn[] = [
  {
    title: "Earth Toilet",
    icon: "down",
    tone: "earth",
    items: [
      "Gravity helps waste move down",
      "Water helps flush",
      "User sits normally",
      "Less need for suction",
    ],
  },
  {
    title: "Space Toilet",
    icon: "swirl",
    tone: "space",
    items: [
      "Microgravity means waste floats",
      "Airflow and suction move waste",
      "Astronauts need careful positioning",
      "The system must prevent leaks, odor, and contamination",
    ],
  },
];

export const quizQuestions: QuizQuestion[] = [
  {
    id: "earth-gravity",
    question: "What helps waste fall in an Earth toilet?",
    options: ["Gravity", "A space helmet", "A rocket engine"],
    answer: "Gravity",
  },
  {
    id: "space-suction",
    question: "What replaces gravity in a space toilet?",
    options: ["Airflow and suction", "Moon dust", "Extra soap"],
    answer: "Airflow and suction",
  },
  {
    id: "foot-restraints",
    question: "Why do astronauts need foot restraints?",
    options: ["To stay lined up", "To jump higher", "To turn off the lights"],
    answer: "To stay lined up",
  },
];
