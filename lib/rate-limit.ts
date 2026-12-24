import { createHash } from "crypto";

/**
 * محدّد معدّل الطلبات (Rate Limiter) في الذاكرة — يعمل على خادم Node واحد.
 * يخزّن أوقات المحاولات الفاشلة لكل مفتاح داخل globalThis حتى تشترك فيه
 * مسارات الـ API وإجراءات الخادم (Server Actions) في نفس العملية.
 * للإنتاج متعدد الخوادم يُستبدل التخزين بـ Redis.
 */

type Bucket = {
  hits: number[];
  windowMs: number;
  limit: number;
  blockedUntil: number;
};

type RateLimitStore = {
  buckets: Map<string, Bucket>;
  calls: number;
};

const globalStore = globalThis as unknown as { __madrasatiRateLimit?: RateLimitStore };

function getStore(): RateLimitStore {
  if (!globalStore.__madrasatiRateLimit) {
    globalStore.__madrasatiRateLimit = { buckets: new Map(), calls: 0 };
  }
  return globalStore.__madrasatiRateLimit;
}

function pruneBucket(bucket: Bucket, now: number) {
  if (bucket.hits.length && now - bucket.hits[0] >= bucket.windowMs) {
    bucket.hits = bucket.hits.filter((t) => now - t < bucket.windowMs);
  }
  if (bucket.blockedUntil && bucket.blockedUntil <= now) {
    bucket.blockedUntil = 0;
  }
}

function sweep(store: RateLimitStore, now: number) {
  for (const [key, bucket] of store.buckets) {
    pruneBucket(bucket, now);
    if (bucket.hits.length === 0 && bucket.blockedUntil <= now) {
      store.buckets.delete(key);
    }
  }
}

function getBucket(key: string, limit: number, windowMs: number, now: number) {
  const store = getStore();
  store.calls += 1;
  if (store.calls % 250 === 0 || store.buckets.size > 5000) {
    sweep(store, now);
  }
  let bucket = store.buckets.get(key);
  if (!bucket) {
    bucket = { hits: [], windowMs, limit, blockedUntil: 0 };
    store.buckets.set(key, bucket);
  }
  bucket.windowMs = windowMs;
  bucket.limit = limit;
  pruneBucket(bucket, now);
  return bucket;
}

export type RateLimitOptions = { limit: number; windowMs: number };

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
};

/** يتحقق مما إذا كان المفتاح مسموحاً دون تسجيل محاولة جديدة. */
export function checkRateLimit(key: string, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const bucket = getBucket(key, opts.limit, opts.windowMs, now);

  if (bucket.blockedUntil > now) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((bucket.blockedUntil - now) / 1000)),
    };
  }
  if (bucket.hits.length >= opts.limit) {
    const until = bucket.hits[0] + opts.windowMs;
    bucket.blockedUntil = until;
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((until - now) / 1000)),
    };
  }
  return { allowed: true, remaining: Math.max(0, opts.limit - bucket.hits.length), retryAfterSec: 0 };
}

/** يسجّل محاولة (فاشلة) جديدة على المفتاح. */
export function recordRateLimitHit(key: string, opts: RateLimitOptions): void {
  const now = Date.now();
  const bucket = getBucket(key, opts.limit, opts.windowMs, now);
  bucket.hits.push(now);
  if (bucket.hits.length >= opts.limit) {
    bucket.blockedUntil = bucket.hits[0] + opts.windowMs;
  }
}

/** يصفّر عدّاد مفتاح معيّن (مثلاً بعد نجاح تسجيل الدخول). */
export function resetRateLimit(key: string): void {
  getStore().buckets.delete(key);
}

export function formatRetryAfter(seconds: number): string {
  if (seconds >= 60) {
    const minutes = Math.ceil(seconds / 60);
    return minutes === 1 ? "دقيقة واحدة" : minutes === 2 ? "دقيقتين" : `${minutes} دقيقة`;
  }
  return seconds <= 1 ? "ثانية واحدة" : `${seconds} ثانية`;
}

/** يستخرج عنوان IP للعميل من ترويسات الطلب بشكل آمن. */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const realIp = headers.get("x-real-ip");
  const raw = (forwarded ? forwarded.split(",")[0] : realIp) ?? "";
  const ip = raw.trim();
  if (ip && ip.length <= 45 && /^[0-9a-fA-F:.]+$/.test(ip)) return ip;
  return "local";
}

// ───────────────────────── سياسات تسجيل الدخول ─────────────────────────

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_IP_EMAIL_LIMIT = 8; // محاولات فاشلة لنفس الحساب من نفس العنوان
const LOGIN_IP_LIMIT = 40; // إجمالي المحاولات الفاشلة من نفس العنوان
const LOGIN_ACCOUNT_LIMIT = 20; // إجمالي المحاولات الفاشلة لنفس الحساب من كل العناوين

function accountHash(email: string) {
  return createHash("sha256").update(email).digest("hex").slice(0, 20);
}

function loginKeys(ip: string, email: string) {
  const account = accountHash(email);
  return {
    ipEmail: `login:ip-email:${ip}:${account}`,
    ip: `login:ip:${ip}`,
    account: `login:account:${account}`,
  };
}

export function checkLoginAllowed(ip: string, email: string): RateLimitResult {
  const keys = loginKeys(ip, email);
  const checks = [
    checkRateLimit(keys.ipEmail, { limit: LOGIN_IP_EMAIL_LIMIT, windowMs: LOGIN_WINDOW_MS }),
    checkRateLimit(keys.ip, { limit: LOGIN_IP_LIMIT, windowMs: LOGIN_WINDOW_MS }),
    checkRateLimit(keys.account, { limit: LOGIN_ACCOUNT_LIMIT, windowMs: LOGIN_WINDOW_MS }),
  ];
  const blocked = checks.filter((c) => !c.allowed);
  if (blocked.length > 0) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(...blocked.map((c) => c.retryAfterSec)),
    };
  }
  return {
    allowed: true,
    remaining: Math.min(...checks.map((c) => c.remaining)),
    retryAfterSec: 0,
  };
}

export function recordLoginFailure(ip: string, email: string): void {
  const keys = loginKeys(ip, email);
  recordRateLimitHit(keys.ipEmail, { limit: LOGIN_IP_EMAIL_LIMIT, windowMs: LOGIN_WINDOW_MS });
  recordRateLimitHit(keys.ip, { limit: LOGIN_IP_LIMIT, windowMs: LOGIN_WINDOW_MS });
  recordRateLimitHit(keys.account, { limit: LOGIN_ACCOUNT_LIMIT, windowMs: LOGIN_WINDOW_MS });
}

export function clearLoginFailures(ip: string, email: string): void {
  resetRateLimit(loginKeys(ip, email).ipEmail);
}

// ───────────────────────── سياسة تسجيل مدرسة جديدة ─────────────────────────

const REGISTER_WINDOW_MS = 60 * 60 * 1000;
const REGISTER_IP_LIMIT = 5;

export function checkRegisterAllowed(ip: string): RateLimitResult {
  return checkRateLimit(`register:ip:${ip}`, { limit: REGISTER_IP_LIMIT, windowMs: REGISTER_WINDOW_MS });
}

export function recordRegisterAttempt(ip: string): void {
  recordRateLimitHit(`register:ip:${ip}`, { limit: REGISTER_IP_LIMIT, windowMs: REGISTER_WINDOW_MS });
}
