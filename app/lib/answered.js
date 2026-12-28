// A question to the venue's team, held against what the team already wrote for everyone (relay/venue-info.js): the lines it
// seems to be about, to read before asking. Worked out on this phone as it is typed; it never stops anyone asking.

const ABOUT = {
  water: /\bwater\b|\bdrink|\bthirst|水|渴/i,
  toilets: /\btoilet|\bbathroom|\brestroom|\bloo\b|\bwashroom|厕所|廁所|洗手间|洗手間|卫生间|衛生間/i,
  access: /\bstep.?free|\bstairs?\b|\blift\b|\belevator|\bramp\b|\bwheelchair|\baccessib|\bdisab|电梯|電梯|轮椅|輪椅|无障碍|無障礙|楼梯|樓梯/i,
  quiet: /\bquiet|\bcalm\b|\bsit\b|\bseat|\btoo loud|安静|安靜|坐|太吵/i,
  aid: /\bfirst.?aid|\bmedic|\bnurse|\bhurt|\bsick\b|\bdizzy|\bplaster|\bband.?aid|急救|受伤|受傷|不舒服|头晕|頭暈/i,
  lost: /\blost\b|\bleft my\b|\bfound (a|an|some)\b|丢|丟|遗失|遺失|捡|撿/i,
  home: /\bhome\b|\btrain|\bbus\b|\bbuses\b|\btaxi|\buber|\bparking|\bferry|回家|火车|火車|公交|公車|地铁|地鐵|停车|停車/i,
};
const QUEUE = {
  bar: /\bbar\b|\bdrinks?\b|\bbeer|吧[台檯]|酒/i,
  toilets: ABOUT.toilets,
  merch: /\bmerch|\bt.?shirt|\bposter\b|\bvinyl|周边|周邊/i,
  cloakroom: /\bcloak|\bcoat.?check|\bcoat\b|\bjacket|衣帽|外套/i,
};

/** { info, waits, handed }: the lines of each that a question of these words is about. `kind` is the reason picked, if any. */
export function answeredBy(text, { info = [], waits = [], handed = [] }, kind = null) {
  const t = String(text ?? '');
  const lost = kind === 'lost' || ABOUT.lost.test(t);
  if (t.trim().length < 2 && !lost) return { info: [], waits: [], handed: [] };
  return {
    info: info.filter((x) => (x.topic === 'lost' ? lost : ABOUT[x.topic]?.test(t))),
    waits: waits.filter((x) => QUEUE[x.place]?.test(t)),
    handed: lost ? handed : [],
  };
}
