// Dances on the floor that did not load, by their address: how often each has failed, below zero while it is asked for again.

export const lose = (x, ref) => ({ ...x, [ref]: Math.abs(x[ref] ?? 0) + 1 });
export const load = (x, ref) => ({ ...x, [ref]: -Math.abs(x[ref] ?? 0) });
export const failed = (x, ref) => x[ref] > 0;
/** Whether a tap opens it: not on the first failure, which asks for it again. One this phone may never play opens from the second: there is somebody behind it. */
export const opens = (x, ref) => !failed(x, ref) || x[ref] > 1;
