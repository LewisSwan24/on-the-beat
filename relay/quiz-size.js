// How big a LET'S GUESS quiz may be: read by the relay (quiz.js) and by the staff page, which cannot load quiz.js itself
// (it hashes with Node).

export const QUIZ_MAX = 20;          // questions a show may carry
export const QUIZ_DEAL = 5;          // of them, the ones each person is asked
export const QUIZ_WRITTEN_MIN = 3;   // the fewest a venue's staff may put on the phones
export const Q_MAX = 140;
export const OPTION_MAX = 60;
export const FACT_MAX = 140;
