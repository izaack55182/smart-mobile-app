const TIME_ZONE = "America/Mexico_City";

export function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}$${whole}.${String(abs % 100).padStart(2, "0")}`;
}

function format(date: Date, options: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      timeZone: TIME_ZONE,
      ...options,
    }).format(date);
  } catch {
    return date.toLocaleString("es-MX", options);
  }
}

export function formatDateTime(iso: string): string {
  return format(new Date(iso), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function todayKey(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

export function startOfTodayISO(now = new Date()): string {
  return `${todayKey(now)}T00:00:00-06:00`;
}

export function shiftDateKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDateKey(key: string): string {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDayShort(key: string): string {
  return new Date(`${key}T12:00:00Z`)
    .toLocaleDateString("es-MX", {
      weekday: "short",
      day: "numeric",
      timeZone: "UTC",
    })
    .replace(".", "");
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  const day = format(d, { day: "numeric", month: "short" }).replace(".", "");
  const time = format(d, { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${day} · ${time}`;
}
