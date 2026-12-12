/* 两个 IIFE 共用的随机工具 */
const rndUtil = {
  unit: n => Math.random() * n,
  between: (a, b) => a + Math.random() * (b - a),
  int: (a, b) => Math.round(a + Math.random() * (b - a)),
  pick: a => a[(Math.random() * a.length) | 0],
  clamp: (v, a, b) => Math.max(a, Math.min(b, v))
};
