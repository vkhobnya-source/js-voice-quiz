'use client';

// Главный экран: вход, список вопросов по JS/TS, озвучка RU/EN и режим интервью с паузами.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AuthError,
  type Question,
  type Session,
  fetchProgress,
  fetchQuestions,
  isConfigured,
  loadSession,
  saveSession,
  setProgress,
  signIn,
  signOut,
  signUp,
} from './lib/supabase';

type Lang = 'ru' | 'en';

const TRACKS = [
  { id: 'all', label: 'Всё' },
  { id: 'js', label: 'JavaScript' },
  { id: 'ts', label: 'TypeScript' },
  { id: 'playwright', label: 'Playwright' },
  { id: 'cucumber', label: 'Cucumber' },
  { id: 'testing', label: 'Тестирование' },
] as const;

const LEVELS = ['all', 'junior', 'middle', 'senior'] as const;

const TRACK_META: Record<string, { label: string; cls: string }> = {
  js: { label: 'JavaScript', cls: 'bg-[var(--primary)] text-white' },
  ts: { label: 'TypeScript', cls: 'bg-[var(--accent)] text-white' },
  playwright: { label: 'Playwright', cls: 'bg-[#2eAD33] text-white' },
  cucumber: { label: 'Cucumber', cls: 'bg-[#16a34a] text-white' },
  testing: { label: 'Тестирование', cls: 'bg-[var(--fg)] text-[var(--bg)]' },
};

function trackMeta(id: string) {
  return TRACK_META[id] ?? { label: id, cls: 'bg-[var(--muted)] text-[var(--fg)]' };
}


function useSpeech(lang: Lang) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false);
      return;
    }
    const pick = () => {
      const voices = window.speechSynthesis.getVoices();
      const target = lang === 'ru' ? 'ru' : 'en';
      voiceRef.current =
        voices.find((v) => v.lang?.toLowerCase().startsWith(target)) || null;
    };
    pick();
    window.speechSynthesis.onvoiceschanged = pick;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [lang]);

  const speak = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (speakingId === id) {
      synth.cancel();
      setSpeakingId(null);
      return;
    }
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'ru' ? 'ru-RU' : 'en-US';
    if (voiceRef.current) utter.voice = voiceRef.current;
    utter.rate = 0.95;
    utter.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
    utter.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
    setSpeakingId(id);
    synth.speak(utter);
  };

  const stop = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  return { speak, stop, speakingId, supported };
}

function SpeakerIcon({ active }: { active: boolean }) {
  return active ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="1" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/* ── Экран входа ────────────────────────────────────────── */

function AuthScreen({ onAuth }: { onAuth: (s: Session) => void }) {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'up') {
        const s = await signUp(email, password);
        onAuth(s);
      } else {
        const s = await signIn(email, password);
        onAuth(s);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка';
      if (/confirm|подтверд/i.test(msg)) setNotice(msg);
      else setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-6 py-16 md:grid-cols-2 md:items-center">
      <div className="animate-[fadeUp_0.6s_ease_both]">
        <p className="mb-4 inline-block border-2 border-[var(--border)] bg-[var(--accent)] px-3 py-1 text-xs font-bold uppercase tracking-widest text-white">
          JS / TS Voice Lab
        </p>
        <h1 className="text-5xl font-extrabold leading-[0.95] tracking-tight md:text-6xl">
          Слушай вопросы.
          <br />
          <span className="text-[var(--primary)]">Отвечай вслух.</span>
        </h1>
        <p className="mt-6 max-w-md text-lg leading-relaxed text-[var(--muted-fg)]">
          Пройди путь JavaScript и TypeScript вопрос за вопросом. Озвучка на русском и английском,
          чтобы готовиться к собеседованию и подтянуть язык одновременно.
        </p>
      </div>

      <div className="animate-[fadeUp_0.6s_ease_0.15s_both] border-2 border-[var(--border)] bg-[var(--card)] p-7 shadow-[8px_8px_0_0_var(--border)]">
        <div className="mb-6 flex gap-2">
          {(['in', 'up'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(''); setNotice(''); }}
              className={`flex-1 border-2 border-[var(--border)] px-4 py-2 text-sm font-bold uppercase tracking-wide transition-colors ${
                mode === m ? 'bg-[var(--primary)] text-white' : 'bg-transparent hover:bg-[var(--muted)]'
              }`}
            >
              {m === 'in' ? 'Вход' : 'Регистрация'}
            </button>
          ))}
        </div>

        {!isConfigured() && (
          <p className="mb-4 border-2 border-[var(--primary)] bg-[var(--muted)] p-3 text-sm">
            Бэкенд ещё не подключён. Вход станет доступен после его активации.
          </p>
        )}

        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-bold uppercase tracking-widest">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full border-2 border-[var(--border)] bg-white px-3 py-2.5 outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold uppercase tracking-widest">Пароль</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="минимум 6 символов"
              className="w-full border-2 border-[var(--border)] bg-white px-3 py-2.5 outline-none focus:border-[var(--accent)]"
            />
          </label>

          {error && <p className="border-2 border-[var(--primary)] bg-[var(--muted)] p-2 text-sm">{error}</p>}
          {notice && <p className="border-2 border-[var(--accent)] bg-[var(--muted)] p-2 text-sm">{notice}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full border-2 border-[var(--border)] bg-[var(--accent)] px-4 py-3 font-bold uppercase tracking-wide text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {busy ? '…' : mode === 'in' ? 'Войти' : 'Создать аккаунт'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ── Карточка вопроса ───────────────────────────────────── */

function QuestionCard({
  q,
  lang,
  index,
  done,
  speaking,
  onSpeak,
  onToggle,
}: {
  q: Question;
  lang: Lang;
  index: number;
  done: boolean;
  speaking: boolean;
  onSpeak: (id: string, text: string) => void;
  onToggle: (id: string, done: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const question = lang === 'ru' ? q.question_ru : q.question_en;
  const answer = lang === 'ru' ? q.answer_ru : q.answer_en;

  return (
    <article
      className="animate-[fadeUp_0.5s_ease_both] border-2 border-[var(--border)] bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5"
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest">
        <span className="border border-[var(--border)] bg-[var(--muted)] px-2 py-0.5">{q.topic}</span>
        <span className="border border-[var(--border)] px-2 py-0.5">{q.level}</span>
        <span className={`border border-[var(--border)] px-2 py-0.5 ${trackMeta(q.track).cls}`}>
          {trackMeta(q.track).label}
        </span>
        {done && <span className="ml-auto flex items-center gap-1 text-[var(--accent)]"><CheckIcon /> пройден</span>}
      </div>

      <p className="text-lg font-semibold leading-snug">{question}</p>

      {open && (
        <p className="mt-3 border-l-4 border-[var(--primary)] bg-[var(--muted)] p-3 text-sm leading-relaxed">
          {answer}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onSpeak(q.id, question)}
          className={`flex items-center gap-2 border-2 border-[var(--border)] px-3 py-1.5 text-sm font-bold transition-colors ${
            speaking ? 'bg-[var(--primary)] text-white' : 'bg-transparent hover:bg-[var(--muted)]'
          }`}
        >
          <SpeakerIcon active={speaking} />
          {speaking ? 'Стоп' : 'Вопрос'}
        </button>
        <button
          type="button"
          onClick={() => onSpeak(`${q.id}-a`, answer)}
          className={`flex items-center gap-2 border-2 border-[var(--border)] px-3 py-1.5 text-sm font-bold transition-colors ${
            speaking ? 'bg-[var(--accent)] text-white' : 'bg-transparent hover:bg-[var(--muted)]'
          }`}
        >
          <SpeakerIcon active={speaking} />
          Ответ
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="border-2 border-[var(--border)] px-3 py-1.5 text-sm font-bold hover:bg-[var(--muted)]"
        >
          {open ? 'Скрыть ответ' : 'Показать ответ'}
        </button>
        <button
          type="button"
          onClick={() => onToggle(q.id, !done)}
          className={`ml-auto border-2 border-[var(--border)] px-3 py-1.5 text-sm font-bold transition-colors ${
            done ? 'bg-[var(--accent)] text-white' : 'bg-transparent hover:bg-[var(--muted)]'
          }`}
        >
          {done ? 'Снять' : 'Отметить пройденным'}
        </button>
      </div>
    </article>
  );
}

/* ── Режим интервью ─────────────────────────────────────── */

function pickVoice(lang: Lang): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const target = lang === 'ru' ? 'ru' : 'en';
  return voices.find((v) => v.lang?.toLowerCase().startsWith(target)) || null;
}

function InterviewPanel({
  questions,
  lang,
  doneIds,
  onToggle,
  onClose,
}: {
  questions: Question[];
  lang: Lang;
  doneIds: Set<string>;
  onToggle: (id: string, done: boolean) => void;
  onClose: () => void;
}) {
  const [pauseSec, setPauseSec] = useState(10);
  const [readAnswer, setReadAnswer] = useState(false);
  const [running, setRunning] = useState(false);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'question' | 'answer' | 'wait' | 'paused' | 'done'>('idle');
  const [countdown, setCountdown] = useState(0);
  const [reveal, setReveal] = useState(false);

  const cancelRef = useRef(false);
  const resolveRef = useRef<(() => void) | null>(null);

  const cancelSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (resolveRef.current) {
      resolveRef.current();
      resolveRef.current = null;
    }
  };

  const speakText = (text: string) =>
    new Promise<void>((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      const synth = window.speechSynthesis;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'ru' ? 'ru-RU' : 'en-US';
      const v = pickVoice(lang);
      if (v) u.voice = v;
      u.rate = 0.95;
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolveRef.current = null;
        resolve();
      };
      resolveRef.current = finish;
      u.onend = finish;
      u.onerror = finish;
      synth.cancel();
      synth.speak(u);
    });

  const sleep = async (ms: number) => {
    const step = 100;
    let elapsed = 0;
    while (elapsed < ms && !cancelRef.current) {
      await new Promise((r) => setTimeout(r, step));
      elapsed += step;
      setCountdown(Math.max(0, Math.ceil((ms - elapsed) / 1000)));
    }
  };

  const run = async (startIdx: number) => {
    cancelRef.current = false;
    setRunning(true);
    setIdx(startIdx);
    let finishedAll = true;
    for (let i = startIdx; i < questions.length; i++) {
      if (cancelRef.current) { finishedAll = false; break; }
      setIdx(i);
      setReveal(false);
      const q = questions[i];
      const question = lang === 'ru' ? q.question_ru : q.question_en;
      const answer = lang === 'ru' ? q.answer_ru : q.answer_en;

      setPhase('question');
      await speakText(question);
      if (cancelRef.current) { finishedAll = false; break; }

      if (readAnswer) {
        setPhase('answer');
        await speakText(answer);
        if (cancelRef.current) { finishedAll = false; break; }
      }

      setPhase('wait');
      setCountdown(pauseSec);
      await sleep(pauseSec * 1000);
    }
    if (finishedAll && !cancelRef.current) setPhase('done');
    setRunning(false);
  };

  const stop = () => {
    cancelRef.current = true;
    cancelSpeech();
    setRunning(false);
    setPhase('paused');
  };

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const current = questions[idx];
  const primaryBtn =
    'border-2 border-[var(--border)] bg-[var(--primary)] px-4 py-2 text-sm font-bold uppercase tracking-wide text-white transition-transform hover:-translate-y-0.5';
  const accentBtn =
    'border-2 border-[var(--border)] bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase tracking-wide text-white transition-transform hover:-translate-y-0.5';
  const ghostBtn =
    'border-2 border-[var(--border)] px-4 py-2 text-sm font-bold uppercase tracking-wide hover:bg-[var(--muted)]';

  const statusText =
    phase === 'question' ? 'Читаю вопрос…'
    : phase === 'answer' ? 'Читаю ответ…'
    : phase === 'wait' ? 'Пауза — отвечай вслух'
    : phase === 'done' ? 'Готово'
    : phase === 'paused' ? 'Пауза'
    : 'Готов начать';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--bg)]/95 p-3 backdrop-blur-sm md:p-8">
      <div className="mx-auto max-w-3xl animate-[fadeUp_0.4s_ease_both] border-2 border-[var(--border)] bg-[var(--card)] shadow-[10px_10px_0_0_var(--border)]">
        <div className="flex items-center gap-3 border-b-2 border-[var(--border)] px-5 py-4">
          <span className="grid h-8 w-8 place-items-center border-2 border-[var(--border)] bg-[var(--accent)] font-display text-sm font-extrabold text-white">
            И
          </span>
          <h2 className="font-display text-lg font-extrabold uppercase tracking-tight">Режим интервью</h2>
          <button type="button" onClick={onClose} className="ml-auto border-2 border-[var(--border)] px-3 py-1 text-sm font-bold hover:bg-[var(--muted)]">
            Закрыть
          </button>
        </div>

        <div className="grid gap-4 border-b-2 border-[var(--border)] bg-[var(--muted)] px-5 py-4 md:grid-cols-2">
          <label className="block">
            <span className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-widest">
              <span>Пауза между вопросами</span>
              <span className="font-display text-base">{pauseSec} сек</span>
            </span>
            <input
              type="range"
              min={3}
              max={60}
              step={1}
              value={pauseSec}
              onChange={(e) => setPauseSec(Number(e.target.value))}
              disabled={running}
              className="w-full accent-[var(--primary)]"
            />
          </label>
          <label className="flex items-center gap-2 self-end text-sm font-bold">
            <input
              type="checkbox"
              checked={readAnswer}
              onChange={(e) => setReadAnswer(e.target.checked)}
              disabled={running}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Читать ответ вслух после вопроса
          </label>
        </div>

        {questions.length === 0 ? (
          <p className="px-5 py-10 text-center text-[var(--muted-fg)]">Нет вопросов с такими фильтрами.</p>
        ) : (
          <div className="px-5 py-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-widest text-[var(--muted-fg)]">
              <span>
                Вопрос {Math.min(idx + 1, questions.length)} из {questions.length}
              </span>
              <span className="text-[var(--primary)]">{statusText}</span>
            </div>

            {current && (
              <div className="border-2 border-[var(--border)] p-5">
                <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest">
                  <span className="border border-[var(--border)] bg-[var(--muted)] px-2 py-0.5">{current.topic}</span>
                  <span className="border border-[var(--border)] px-2 py-0.5">{current.level}</span>
                  <span className={`border border-[var(--border)] px-2 py-0.5 ${trackMeta(current.track).cls}`}>
                    {trackMeta(current.track).label}
                  </span>
                </div>
                <p className="text-xl font-semibold leading-snug">
                  {lang === 'ru' ? current.question_ru : current.question_en}
                </p>
                {reveal && (
                  <p className="mt-4 border-l-4 border-[var(--primary)] bg-[var(--muted)] p-3 text-sm leading-relaxed">
                    {lang === 'ru' ? current.answer_ru : current.answer_en}
                  </p>
                )}
              </div>
            )}

            {phase === 'wait' && (
              <div className="mt-4">
                <div className="h-3 w-full border-2 border-[var(--border)] bg-[var(--muted)]">
                  <div
                    className="h-full bg-[var(--primary)] transition-all"
                    style={{ width: `${pauseSec ? (countdown / pauseSec) * 100 : 0}%` }}
                  />
                </div>
                <p className="mt-1 text-center text-sm font-bold">Следующий вопрос через {countdown} сек</p>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              {!running && (
                <button type="button" onClick={() => run(phase === 'paused' ? idx : 0)} className={primaryBtn}>
                  {phase === 'idle' ? 'Начать' : phase === 'paused' ? 'Продолжить' : 'Запустить'}
                </button>
              )}
              {running && (
                <button type="button" onClick={stop} className={ghostBtn}>
                  Пауза
                </button>
              )}
              {(phase === 'paused' || phase === 'done') && (
                <button type="button" onClick={() => run(0)} className={ghostBtn}>
                  Сначала
                </button>
              )}
              <button type="button" onClick={() => setReveal((v) => !v)} className={ghostBtn}>
                {reveal ? 'Скрыть ответ' : 'Показать ответ'}
              </button>
              {current && (
                <button
                  type="button"
                  onClick={() => onToggle(current.id, !doneIds.has(current.id))}
                  className={`${accentBtn} ml-auto`}
                >
                  {doneIds.has(current.id) ? 'Снять отметку' : 'Пройдено'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Приложение ─────────────────────────────────────────── */

export default function Page() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [lang, setLang] = useState<Lang>('ru');
  const [track, setTrack] = useState<(typeof TRACKS)[number]['id']>('all');
  const [level, setLevel] = useState<(typeof LEVELS)[number]>('all');
  const [interview, setInterview] = useState(false);

  const speech = useSpeech(lang);

  useEffect(() => {
    const existing = loadSession();
    if (existing) setSession(existing);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([fetchQuestions(session), fetchProgress(session)])
      .then(([qs, ids]) => {
        if (!active) return;
        setQuestions(qs);
        setDoneIds(new Set(ids));
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof AuthError) {
          saveSession(null);
          setSession(null);
          setError('Сессия истекла — войдите заново.');
        } else {
          setError(err instanceof Error ? err.message : 'Ошибка загрузки');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  const filtered = useMemo(
    () =>
      questions.filter(
        (q) => (track === 'all' || q.track === track) && (level === 'all' || q.level === level),
      ),
    [questions, track, level],
  );

  const progressPct = questions.length ? Math.round((doneIds.size / questions.length) * 100) : 0;

  const toggle = async (id: string, done: boolean) => {
    if (!session) return;
    const next = new Set(doneIds);
    if (done) next.add(id);
    else next.delete(id);
    setDoneIds(next);
    try {
      await setProgress(session, id, done);
    } catch {
      /* отметка уже показана локально */
    }
  };

  const handleAuth = (s: Session) => {
    saveSession(s);
    setSession(s);
  };

  const handleSignOut = async () => {
    speech.stop();
    await signOut();
    setSession(null);
    setQuestions([]);
    setDoneIds(new Set());
  };

  if (!ready) {
    return (
      <main className="grid min-h-screen place-items-center bg-[var(--bg)] text-[var(--fg)]">
        <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-[var(--muted-fg)]">
          Загрузка…
        </p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
        <AuthScreen onAuth={handleAuth} />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <header className="border-b-2 border-[var(--border)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center border-2 border-[var(--border)] bg-[var(--primary)] font-display text-lg font-extrabold text-white">
              JS
            </span>
            <span className="font-display text-lg font-extrabold uppercase tracking-tight">Voice Lab</span>
          </div>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden text-[var(--muted-fg)] sm:inline">{session.user.email}</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="border-2 border-[var(--border)] px-3 py-1.5 font-bold uppercase tracking-wide hover:bg-[var(--muted)]"
            >
              Выйти
            </button>
          </div>
        </div>
      </header>

      <section className="border-b-2 border-[var(--border)] bg-[var(--muted)]">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-10 md:grid-cols-[1.4fr_1fr] md:items-end">
          <div>
            <h1 className="text-4xl font-extrabold leading-[0.95] tracking-tight md:text-5xl">
              Твой путь по <span className="text-[var(--accent)]">JavaScript</span> и{' '}
              <span className="text-[var(--primary)]">TypeScript</span>
            </h1>
            <p className="mt-4 max-w-xl text-[var(--muted-fg)]">
              {questions.length} вопросов с озвучкой. Слушай вопрос, отвечай вслух, открывай ответ
              и отмечай пройденное — прогресс сохраняется в твоём аккаунте.
            </p>
          </div>
          <div className="border-2 border-[var(--border)] bg-[var(--card)] p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-bold uppercase tracking-widest">Прогресс</span>
              <span className="font-display text-3xl font-extrabold">{progressPct}%</span>
            </div>
            <div className="mt-3 h-3 w-full border-2 border-[var(--border)] bg-[var(--muted)]">
              <div className="h-full bg-[var(--primary)] transition-all" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="mt-2 text-sm text-[var(--muted-fg)]">
              {doneIds.size} из {questions.length} пройдено
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-widest">Тема</span>
            <div className="flex gap-1">
              {TRACKS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTrack(t.id)}
                  className={`border-2 border-[var(--border)] px-3 py-1 text-sm font-bold ${
                    track === t.id ? 'bg-[var(--accent)] text-white' : 'hover:bg-[var(--muted)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-widest">Уровень</span>
            <div className="flex gap-1">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLevel(l)}
                  className={`border-2 border-[var(--border)] px-3 py-1 text-sm font-bold ${
                    level === l ? 'bg-[var(--primary)] text-white' : 'hover:bg-[var(--muted)]'
                  }`}
                >
                  {l === 'all' ? 'все' : l}
                </button>
              ))}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-widest">Язык</span>
            <div className="flex gap-1">
              {(['ru', 'en'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => { speech.stop(); setLang(l); }}
                  className={`border-2 border-[var(--border)] px-3 py-1 text-sm font-bold uppercase ${
                    lang === l ? 'bg-[var(--fg)] text-[var(--bg)]' : 'hover:bg-[var(--muted)]'
                  }`}
                >
                  {l === 'ru' ? 'Рус' : 'Eng'}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => { speech.stop(); setInterview(true); }}
            className="flex items-center gap-2 border-2 border-[var(--border)] bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase tracking-wide text-white transition-transform hover:-translate-y-0.5"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
            Режим интервью
          </button>
        </div>

        {!speech.supported && (
          <p className="mt-6 border-2 border-[var(--primary)] bg-[var(--muted)] p-3 text-sm">
            Ваш браузер не поддерживает синтез речи — озвучка недоступна, но вопросы и ответы видны.
          </p>
        )}
        {error && (
          <p className="mt-6 border-2 border-[var(--primary)] bg-[var(--muted)] p-3 text-sm">{error}</p>
        )}
        {loading && <p className="mt-6 text-[var(--muted-fg)]">Загружаем вопросы…</p>}

        <div className="mt-6 grid gap-4">
          {filtered.map((q, i) => (
            <QuestionCard
              key={q.id}
              q={q}
              index={i}
              lang={lang}
              done={doneIds.has(q.id)}
              speaking={speech.speakingId === q.id || speech.speakingId === `${q.id}-a`}
              onSpeak={speech.speak}
              onToggle={toggle}
            />
          ))}
          {!loading && filtered.length === 0 && (
            <p className="border-2 border-dashed border-[var(--border)] p-8 text-center text-[var(--muted-fg)]">
              Нет вопросов с такими фильтрами.
            </p>
          )}
        </div>
      </section>

      <footer className="border-t-2 border-[var(--border)]">
        <div className="mx-auto max-w-6xl px-6 py-6 text-sm text-[var(--muted-fg)]">
          JS / TS Voice Lab — озвучка вопросов для подготовки к собеседованиям.
        </div>
      </footer>

      {interview && (
        <InterviewPanel
          questions={filtered}
          lang={lang}
          doneIds={doneIds}
          onToggle={toggle}
          onClose={() => setInterview(false)}
        />
      )}
    </main>
  );
}
