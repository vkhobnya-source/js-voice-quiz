// Связь с базой данных: регистрация, вход, обновление сессии, загрузка вопросов и прогресс.

export type Question = {
  id: string;
  track: 'js' | 'ts' | 'playwright' | 'testing' | 'cucumber';
  topic: string;
  level: 'junior' | 'middle' | 'senior';
  question_ru: string;
  question_en: string;
  answer_ru: string;
  answer_en: string;
  sort_order: number;
};

export type Session = {
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  user: { id: string; email?: string };
};

// Ошибка истёкшей сессии — по ней приложение возвращает пользователя на экран входа.
export class AuthError extends Error {}

const SESSION_KEY = 'jsvoicelab.session';

function env() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  };
}

export function isConfigured(): boolean {
  const { url, key } = env();
  return Boolean(url && key);
}

/* ── Сессия ─────────────────────────────────────────────── */

export function loadSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null) {
  if (typeof window === 'undefined') return;
  try {
    if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* хранилище недоступно — просто пропускаем */
  }
}

/* ── Авторизация ────────────────────────────────────────── */

async function authRequest(path: string, body: unknown) {
  const { url, key } = env();
  if (!url || !key) throw new Error('Бэкенд не подключён');
  const res = await fetch(`${url}/auth/v1/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error_description || data?.msg || data?.error || 'Не удалось выполнить вход';
    throw new Error(msg);
  }
  return data;
}

function toSession(data: any): Session {
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    user: data.user,
  };
}

export async function signUp(email: string, password: string): Promise<Session> {
  const data = await authRequest('signup', { email, password });
  if (!data?.access_token) {
    throw new Error('Регистрация принята. Подтвердите email и войдите.');
  }
  const session = toSession(data);
  saveSession(session);
  return session;
}

export async function signIn(email: string, password: string): Promise<Session> {
  const data = await authRequest('token?grant_type=password', { email, password });
  const session = toSession(data);
  saveSession(session);
  return session;
}

export async function signOut() {
  const { url, key } = env();
  const session = loadSession();
  saveSession(null);
  if (!url || !key || !session) return;
  try {
    await fetch(`${url}/auth/v1/logout`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${session.access_token}` },
    });
  } catch {
    /* выход локально уже выполнен */
  }
}

// Обновляет короткоживущий access-токен по refresh-токену и сохраняет новую сессию.
async function refreshSession(session: Session): Promise<boolean> {
  const { url, key } = env();
  if (!url || !key || !session.refresh_token) return false;
  try {
    const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data?.access_token) return false;
    const fresh = toSession(data);
    // Сохраняем обновлённые токены на месте — ссылку держит вызывающий код.
    session.access_token = fresh.access_token;
    session.refresh_token = fresh.refresh_token;
    session.expires_at = fresh.expires_at;
    if (data.user) session.user = data.user;
    saveSession(session);
    return true;
  } catch {
    return false;
  }
}

/* ── Данные ─────────────────────────────────────────────── */

// Запрос к REST с автообновлением сессии и ожиданием «просыпающегося» бэкенда (503).
async function authedFetch(session: Session, path: string, init?: RequestInit): Promise<Response> {
  const { url, key } = env();
  if (!url || !key) throw new Error('Бэкенд не подключён');

  const needsRefresh = session.expires_at != null && Date.now() > session.expires_at - 60_000;
  if (needsRefresh) {
    const ok = await refreshSession(session);
    if (!ok) throw new AuthError('Сессия истекла — войдите снова');
  }

  const call = () =>
    fetch(`${url}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: key,
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });

  let res = await call();

  if (res.status === 401) {
    const ok = await refreshSession(session);
    if (!ok) throw new AuthError('Сессия истекла — войдите снова');
    res = await call();
    if (res.status === 401) throw new AuthError('Сессия истекла — войдите снова');
  }

  if (res.status === 503) {
    await new Promise((r) => setTimeout(r, 3000));
    res = await call();
  }

  return res;
}

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    return data?.message || data?.hint || data?.error || fallback;
  } catch {
    return fallback;
  }
}

export async function fetchQuestions(session: Session): Promise<Question[]> {
  const res = await authedFetch(session, 'questions?select=*&order=sort_order.asc');
  if (!res.ok) throw new Error(await readError(res, 'Не удалось загрузить вопросы'));
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error('Некорректный ответ базы данных');
  return rows as Question[];
}

export async function fetchProgress(session: Session): Promise<string[]> {
  const res = await authedFetch(
    session,
    `progress?select=question_id&user_id=eq.${session.user.id}`,
  );
  if (!res.ok) return [];
  const rows = await res.json().catch(() => []);
  if (!Array.isArray(rows)) return [];
  return rows.map((r: { question_id: string }) => r.question_id);
}

export async function setProgress(session: Session, questionId: string, done: boolean) {
  const res = await authedFetch(session, 'progress', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({
      user_id: session.user.id,
      question_id: questionId,
      done,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) throw new Error(await readError(res, 'Не удалось сохранить прогресс'));
  // Пустой ответ при merge-duplicates не является ошибкой, поэтому не проверяем тело.
}
