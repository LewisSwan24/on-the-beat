// What the phone buzzes for, each its own rhythm, so that a phone in a pocket says which it was without being looked at.
// Milliseconds on, off, on. The more it matters the longer it is; the everyday ones are a single short one.

export const BUZZ = {
  news: [60],
  wave: [90],
  match: [60, 60, 200],
  found: [70, 50, 70, 50, 70],
  due: [200, 90, 200],
  friend: [60, 50, 60, 50, 200],
  help: [260, 90, 70],
  loud: [400, 150, 400, 150, 400],
};
