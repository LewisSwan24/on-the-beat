// Saying a line out loud, in the voice this phone already has. Only a voice that lives on the phone is used: some browsers
// offer ones that send the words to a server to be spoken, and nothing said here may leave the phone.

const TAGS = { en: /^en([-_]|$)/i, zh: /^(zh[-_](cn|sg|hans)|zh$|cmn)/i, hant: /^(zh[-_](tw|hk|hant)|yue)/i };

const synth = () => globalThis.speechSynthesis ?? null;

/** A voice of this phone's own for a language of ours, or null. */
export function voiceFor(lang, voices = synth()?.getVoices?.() ?? []) {
  const own = voices.filter((v) => v.localService);
  return own.find((v) => TAGS[lang]?.test(v.lang)) ?? (lang === 'hant' ? own.find((v) => /^zh/i.test(v.lang)) : null) ?? null;
}

/** Calls `then` when the phone has listed its voices, which some do only after a while. Returns how to stop waiting. */
export function whenVoices(then) {
  const s = synth();
  if (!s?.addEventListener) return () => {};
  s.addEventListener('voiceschanged', then);
  return () => s.removeEventListener('voiceschanged', then);
}

/** Says `text`, cutting off whatever was being said. True when there was a voice to say it with. */
export function sayAloud(text, lang) {
  const voice = voiceFor(lang);
  if (!voice) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.95;
  synth().cancel();
  synth().speak(u);
  return true;
}

export const hushAloud = () => synth()?.cancel();
