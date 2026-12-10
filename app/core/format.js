const TOKENS = /YYYY|MMMM|dddd|MMM|ddd|YY|MM|DD|HH|hh|mm|ss|M|D|A/g;
const cache = new Map();
function formatter(locale, options) {
  const key = locale + JSON.stringify(options);
  if (!cache.has(key)) {
    if (cache.size > 24) cache.delete(cache.keys().next().value);
    cache.set(key, new Intl.DateTimeFormat(locale, options));
  }
  return cache.get(key);
}
export const PRESETS = {
  zh: ["zh-CN", "YYYY年MM月DD日"],
  iso: ["zh-CN", "YYYY-MM-DD"],
  dots: ["zh-CN", "YYYY.MM.DD"],
  weekday: ["zh-CN", "M月D日 dddd"],
  english: ["en-US", "MMM DD, YYYY"],
  compact: ["en-US", "YYYY.MM.DD ddd"],
  japanese: ["ja-JP", "YYYY年M月D日 dddd"],
};
export function validPattern(pattern) {
  return (
    typeof pattern === "string" &&
    pattern.length > 0 &&
    pattern.length <= 100 &&
    !/[<>{}\[\]`\\]/.test(pattern) &&
    !/[A-Za-z]/.test(pattern.replace(TOKENS, ""))
  );
}
export function datePattern(config) {
  if (config.preset === "custom")
    return validPattern(config.pattern) ? config.pattern : "YYYY-MM-DD";
  if (config.preset === "builder") {
    const fields = {
      y: config.year ? "YYYY" : "",
      m: config.month ? "MM" : "",
      d: "DD",
    };
    return (
      [...config.order]
        .map((x) => fields[x] || "")
        .filter(Boolean)
        .join(config.separator) + (config.weekday ? " dddd" : "")
    );
  }
  return PRESETS[config.preset]?.[1] || "YYYY年MM月DD日 dddd";
}
export function formatDate(now, config) {
  const locale = config.locale || PRESETS[config.preset]?.[0] || "zh-CN";
  const p = (n) => String(n).padStart(2, "0");
  const values = {
    YYYY: String(now.getFullYear()),
    YY: p(now.getFullYear() % 100),
    MM: p(now.getMonth() + 1),
    M: String(now.getMonth() + 1),
    DD: p(now.getDate()),
    D: String(now.getDate()),
    MMM: formatter(locale, { month: "short" }).format(now),
    MMMM: formatter(locale, { month: "long" }).format(now),
    ddd: formatter(locale, { weekday: "short" }).format(now),
    dddd: formatter(locale, { weekday: "long" }).format(now),
    HH: p(now.getHours()),
    hh: p(now.getHours() % 12 || 12),
    mm: p(now.getMinutes()),
    ss: p(now.getSeconds()),
    A: now.getHours() < 12 ? "AM" : "PM",
  };
  const result = datePattern(config).replace(TOKENS, (token) => values[token]);
  return config.uppercase ? result.toLocaleUpperCase(locale) : result;
}
export function formatTime(now, { seconds = true, timeFormat = "24" } = {}) {
  const hour = now.getHours(),
    is12 = timeFormat === "12";
  return (
    `${String(is12 ? hour % 12 || 12 : hour).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` +
    (seconds ? `:${String(now.getSeconds()).padStart(2, "0")}` : "") +
    (is12 ? (hour < 12 ? " AM" : " PM") : "")
  );
}
