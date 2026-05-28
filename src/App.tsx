import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { compareColumns, learnCards, quizQuestions } from "./content";
import { playCounterSound, type CounterSound } from "./sounds";
import type {
  CompareColumn,
  CounterSnapshot,
  CounterState,
  ExhibitCounterState,
  IconName,
  LeaderboardEntry,
  Screen,
  ToiletMode,
} from "./types";

const storageKey = "space-toilet-challenge-counter";
const soundStorageKey = "space-toilet-challenge-sound";

const initialCounter: CounterState = {
  attempts: 0,
  captures: 0,
  history: [],
};

const initialExhibitCounter: ExhibitCounterState = {
  activeMode: "space",
  counters: {
    earth: freshCounter(),
    space: freshCounter(),
  },
};

const navButtonClasses = {
  primary: "bg-navy",
  warm: "bg-[#c98112]",
  cool: "bg-[#167cb2]",
  mint: "bg-[#168a5b]",
  danger: "bg-[#bd3f35]",
};

const statToneClasses = {
  attempts: "border-t-sky",
  captures: "border-t-mint",
  misses: "border-t-coral",
  rate: "border-t-yellow",
};

const compareToneClasses = {
  earth: {
    border: "border-t-mint",
    check: "bg-teal",
  },
  space: {
    border: "border-t-violet",
    check: "bg-violet",
  },
};

const iconLabels: Record<IconName, string> = {
  circle: "o",
  down: "↓",
  home: "⌂",
  leaderboard: "★",
  mute: "♩",
  play: "▶",
  reset: "↺",
  sound: "♫",
  spark: "✦",
  swirl: "↻",
  target: "⌖",
};

const nameEmojis = ["😀", "😎", "🤩", "🥳", "🫡", "🤓", "😂", "🚀", "🛸", "🌙", "🪐", "⭐", "☄️", "🌍", "🚽", "💩", "🧻", "🫧"];
const nameAdjectives = ["Mighty", "Sneaky", "Wobbly", "Grumpy", "Zany", "Fancy", "Soggy", "Spooky", "Fuzzy", "Goofy", "Clumsy", "Wiggly", "Shiny", "Zippy", "Bouncy", "Cranky", "Fluffy", "Sassy", "Dizzy", "Speedy", "Chunky", "Sparky", "Slimy", "Turbo", "Brave"];
const nameNouns = ["Commander", "Cadet", "Pilot", "Engineer", "Explorer", "Captain", "Ranger", "Scout", "Flusher", "Mechanic", "Navigator", "Ace", "Rookie", "Legend", "Recruit"];

type AstronautName = { emoji: string; adjective: string; noun: string };

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateAstronautName(): AstronautName {
  return { emoji: pickRandom(nameEmojis), adjective: pickRandom(nameAdjectives), noun: pickRandom(nameNouns) };
}

function formatAstronautName({ emoji, adjective, noun }: AstronautName) {
  return `${emoji} ${adjective} ${noun}`;
}

function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [counterState, setCounterState] = useState<ExhibitCounterState>(loadCounterState);
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [generatedName, setGeneratedName] = useState<AstronautName>(generateAstronautName);
  const [showPostGameModal, setShowPostGameModal] = useState(false);
  const [idleSecondsLeft, setIdleSecondsLeft] = useState<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(loadSoundPreference);
  const wsRef = useRef<WebSocket | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  useEffect(() => {
    fetch("/api/leaderboard")
      .then((r) => r.json())
      .then((data: unknown) => {
        if (Array.isArray(data)) {
          setLeaderboard((data as unknown[]).filter(isLeaderboardEntry));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;

    function connect() {
      if (cancelled) return;
      const protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${location.host}/ws`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data as string) as unknown;
          if (Array.isArray(data)) {
            setLeaderboard((data as unknown[]).filter(isLeaderboardEntry));
          }
        } catch {}
      };

      ws.onclose = () => {
        if (!cancelled) setTimeout(connect, 3000);
      };
    }

    connect();
    return () => {
      cancelled = true;
      wsRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (screen === "home") {
      setIdleSecondsLeft(null);
      return;
    }

    const interval = setInterval(() => {
      const secondsIdle = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      if (secondsIdle >= 30) {
        navigate("home");
        setIdleSecondsLeft(null);
      } else if (secondsIdle >= 25) {
        setIdleSecondsLeft(30 - secondsIdle);
      } else {
        setIdleSecondsLeft(null);
      }
    }, 1000);

    return () => clearInterval(interval);
  // navigate is stable (only calls setters); screen is the real dep
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const activeCounter = counterState.counters[counterState.activeMode];
  const stats = useMemo(() => getStats(activeCounter), [activeCounter]);
  const sortedLeaderboard = useMemo(() => [...leaderboard].sort(sortLeaderboard), [leaderboard]);
  const challengeLeaderboardPreview = sortedLeaderboard.slice(0, 5);

  function persistCounterState(nextCounterState: ExhibitCounterState) {
    setCounterState(nextCounterState);
    localStorage.setItem(storageKey, JSON.stringify(nextCounterState));
  }

  function navigate(nextScreen: Screen) {
    setScreen(nextScreen);
    setIsResetOpen(false);
  }

  function saveHistorySnapshot(current: CounterState): CounterSnapshot[] {
    return [...current.history, { attempts: current.attempts, captures: current.captures }].slice(-25);
  }

  function recordMiss() {
    playSound("attempt");
    updateActiveCounter((counter) => ({
      ...counter,
      attempts: counter.attempts + 1,
      history: saveHistorySnapshot(counter),
    }));
  }

  function recordMake() {
    playSound("capture");
    updateActiveCounter((counter) => {
      return {
        ...counter,
        attempts: counter.attempts + 1,
        captures: counter.captures + 1,
        history: saveHistorySnapshot(counter),
      };
    });
  }

  function undoLastCounterAction() {
    const lastSnapshot = activeCounter.history[activeCounter.history.length - 1];
    if (!lastSnapshot) {
      return;
    }

    playSound("undo");
    updateActiveCounter((counter) => ({
      ...counter,
      attempts: lastSnapshot.attempts,
      captures: Math.min(lastSnapshot.captures, lastSnapshot.attempts),
      history: counter.history.slice(0, -1),
    }));
  }

  function setMode(mode: ToiletMode) {
    persistCounterState({ ...counterState, activeMode: mode });
  }

  function resetCounter() {
    playSound("reset");
    persistCounterState(freshExhibitCounter());
    setIsResetOpen(false);
    setGeneratedName(generateAstronautName());
  }

  function saveLeaderboardScore() {
    if (stats.attempts === 0) return;

    const entry: LeaderboardEntry = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      name: formatAstronautName(generatedName),
      mode: counterState.activeMode,
      attempts: stats.attempts,
      captures: stats.captures,
      captureRate: stats.captureRate,
      savedAt: new Date().toISOString(),
    };

    fetch("/api/leaderboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    }).catch(() => {});

    playSound("capture");
    setShowPostGameModal(true);
  }

  function updateActiveCounter(getNextCounter: (counter: CounterState) => CounterState) {
    const nextCounter = getNextCounter(activeCounter);

    persistCounterState({
      ...counterState,
      counters: {
        ...counterState.counters,
        [counterState.activeMode]: nextCounter,
      },
    });
  }

  function playSound(sound: CounterSound) {
    if (soundEnabled) {
      playCounterSound(sound);
    }
  }

  function toggleSound() {
    const nextSoundEnabled = !soundEnabled;
    setSoundEnabled(nextSoundEnabled);
    localStorage.setItem(soundStorageKey, String(nextSoundEnabled));

    if (nextSoundEnabled) {
      playCounterSound("capture");
    }
  }

  function toggleCard(cardId: string) {
    const nextCards = new Set(expandedCards);
    if (nextCards.has(cardId)) {
      nextCards.delete(cardId);
    } else {
      nextCards.add(cardId);
    }
    setExpandedCards(nextCards);
  }

  const screens: Record<Screen, ReactNode> = {
    home: <HomeScreen navigate={navigate} openReset={() => setIsResetOpen(true)} />,
    challenge: (
      <ChallengeScreen
        activeMode={counterState.activeMode}
        generatedName={generatedName}
        counter={activeCounter}
        leaderboard={challengeLeaderboardPreview}
        stats={stats}
        onMake={recordMake}
        onMiss={recordMiss}
        onReroll={() => setGeneratedName(generateAstronautName())}
        onModeChange={setMode}
        onReset={() => setIsResetOpen(true)}
        onSaveScore={saveLeaderboardScore}
        onShowFullLeaderboard={() => navigate("leaderboard")}
        onUndo={undoLastCounterAction}
      />
    ),
    learn: <LearnScreen expandedCards={expandedCards} onToggleCard={toggleCard} />,
    compare: <CompareScreen />,
    leaderboard: <FullLeaderboardScreen entries={sortedLeaderboard} />,
    quiz: (
      <QuizScreen
        answers={quizAnswers}
        onAnswer={(questionId, answer) => setQuizAnswers({ ...quizAnswers, [questionId]: answer })}
        onReset={() => setQuizAnswers({})}
      />
    ),
  };

  function recordActivity() {
    lastActivityRef.current = Date.now();
    if (idleSecondsLeft !== null) setIdleSecondsLeft(null);
  }

  return (
    <Shell
      canGoHome={screen !== "home"}
      idleSecondsLeft={idleSecondsLeft}
      onHome={() => navigate("home")}
      onPointerDown={recordActivity}
      onSoundToggle={toggleSound}
      soundEnabled={soundEnabled}
    >
      {screens[screen]}
      {isResetOpen && <ResetDialog onCancel={() => setIsResetOpen(false)} onConfirm={resetCounter} />}
      {showPostGameModal && (
        <PostGameModal
          captureRate={stats.captureRate}
          onLeaderboard={() => { setShowPostGameModal(false); navigate("leaderboard"); }}
          onPlayAgain={() => { setShowPostGameModal(false); resetCounter(); }}
          onQuiz={() => { setShowPostGameModal(false); navigate("quiz"); }}
        />
      )}
    </Shell>
  );
}

function loadCounterState(): ExhibitCounterState {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null") as
      | Partial<ExhibitCounterState & CounterState & { mode?: ToiletMode }>
      | null;

    if (!saved) {
      return freshExhibitCounter();
    }

    if (saved.counters && typeof saved.counters === "object") {
      return {
        activeMode: saved.activeMode === "earth" ? "earth" : "space",
        counters: {
          earth: normalizeCounter(saved.counters.earth),
          space: normalizeCounter(saved.counters.space),
        },
      };
    }

    // Older versions stored one shared counter. Keep that data as the Space Toilet count.
    return {
      activeMode: saved.mode === "earth" ? "earth" : "space",
      counters: {
        earth: freshCounter(),
        space: normalizeCounter(saved),
      },
    };
  } catch {
    return freshExhibitCounter();
  }
}

function loadSoundPreference() {
  return localStorage.getItem(soundStorageKey) !== "false";
}

function isLeaderboardEntry(entry: unknown): entry is LeaderboardEntry {
  if (!entry || typeof entry !== "object") {
    return false;
  }

  const maybeEntry = entry as Partial<LeaderboardEntry>;
  return (
    typeof maybeEntry.id === "string" &&
    typeof maybeEntry.name === "string" &&
    (maybeEntry.mode === "earth" || maybeEntry.mode === "space") &&
    typeof maybeEntry.attempts === "number" &&
    typeof maybeEntry.captures === "number" &&
    typeof maybeEntry.captureRate === "number" &&
    typeof maybeEntry.savedAt === "string"
  );
}

function sortLeaderboard(first: LeaderboardEntry, second: LeaderboardEntry) {
  if (second.captures !== first.captures) {
    return second.captures - first.captures;
  }

  if (second.captureRate !== first.captureRate) {
    return second.captureRate - first.captureRate;
  }

  if (first.attempts !== second.attempts) {
    return first.attempts - second.attempts;
  }

  return Date.parse(second.savedAt) - Date.parse(first.savedAt);
}

function freshExhibitCounter(): ExhibitCounterState {
  return {
    activeMode: initialExhibitCounter.activeMode,
    counters: {
      earth: freshCounter(),
      space: freshCounter(),
    },
  };
}

function freshCounter(): CounterState {
  return {
    attempts: initialCounter.attempts,
    captures: initialCounter.captures,
    history: [],
  };
}

function normalizeCounter(counter: unknown): CounterState {
  if (!counter || typeof counter !== "object") {
    return freshCounter();
  }

  const maybeCounter = counter as Partial<CounterState>;
  const attempts = clampNumber(maybeCounter.attempts);
  const captures = Math.min(clampNumber(maybeCounter.captures), attempts);

  return {
    attempts,
    captures,
    history: Array.isArray(maybeCounter.history) ? maybeCounter.history.filter(isCounterSnapshot).slice(-25) : [],
  };
}

function clampNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function isCounterSnapshot(value: unknown): value is CounterSnapshot {
  if (!value || typeof value !== "object") {
    return false;
  }

  const snapshot = value as Partial<CounterSnapshot>;
  return typeof snapshot.attempts === "number" && typeof snapshot.captures === "number";
}

function getStats(counter: CounterState) {
  const captures = Math.min(counter.captures, counter.attempts);
  const misses = Math.max(0, counter.attempts - captures);
  const captureRate = counter.attempts === 0 ? 0 : Math.round((captures / counter.attempts) * 100);

  return {
    attempts: counter.attempts,
    captures,
    misses,
    captureRate,
  };
}

function Shell({
  canGoHome,
  children,
  idleSecondsLeft,
  onHome,
  onPointerDown,
  onSoundToggle,
  soundEnabled,
}: {
  canGoHome: boolean;
  children: ReactNode;
  idleSecondsLeft: number | null;
  onHome: () => void;
  onPointerDown: () => void;
  onSoundToggle: () => void;
  soundEnabled: boolean;
}) {
  return (
    <section
      className="min-h-screen overflow-hidden bg-[linear-gradient(140deg,rgba(74,168,255,0.16),transparent_34%),linear-gradient(330deg,rgba(247,201,72,0.22),transparent_35%),#f8fbf7] px-4 py-4 text-ink sm:px-6 sm:py-6 lg:px-8 lg:py-8"
      onPointerDown={onPointerDown}
    >
      {idleSecondsLeft !== null && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
          <div className="rounded-full bg-ink/80 px-6 py-3 text-lg font-black text-white shadow-xl">
            Returning to start in {idleSecondsLeft}…
          </div>
        </div>
      )}
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] w-full max-w-[1180px] flex-col gap-5 sm:min-h-[calc(100vh-3rem)] lg:min-h-[calc(100vh-4rem)] lg:gap-8">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-14 place-items-center rounded-lg bg-navy text-2xl font-black text-white shadow-xl">
              ↯
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-[0.08em] text-teal sm:text-sm">
                Museum Exhibit Kiosk
              </p>
              <p className="text-xl font-black sm:text-2xl">Waste in Space</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              className={`grid size-14 place-items-center rounded-lg text-2xl font-black shadow-xl transition active:scale-95 ${
                soundEnabled ? "bg-navy text-white" : "bg-white text-muted"
              }`}
              type="button"
              aria-label={soundEnabled ? "Turn silly sounds off" : "Turn silly sounds on"}
              aria-pressed={soundEnabled}
              onClick={onSoundToggle}
            >
              {iconLabels[soundEnabled ? "sound" : "mute"]}
            </button>
            {canGoHome && (
              <button
                className="grid size-14 place-items-center rounded-lg bg-white text-2xl font-black shadow-xl transition active:scale-95"
                type="button"
                aria-label="Back to home"
                onClick={onHome}
              >
                {iconLabels.home}
              </button>
            )}
          </div>
        </header>
        {children}
      </div>
    </section>
  );
}

function HomeScreen({
  navigate,
  openReset,
}: {
  navigate: (screen: Screen) => void;
  openReset: () => void;
}) {
  return (
    <section className="grid flex-1 items-stretch gap-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
      <div className="flex flex-col justify-center py-3">
        <ToiletVisual />
        <h1 className="mt-6 max-w-[760px] text-[clamp(3.2rem,8.2vw,7.2rem)] font-black leading-[0.9]">
          Waste in Space
        </h1>
        <p className="mt-4 max-w-[760px] text-[clamp(1.2rem,2.5vw,1.7rem)] font-bold text-muted">
          Why is going to the bathroom in space so hard?
        </p>
      </div>

      <nav className="grid content-center gap-3 sm:grid-cols-2 lg:grid-cols-1" aria-label="Main screens">
        <HomeButton icon="play" label="Start Challenge" tone="primary" onClick={() => navigate("challenge")} />
        <HomeButton icon="target" label="Learn How It Works" tone="warm" onClick={() => navigate("learn")} />
        <HomeButton icon="swirl" label="Earth vs. Space Toilet" tone="cool" onClick={() => navigate("compare")} />
        <HomeButton icon="spark" label="Mini Quiz" tone="mint" onClick={() => navigate("quiz")} />
        <HomeButton icon="leaderboard" label="Leaderboard" tone="cool" onClick={() => navigate("leaderboard")} />
        <HomeButton icon="reset" label="Reset Counter" tone="danger" onClick={openReset} />
      </nav>
    </section>
  );
}

function HomeButton({
  icon,
  label,
  onClick,
  tone,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  tone: keyof typeof navButtonClasses;
}) {
  return (
    <button
      className={`${navButtonClasses[tone]} flex min-h-20 items-center gap-4 rounded-lg px-5 py-4 text-left text-xl font-black text-white shadow-xl transition active:scale-[0.98] sm:min-h-24 sm:text-2xl`}
      type="button"
      onClick={onClick}
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-lg border-2 border-white/70 bg-white/15 text-2xl">
        {iconLabels[icon]}
      </span>
      <span>{label}</span>
    </button>
  );
}

function ChallengeScreen({
  activeMode,
  generatedName,
  counter,
  leaderboard,
  onReroll,
  onMake,
  onModeChange,
  onMiss,
  onReset,
  onSaveScore,
  onShowFullLeaderboard,
  onUndo,
  stats,
}: {
  activeMode: ToiletMode;
  generatedName: AstronautName;
  counter: CounterState;
  leaderboard: LeaderboardEntry[];
  stats: ReturnType<typeof getStats>;
  onReroll: () => void;
  onMake: () => void;
  onModeChange: (mode: ToiletMode) => void;
  onMiss: () => void;
  onReset: () => void;
  onSaveScore: () => void;
  onShowFullLeaderboard: () => void;
  onUndo: () => void;
}) {
  const isEarth = activeMode === "earth";
  const modeText = isEarth
    ? "On Earth, gravity helps waste fall downward."
    : "In space, suction and airflow have to do the job gravity normally does.";

  return (
    <section className="flex flex-1 flex-col gap-5 lg:gap-7">
      <ScreenHeading eyebrow={isEarth ? "Earth Toilet Mode" : "Space Toilet Mode"} title="Challenge Counter">
        {modeText}
      </ScreenHeading>

      <div className="grid min-h-[70px] w-full max-w-[620px] grid-cols-1 gap-2 rounded-lg border-2 border-ink/15 bg-white p-2 shadow-lg sm:grid-cols-2">
        <ModeButton active={isEarth} label="Earth Toilet" onClick={() => onModeChange("earth")} />
        <ModeButton active={!isEarth} label="Space Toilet" onClick={() => onModeChange("space")} />
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Throws" value={stats.attempts} tone="attempts" />
        <StatCard label="Makes" value={stats.captures} tone="captures" />
        <StatCard label="Misses" value={stats.misses} tone="misses" />
        <StatCard label="Success Rate" value={`${stats.captureRate}%`} tone="rate" />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Counter controls">
        <ActionButton label="+ Make" tone="success" onClick={onMake} />
        <ActionButton label="+ Miss" tone="primary" onClick={onMiss} />
        <ActionButton label="Undo" tone="neutral" disabled={counter.history.length === 0} onClick={onUndo} />
        <ActionButton label="Reset" tone="danger" onClick={onReset} />
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(320px,0.65fr)]">
        <article className="rounded-lg border-2 border-ink/15 bg-white p-5 shadow-lg">
          <div className="mb-4">
            <p className="text-sm font-black uppercase tracking-[0.08em] text-teal">Challenger</p>
            <h2 className="text-3xl font-black leading-none">Add A Score</h2>
          </div>
          <div className="flex items-center gap-3 rounded-lg border-2 border-ink/15 bg-paper p-3">
            <span className="text-5xl leading-none">{generatedName.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-2xl font-black">{generatedName.adjective} {generatedName.noun}</p>
              <p className="text-sm font-extrabold uppercase tracking-[0.04em] text-teal">Your crew name</p>
            </div>
            <button
              className="shrink-0 rounded-lg bg-navy px-4 py-3 text-lg font-black text-white shadow-lg transition active:scale-[0.98]"
              type="button"
              onClick={onReroll}
            >
              ↻ Re-roll
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="rounded-lg bg-paper p-4 ring-2 ring-ink/10">
              <p className="text-sm font-black uppercase tracking-[0.08em] text-teal">Current Score</p>
              <p className="text-2xl font-black">
                {stats.captures} makes · {stats.captureRate}%
              </p>
              <p className="text-base font-extrabold text-muted">
                {stats.attempts} throws on the {isEarth ? "Earth" : "Space"} Toilet
              </p>
            </div>
            <button
              className="min-h-16 rounded-lg bg-[#168a5b] px-6 text-xl font-black text-white shadow-xl transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              disabled={stats.attempts === 0}
              onClick={onSaveScore}
            >
              Save Score
            </button>
          </div>
        </article>

        <Leaderboard entries={leaderboard} onShowFullLeaderboard={onShowFullLeaderboard} />
      </section>
    </section>
  );
}

function Leaderboard({
  entries,
  onShowFullLeaderboard,
}: {
  entries: LeaderboardEntry[];
  onShowFullLeaderboard: () => void;
}) {
  return (
    <article className="rounded-lg border-2 border-ink/15 bg-white p-5 shadow-lg">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-black uppercase tracking-[0.08em] text-teal">Leaderboard</p>
          <h2 className="text-3xl font-black leading-none">Top Makes</h2>
        </div>
        <span className="grid size-12 place-items-center rounded-lg bg-yellow/30 text-2xl font-black">★</span>
      </div>

      {entries.length === 0 ? (
        <div className="grid min-h-48 place-items-center rounded-lg bg-paper p-5 text-center ring-2 ring-ink/10">
          <p className="text-xl font-black text-muted">No scores yet. A champion awaits.</p>
        </div>
      ) : (
        <ol className="grid gap-3">
          {entries.map((entry, index) => (
            <li
              key={entry.id}
              className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-lg bg-paper p-3 ring-2 ring-ink/10"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-navy text-lg font-black text-white">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xl font-black">{entry.name}</p>
                <p className="text-sm font-extrabold uppercase tracking-[0.04em] text-muted">
                  {entry.mode === "earth" ? "Earth" : "Space"} · {entry.attempts} throws · {entry.captureRate}%
                </p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-black leading-none">{entry.captures}</p>
                <p className="text-xs font-black uppercase tracking-[0.08em] text-teal">
                  {entry.captures === 1 ? "make" : "makes"}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
      <button
        className="mt-4 min-h-14 w-full rounded-lg bg-navy px-4 text-lg font-black text-white shadow-lg transition active:scale-[0.98]"
        type="button"
        onClick={onShowFullLeaderboard}
      >
        View Full Leaderboard
      </button>
    </article>
  );
}

function ModeButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      className={`min-h-14 rounded-lg text-lg font-black transition active:scale-[0.98] ${
        active ? "bg-navy text-white" : "bg-transparent text-muted"
      }`}
      type="button"
      aria-pressed={active}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function StatCard({
  label,
  tone,
  value,
}: {
  label: string;
  tone: keyof typeof statToneClasses;
  value: number | string;
}) {
  return (
    <article
      className={`${statToneClasses[tone]} grid min-h-36 content-between rounded-lg border-2 border-t-[10px] border-ink/15 bg-white p-5 shadow-lg lg:min-h-44`}
    >
      <p className="text-lg font-black text-muted lg:text-xl">{label}</p>
      <strong className="text-[clamp(3.25rem,7vw,5.6rem)] font-black leading-[0.9]">{value}</strong>
    </article>
  );
}

function ActionButton({
  disabled,
  label,
  onClick,
  tone,
}: {
  disabled?: boolean;
  label: string;
  onClick: () => void;
  tone: "danger" | "neutral" | "primary" | "success";
}) {
  const toneClasses = {
    danger: "bg-[#bd3f35] text-white shadow-xl",
    neutral: "bg-white text-ink shadow-lg ring-2 ring-ink/15",
    primary: "bg-navy text-white shadow-xl",
    success: "bg-[#168a5b] text-white shadow-xl",
  };

  return (
    <button
      className={`${toneClasses[tone]} min-h-20 rounded-lg px-4 text-xl font-black transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-24 lg:text-2xl`}
      type="button"
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function LearnScreen({
  expandedCards,
  onToggleCard,
}: {
  expandedCards: Set<string>;
  onToggleCard: (cardId: string) => void;
}) {
  return (
    <section className="flex flex-1 flex-col gap-5 lg:gap-7">
      <ScreenHeading eyebrow="Tap A Card" title="Learn How It Works">
        Space toilets solve a simple problem in a very clever way.
      </ScreenHeading>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="Space toilet concepts">
        {learnCards.map((card) => {
          const isOpen = expandedCards.has(card.id);

          return (
            <article key={card.id} className="rounded-lg border-2 border-ink/15 bg-white shadow-lg">
              <button
                className="grid min-h-48 w-full grid-rows-[auto_1fr_auto] gap-3 rounded-lg bg-white p-5 text-left transition active:scale-[0.98] lg:min-h-56"
                type="button"
                aria-expanded={isOpen}
                onClick={() => onToggleCard(card.id)}
              >
                <span className="grid size-14 place-items-center rounded-lg bg-sky/15 text-3xl font-black text-navy">
                  {iconLabels[card.icon]}
                </span>
                <span>
                  <strong className="mb-2 block text-xl font-black lg:text-2xl">{card.title}</strong>
                  <small className="block text-base font-extrabold text-muted lg:text-lg">{card.summary}</small>
                </span>
                <span className="justify-self-end text-4xl font-black leading-none text-teal">
                  {isOpen ? "−" : "+"}
                </span>
              </button>
              {isOpen && <p className="px-5 pb-5 text-lg font-bold text-ink">{card.detail}</p>}
            </article>
          );
        })}
      </section>
    </section>
  );
}

function CompareScreen() {
  return (
    <section className="flex flex-1 flex-col gap-5 lg:gap-7">
      <ScreenHeading eyebrow="Compare The Systems" title="Earth vs. Space Toilet">
        The same job needs very different tools when gravity changes.
      </ScreenHeading>

      <section className="grid gap-5 lg:grid-cols-2" aria-label="Earth toilet and space toilet comparison">
        {compareColumns.map((column) => (
          <ComparisonColumn key={column.title} column={column} />
        ))}
      </section>
    </section>
  );
}

function FullLeaderboardScreen({ entries }: { entries: LeaderboardEntry[] }) {
  const totalMakes = entries.reduce((sum, entry) => sum + entry.captures, 0);
  const earthEntries = entries.filter((entry) => entry.mode === "earth").length;
  const spaceEntries = entries.filter((entry) => entry.mode === "space").length;

  return (
    <section className="flex flex-1 flex-col gap-5 lg:gap-7">
      <ScreenHeading eyebrow="Hall Of Fame" title="Full Leaderboard">
        Every saved participant, sorted by makes and success rate.
      </ScreenHeading>

      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Participants" value={entries.length} tone="attempts" />
        <StatCard label="Total Makes" value={totalMakes} tone="captures" />
        <StatCard label="Earth / Space" value={`${earthEntries} / ${spaceEntries}`} tone="rate" />
      </section>

      <article className="rounded-lg border-2 border-ink/15 bg-white p-5 shadow-lg">
        {entries.length === 0 ? (
          <div className="grid min-h-64 place-items-center rounded-lg bg-paper p-6 text-center ring-2 ring-ink/10">
            <div>
              <p className="text-3xl font-black">No scores yet</p>
              <p className="mt-2 text-xl font-extrabold text-muted">
                Run the challenge, add a name, and save a score.
              </p>
            </div>
          </div>
        ) : (
          <ol className="grid gap-3">
            {entries.map((entry, index) => (
              <li
                key={entry.id}
                className="grid grid-cols-[auto_1fr] gap-4 rounded-lg bg-paper p-4 ring-2 ring-ink/10 lg:grid-cols-[auto_1.4fr_repeat(4,minmax(110px,0.5fr))]"
              >
                <span className="grid size-12 place-items-center rounded-lg bg-navy text-xl font-black text-white">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-2xl font-black">{entry.name}</p>
                  <p className="text-sm font-extrabold uppercase tracking-[0.04em] text-muted">
                    {entry.mode === "earth" ? "Earth Toilet" : "Space Toilet"}
                  </p>
                </div>
                <LeaderboardMetric label="Makes" value={entry.captures} />
                <LeaderboardMetric label="Throws" value={entry.attempts} />
                <LeaderboardMetric label="Rate" value={`${entry.captureRate}%`} />
                <LeaderboardMetric label="Mode" value={entry.mode === "earth" ? "Earth" : "Space"} />
              </li>
            ))}
          </ol>
        )}
      </article>
    </section>
  );
}

function LeaderboardMetric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="hidden min-h-14 content-center rounded-lg bg-white px-3 ring-2 ring-ink/10 lg:grid">
      <p className="text-xs font-black uppercase tracking-[0.08em] text-teal">{label}</p>
      <p className="text-xl font-black">{value}</p>
    </div>
  );
}

function ComparisonColumn({ column }: { column: CompareColumn }) {
  const tone = compareToneClasses[column.tone];

  return (
    <article className={`${tone.border} min-h-[420px] rounded-lg border-2 border-t-[12px] border-ink/15 bg-white p-6 shadow-kiosk lg:p-8`}>
      <div className="flex items-center gap-4">
        <span className="grid size-16 place-items-center rounded-lg bg-paper text-4xl font-black">
          {iconLabels[column.icon]}
        </span>
        <h2 className="text-3xl font-black leading-none lg:text-4xl">{column.title}</h2>
      </div>
      <ul className="mt-7 grid gap-4">
        {column.items.map((item) => (
          <li key={item} className="flex min-h-12 gap-4 text-xl font-extrabold text-muted lg:text-2xl">
            <span className={`${tone.check} mt-1 grid size-8 shrink-0 place-items-center rounded-full text-sm font-black text-white`}>
              ✓
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function QuizScreen({
  answers,
  onAnswer,
  onReset,
}: {
  answers: Record<string, string>;
  onAnswer: (questionId: string, answer: string) => void;
  onReset: () => void;
}) {
  const answeredCount = quizQuestions.filter((question) => answers[question.id]).length;
  const correctCount = quizQuestions.filter((question) => answers[question.id] === question.answer).length;
  const message =
    answeredCount === quizQuestions.length
      ? `Score: ${correctCount} of ${quizQuestions.length}`
      : "Pick an answer and get instant feedback.";

  return (
    <section className="flex flex-1 flex-col gap-5 lg:gap-7">
      <ScreenHeading eyebrow="Quick Check" title="Mini Quiz">
        {message}
      </ScreenHeading>

      <section className="grid gap-4 lg:grid-cols-3" aria-label="Mini quiz questions">
        {quizQuestions.map((question) => {
          const selectedAnswer = answers[question.id];
          const feedback = !selectedAnswer ? "" : selectedAnswer === question.answer ? "Correct!" : "Try again!";

          return (
            <article
              key={question.id}
              className="flex min-h-[360px] flex-col gap-4 rounded-lg border-2 border-ink/15 bg-white p-5 shadow-lg lg:min-h-[430px] lg:p-6"
            >
              <h2 className="text-2xl font-black leading-tight lg:text-3xl">{question.question}</h2>
              <div className="grid gap-3">
                {question.options.map((option) => {
                  const isSelected = selectedAnswer === option;
                  const isCorrect = Boolean(selectedAnswer) && option === question.answer;
                  const selectedClasses = isSelected
                    ? isCorrect
                      ? "border-mint bg-mint/20"
                      : "border-coral bg-coral/20"
                    : "border-ink/15 bg-paper";

                  return (
                    <button
                      key={option}
                      className={`${selectedClasses} min-h-16 rounded-lg border-2 px-4 text-lg font-black transition active:scale-[0.98]`}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onAnswer(question.id, option)}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
              <p
                className={`mt-auto min-h-10 text-2xl font-black ${
                  feedback === "Correct!" ? "text-[#168a5b]" : "text-[#bd3f35]"
                }`}
              >
                {feedback}
              </p>
            </article>
          );
        })}
      </section>

      <div>
        <ActionButton label="Reset Quiz" tone="neutral" onClick={onReset} />
      </div>
    </section>
  );
}

function ScreenHeading({
  children,
  eyebrow,
  title,
}: {
  children: ReactNode;
  eyebrow: string;
  title: string;
}) {
  return (
    <div className="grid gap-1">
      <p className="text-sm font-black uppercase tracking-[0.08em] text-teal lg:text-lg">{eyebrow}</p>
      <h1 className="text-[clamp(2.4rem,6vw,5.2rem)] font-black leading-[0.95]">{title}</h1>
      <p className="max-w-[760px] text-[clamp(1.2rem,2.5vw,1.7rem)] font-bold text-muted">{children}</p>
    </div>
  );
}

function PostGameModal({
  captureRate,
  onLeaderboard,
  onPlayAgain,
  onQuiz,
}: {
  captureRate: number;
  onLeaderboard: () => void;
  onPlayAgain: () => void;
  onQuiz: () => void;
}) {
  const { headline, fact } =
    captureRate >= 70
      ? {
          headline: "Space toilet engineer!",
          fact: "NASA calls this the suction seal — you've got the technique down. Real space toilets use the same airflow principle to capture waste without gravity.",
        }
      : captureRate >= 40
        ? {
            headline: "Getting there.",
            fact: "Real space toilets use airflow because gravity doesn't pull waste down in orbit. Even astronauts need training to get the seal right.",
          }
        : {
            headline: "That's the hard part.",
            fact: "Even astronauts need training. If the suction seal breaks, waste floats — that's exactly the problem NASA engineers had to solve.",
          };

  return (
    <div className="fixed inset-0 z-10 grid place-items-center bg-ink/60 p-6">
      <section
        className="w-full max-w-xl rounded-lg bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.28)] sm:p-9"
        role="dialog"
        aria-modal="true"
        aria-labelledby="postgame-title"
      >
        <p className="text-sm font-black uppercase tracking-[0.08em] text-teal">Score saved!</p>
        <h2 id="postgame-title" className="mt-1 text-[clamp(2rem,4.5vw,3rem)] font-black leading-tight">
          {headline}
        </h2>
        <p className="mt-3 text-xl font-bold text-muted">{fact}</p>

        <div className="mt-6 grid gap-3">
          <p className="text-sm font-black uppercase tracking-[0.08em] text-muted">What's next?</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <ActionButton label="Take the Mini Quiz" tone="primary" onClick={onQuiz} />
            <ActionButton label="View Leaderboard" tone="success" onClick={onLeaderboard} />
          </div>
          <button
            className="min-h-14 w-full rounded-lg px-4 text-lg font-black text-muted ring-2 ring-ink/15 transition active:scale-[0.98]"
            type="button"
            onClick={onPlayAgain}
          >
            Play Again
          </button>
        </div>
      </section>
    </div>
  );
}

function ResetDialog({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-10 grid place-items-center bg-ink/50 p-6">
      <section
        className="w-full max-w-xl rounded-lg bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.24)] sm:p-9"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
      >
        <h2 id="reset-title" className="text-[clamp(2rem,4.5vw,3rem)] font-black">
          Reset the counter?
        </h2>
        <p className="my-5 text-xl font-bold text-muted">
          This clears throws, makes, misses, success rate, and undo history.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <ActionButton label="Keep Counter" tone="neutral" onClick={onCancel} />
          <ActionButton label="Reset Counter" tone="danger" onClick={onConfirm} />
        </div>
      </section>
    </div>
  );
}

function ToiletVisual() {
  return (
    <div className="toilet-visual" aria-hidden="true">
      <div className="planet planet-earth">Earth</div>
      <div className="basin basin-earth">
        <span />
      </div>
      <div className="air-path path-one" />
      <div className="air-path path-two" />
      <div className="basin basin-space">
        <span />
      </div>
      <div className="planet planet-space">Space</div>
    </div>
  );
}

export default App;
