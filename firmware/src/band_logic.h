// ON THE BEAT — the wristband's own logic, with no hardware in it.
//
// main.cpp is only the hardware round this file: the screen, the two
// buttons, Wi-Fi and the socket. Everything that decides something is here,
// in plain C++17, so it builds on a laptop as well as on the wristband.
// tests/firmware.test.js compiles it with the host's own compiler and holds it
// against the real relay: the frames it sends are frames the relay takes, and
// every frame the relay sends is read back the way the relay meant it.
//
// Its Wrist is the same machine as the stand-in at /band (app/lib/wrist.js),
// on the same named timings, and both are run against one table of cases
// (tests/fixtures/wrist-cases.json).
//
// What it shows is never decided here. The relay decides that, in
// relay/band.js, from the same view its person's phone is sent; this only
// draws it, and goes dark when it can no longer trust what it was told.

#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <functional>
#include <memory>
#include <string>
#include <vector>

#include "beat_logic.h"

namespace otb {

constexpr uint32_t WAKE_MS = 6000;            // a KEY1 press shows the face this long
constexpr uint32_t HOLD_MS = 1500;            // held this long: NOT NOW on KEY1, "send now" on KEY2
constexpr uint32_t BAR_MS = 300;              // a KEY1 hold shows KEEP HOLDING from here
constexpr uint32_t CHOOSE_MS = 6000;          // longest wait for the next KEY2 press before a choice is dropped
constexpr uint32_t COMMIT_MS = 3000;          // after the last KEY2 step, the choice is sent (not from NOT NOW)
constexpr uint32_t CONFIRM_MS = 10000;        // longest wait for the relay to show a sent choice
constexpr uint32_t RESULT_MS = 3000;          // SET / NOT SENT / CHANGED stays on the face this long
constexpr uint32_t PING_EVERY_MS = 2000;      // ask the relay this often...
constexpr uint32_t DEAF_MS = 6000;            // ...and take this much silence as a dead socket
constexpr uint32_t RETRY_MS = 1500;           // between tries to reach the relay
constexpr uint32_t STALE_MS = 10000;          // out of reach this long, what the relay last said is not shown
constexpr uint32_t QUIET_CONFIRM_MS = 3000;   // NOT NOW from the wrist stays dark at least until the relay answers, or this long
constexpr uint32_t BLINK_MS = 500;            // a meeting that calls blinks: its face this long, then off this long
constexpr uint32_t HINT_MS = 3000;            // a press on the letters or the check says PAIR ON YOUR PHONE this long
constexpr uint32_t PAIR_AWAKE_MS = 120000;    // new letters, or the waiting face, stay lit this long; so does a press on them
constexpr uint32_t BATTERY_EVERY_MS = 30000;  // at most one battery report this often
constexpr uint32_t BATTERY_DRIFT_MS = 300000; // a one-point change is only worth a report after this long
constexpr uint32_t REJOIN_MS = 15000;         // without Wi-Fi this long, the radio is asked to join again
constexpr const char* WS_PATH = "/api/ws";

constexpr uint8_t LIGHT_FULL = 255;   // a card, from across a dark room
constexpr uint8_t LIGHT_DIM = 128;    // the relay says the battery is low: half, as the canvas has it
constexpr uint8_t LIGHT_PAIR = 160;   // bright enough to scan, not so bright the camera blooms
constexpr uint8_t LIGHT_AWAKE = 110;  // a woken face, and every face read up close
constexpr uint8_t LIGHT_OFF = 0;

// ---------- what the wrist plays ----------
//
// The same tables as app/lib/wrist.js SOUNDS and FLASHES; tests/firmware.test.js
// holds them equal. A sound is segments of a 50% square, noise or a rest, chosen
// by ear on the band (docs/superpowers/specs/2026-10-12-band-sounds-8bit-design.md),
// at the buzzer's pitch: a speaker plays them an octave down.

enum class Wave : uint8_t { SQUARE, NOISE, REST };
// FLAT holds a; LINE runs a to b; DECAY starts at a and halves every b ms. Volumes are Q15: 1.0 is 32767.
enum class Env : uint8_t { FLAT, LINE, DECAY };

struct Segment {
  Wave wave;
  uint16_t hz0, hz1, ms;  // a slide when hz0 and hz1 differ; for noise, how often its level steps
  Env env;
  uint16_t a, b;
};
struct Sound {
  const char* name;
  const Segment* segments;
  size_t count;
};

namespace detail {
// F7 A7 C8 is the motif, "on-the-BEAT"; D8 tops it. The buzzer is loud from about 2.8 to 4.7 kHz.
constexpr uint16_t HZ_F7 = 2794, HZ_A7 = 3520, HZ_C8 = 4186, HZ_D8 = 4699;
constexpr uint16_t FULL = 32767;
constexpr Segment note(uint16_t hz, uint16_t ms) { return {Wave::SQUARE, hz, hz, ms, Env::FLAT, FULL, 0}; }
constexpr Segment slide(uint16_t hz0, uint16_t hz1, uint16_t ms) { return {Wave::SQUARE, hz0, hz1, ms, Env::FLAT, FULL, 0}; }
constexpr Segment fade(uint16_t hz, uint16_t ms, uint16_t v0, uint16_t v1) { return {Wave::SQUARE, hz, hz, ms, Env::LINE, v0, v1}; }
constexpr Segment struck(uint16_t hz, uint16_t ms, uint16_t v0, uint16_t h) { return {Wave::SQUARE, hz, hz, ms, Env::DECAY, v0, h}; }
constexpr Segment noise(uint16_t rate, uint16_t ms, uint16_t v0, uint16_t v1) { return {Wave::NOISE, rate, rate, ms, Env::LINE, v0, v1}; }
constexpr Segment rest(uint16_t ms) { return {Wave::REST, 0, 0, ms, Env::FLAT, 0, 0}; }

constexpr Segment TICK[] = {struck(HZ_F7, 60, FULL, 14)};
constexpr Segment DOUBLE[] = {struck(HZ_F7, 60, FULL, 14), rest(40), struck(HZ_A7, 60, FULL, 14)};
constexpr Segment DOWN[] = {fade(HZ_C8, 90, FULL, 19660), fade(HZ_A7, 90, 19660, 11468), struck(HZ_F7, 240, 11468, 58)};
constexpr Segment UP[] = {note(HZ_F7, 70), fade(HZ_C8, 140, FULL, 9830)};
constexpr Segment FALL[] = {note(HZ_C8, 90), fade(HZ_A7, 180, FULL, 9830)};
constexpr Segment LOW_TONE[] = {slide(HZ_A7, 1400, 250), noise(3000, 50, FULL, 3277)};  // not LOW: Arduino.h makes LOW a macro
constexpr Segment ASK[] = {note(HZ_F7, 80), rest(60), note(HZ_C8, 110), slide(HZ_C8, HZ_D8, 60)};
constexpr Segment JINGLE[] = {note(HZ_F7, 25), note(HZ_A7, 25), note(HZ_C8, 25), note(HZ_F7, 25), note(HZ_A7, 25),
                              note(HZ_C8, 25), note(HZ_F7, 25), note(HZ_A7, 25), note(HZ_C8, 25), fade(HZ_C8, 200, FULL, 6553)};
constexpr Segment WARN[] = {note(HZ_A7, 50), rest(30), note(HZ_A7, 50), rest(30), note(HZ_A7, 50), rest(120),
                            note(HZ_A7, 50), rest(30), note(HZ_A7, 50), rest(30), note(HZ_A7, 50)};
constexpr Segment HELLO[] = {slide(HZ_F7, HZ_A7, 60), rest(30), note(HZ_A7, 90)};
constexpr Segment FOUND[] = {note(HZ_F7, 50), note(HZ_A7, 50), note(HZ_C8, 50), fade(HZ_D8, 180, FULL, 9830)};
constexpr Segment CALLEDIT[] = {note(HZ_F7, 45), note(HZ_A7, 45), note(HZ_C8, 45), rest(30),
                                note(HZ_F7, 45), note(HZ_A7, 45), note(HZ_C8, 45), fade(HZ_D8, 240, FULL, 9830)};
constexpr Segment WAVING[] = {slide(HZ_F7, HZ_D8, 120)};
constexpr Segment CLINK[] = {noise(9000, 6, FULL, 16384), struck(HZ_C8, 260, FULL, 90)};
constexpr Segment RIGHT[] = {note(HZ_A7, 50), note(HZ_C8, 50), fade(HZ_D8, 160, FULL, 9830)};
constexpr Segment WRONG[] = {note(HZ_A7, 70), rest(30), fade(HZ_F7, 220, 19660, 3277)};
constexpr Segment NEWS[] = {note(HZ_A7, 60), rest(40), note(HZ_C8, 60), rest(40), fade(HZ_A7, 160, FULL, 9830)};
template <size_t N>
constexpr Sound sound(const char* name, const Segment (&segments)[N]) { return {name, segments, N}; }
}  // namespace detail

constexpr Sound SOUNDS[] = {
    detail::sound("tick", detail::TICK),     detail::sound("double", detail::DOUBLE), detail::sound("down", detail::DOWN),
    detail::sound("up", detail::UP),         detail::sound("fall", detail::FALL),     detail::sound("low", detail::LOW_TONE),
    detail::sound("ask", detail::ASK),       detail::sound("jingle", detail::JINGLE), detail::sound("warn", detail::WARN),
    detail::sound("hello", detail::HELLO),   detail::sound("found", detail::FOUND),   detail::sound("calledit", detail::CALLEDIT),
    detail::sound("waving", detail::WAVING), detail::sound("clink", detail::CLINK),   detail::sound("right", detail::RIGHT),
    detail::sound("wrong", detail::WRONG),   detail::sound("news", detail::NEWS),
};

inline const Sound* soundFor(const std::string& name) {
  for (const Sound& s : SOUNDS)
    if (name == s.name) return &s;
  return nullptr;
}

// A sound is played as one buffer of samples, so painting the face, which holds
// the loop for tens of milliseconds, cannot bend a tune's rhythm.

constexpr uint32_t SOUND_RATE = 16000;          // samples a second
constexpr uint32_t PER_MS = SOUND_RATE / 1000;  // samples a millisecond
// Silence before every sound: a short sound that starts the speaker cold lost its start (heard on the band).
constexpr uint32_t LEAD_IN_MS = 40;

// The band's compiler takes C++11, where a constexpr function is one return
// statement: so these sums recurse rather than loop.

/** How long `count` segments last, in ms. */
constexpr uint32_t segmentsMs(const Segment* segments, size_t count) {
  return count ? segments->ms + segmentsMs(segments + 1, count - 1) : 0;
}

/** A sound's length in ms, its lead-in included; none, 0. app/lib/wrist.js soundMs(). */
inline uint32_t soundMs(const char* name) {
  const Sound* s = name ? soundFor(name) : nullptr;
  return s ? LEAD_IN_MS + segmentsMs(s->segments, s->count) : 0;
}

constexpr uint32_t longerOf(uint32_t a, uint32_t b) { return a > b ? a : b; }

/** The longest sound in the table from the i-th on, lead-in included, in ms: from 0, what one buffer must hold. */
constexpr uint32_t longestSoundMs(size_t i = 0) {
  return i == sizeof(SOUNDS) / sizeof(SOUNDS[0])
             ? 0
             : longerOf(LEAD_IN_MS + segmentsMs(SOUNDS[i].segments, SOUNDS[i].count), longestSoundMs(i + 1));
}

constexpr size_t SOUND_SAMPLES = longestSoundMs() * PER_MS;  // one buffer

/** The pitch `i` samples into a segment of `n`: the table's on a buzzer, an octave down on a speaker. */
inline int64_t pitchAt(const Segment& g, int64_t i, int64_t n, bool buzzer) {
  const int64_t from = buzzer ? g.hz0 : g.hz0 >> 1, to = buzzer ? g.hz1 : g.hz1 >> 1;
  return from + (to - from) * i / n;  // truncated toward zero, as Math.trunc: a downward slide agrees
}

/** The volume, 0 to 32767, `i` samples into a segment of `n`. A decay halves every b ms, straight between halvings. */
inline int64_t volumeAt(const Segment& g, int64_t i, int64_t n) {
  if (g.env == Env::FLAT) return g.a;
  if (g.env == Env::LINE) return g.a + (int64_t(g.b) - g.a) * i / n;
  const int64_t len = int64_t(g.b) * PER_MS, q = i / len;
  const int64_t hi = q < 16 ? g.a >> q : 0, lo = q < 15 ? g.a >> (q + 1) : 0;
  return hi - (hi - lo) * (i % len) / len;
}

/** One step of the noise's 16-bit LFSR, taps 0, 2, 3 and 5. */
inline uint16_t lfsrStep(uint16_t l) {
  return static_cast<uint16_t>((l >> 1) | (((l ^ (l >> 2) ^ (l >> 3) ^ (l >> 5)) & 1u) << 15));
}

/**
 * A sound as 8 bits unsigned at SOUND_RATE, as M5.Speaker.playRaw() takes it:
 * 128 is silence. The lead-in first, then each segment: a square's phase and
 * the noise's run on across segments, so a slide joins its next note without
 * a click. Integers only, so app/lib/sound.js renderSound() makes the same
 * bytes. On a `buzzer`, the table's pitches; otherwise an octave down. Writes
 * at most `cap` samples; returns how many.
 */
inline size_t render(const std::string& name, uint8_t* out, size_t cap, bool buzzer = false) {
  const Sound* s = soundFor(name);
  if (!s) return 0;
  size_t n = 0;
  for (size_t i = 0; i < LEAD_IN_MS * PER_MS && n < cap; ++i) out[n++] = 128;
  uint32_t phase = 0, noise = 0;
  uint16_t lfsr = 0xACE1;
  for (size_t k = 0; k < s->count; ++k) {
    const Segment& g = s->segments[k];
    const int64_t len = int64_t(g.ms) * PER_MS;
    for (int64_t i = 0; i < len && n < cap; ++i) {
      if (g.wave == Wave::REST) {
        out[n++] = 128;
        continue;
      }
      const uint32_t step = static_cast<uint32_t>((uint64_t(pitchAt(g, i, len, buzzer)) << 32) / SOUND_RATE);
      int64_t level;
      if (g.wave == Wave::SQUARE) {
        level = phase < 0x80000000u ? 1 : -1;
        phase += step;
      } else {
        const uint32_t was = noise;
        noise += step;
        if (noise < was) lfsr = lfsrStep(lfsr);
        level = (lfsr & 1) ? 1 : -1;
      }
      out[n++] = static_cast<uint8_t>(128 + level * volumeAt(g, i, len) * 127 / 32767);
    }
  }
  return n;
}

/** A flash: its colour, then count × on / off ms. "card" is the card chosen, or the meeting's for found; white for none. */
struct Flash {
  const char* name;
  const char* colour;
  uint8_t count;
  uint16_t on, off;
};

constexpr Flash FLASHES[] = {
    {"set", "card", 2, 150, 100},       {"changed", "red", 3, 120, 90}, {"notsent", "orange", 2, 350, 250},
    {"warn", "orange", 2, 350, 250},    {"check", "white", 2, 150, 100},   {"wave", "hi", 3, 500, 500},
    {"found", "card", 3, 200, 150},     {"calledit", "song", 3, 200, 150},  {"right", "guess", 2, 150, 100},
    {"wrong", "white", 1, 250, 100},    {"finish", "finish", 2, 150, 100},
    {"news", "white", 3, 200, 200},
};

inline const Flash* flashFor(const std::string& name) {
  for (const Flash& f : FLASHES)
    if (name == f.name) return &f;
  return nullptr;
}

inline uint32_t flashMs(const Flash* f) { return f ? uint32_t(f->count) * (f->on + f->off) : 0; }

// ---------- colour ----------

struct Rgb {
  uint8_t r, g, b;
  bool operator==(const Rgb& o) const { return r == o.r && g == o.g && b == o.b; }
};

/**
 * A card (relay/cards.js CARDS, in the same order): what is armed, the
 * canvas's hue — the light colour and the deeper one it falls to — and the
 * words the band shows for it, as relay/band.js bandShow() sends them. SIDE
 * steps through them in this order, then off.
 */
struct Hue {
  const char* id;
  Rgb c;
  Rgb g;
  const char* words;
};

constexpr Hue CARDS[] = {
  {"hi", {0x4E, 0xD7, 0xF1}, {0x0C, 0x9D, 0xE2}, "HI :)"},
  {"song", {0xF2, 0xD6, 0x5E}, {0xC7, 0x9A, 0x1E}, "FIRST SONG?"},
  {"dance", {0xDA, 0x8C, 0xF2}, {0xA9, 0x3F, 0xD9}, "LET'S DANCE!"},
  {"guess", {0xFF, 0x9F, 0x4A}, {0xE0, 0x6A, 0x12}, "LET'S GUESS!"},
};
constexpr size_t CARD_COUNT = sizeof(CARDS) / sizeof(CARDS[0]);

constexpr Rgb INK = {0x04, 0x14, 0x18};     // words on a lit face
constexpr Rgb TEXT_2 = {0x9A, 0x99, 0xA4};  // words on a dark one

// A flash's own colours (app/lib/wrist.js FLASH_COLOURS). Red is the phone's
// --stop. Orange is not its --warn, which on this screen reads as FIRST SONG's yellow.
constexpr Rgb RED = {0xFF, 0x6B, 0x6B};
constexpr Rgb ORANGE = {0xFF, 0x8A, 0x00};
// LET'S FINISH's light colour (app/copy.js HUE.finish): not a card, so never in CARDS or the chooser's order.
constexpr Rgb GREEN = {0x7C, 0xF0, 0xA8};

/** A field that is one flat colour, or nullptr: black, white and the cards' glow are drawn another way. */
inline const Rgb* plainField(const std::string& field) {
  if (field == "red") return &RED;
  if (field == "orange") return &ORANGE;
  if (field == "finish") return &GREEN;
  return nullptr;
}

inline const Hue* hueFor(const std::string& intent) {
  for (const Hue& h : CARDS)
    if (intent == h.id) return &h;
  return nullptr;
}

/** The screen's own colour format: five bits of red, six of green, five of blue. */
inline uint16_t rgb565(Rgb c) {
  return static_cast<uint16_t>(((c.r & 0xF8) << 8) | ((c.g & 0xFC) << 3) | (c.b >> 3));
}

inline Rgb mix(Rgb a, Rgb b, float t) {
  auto one = [t](uint8_t x, uint8_t y) { return static_cast<uint8_t>(std::lround(x + (y - x) * t)); };
  return {one(a.r, b.r), one(a.g, b.g), one(a.b, b.b)};
}

/**
 * The canvas's radial-gradient(120% 90% at 50% 38%, c 0%, g 100%) at pixel
 * (x, y) of a w x h face: brightest a little above the middle, falling to the
 * deeper hue at the edges.
 */
inline Rgb glow(const Hue& hue, int x, int y, int w, int h) {
  const float dx = (x + 0.5f - 0.5f * w) / (1.2f * w);
  const float dy = (y + 0.5f - 0.38f * h) / (0.9f * h);
  const float t = std::sqrt(dx * dx + dy * dy);
  return mix(hue.c, hue.g, t > 1.0f ? 1.0f : t);
}

// ---------- what the relay says to show ----------

/** One `show` from the relay: relay/band.js bandShow(), as it was sent. */
struct Show {
  std::string kind = "off";  // pairing | check | waiting | test | hi | song | dance | meet | finish | off
  std::string intent, big, small, code;
  bool dim = false;
  bool quiet = false;
  bool away = false;      // paired, but its person is not in a room
  bool hasArmed = false;  // a show about the person says what is armed, even when that is nothing
  std::string armed;      // hi | song | dance, or empty for none
  int64_t rev = 0;        // the state it was made from: a choice names it back as its basis
  std::string closed;     // the cards the venue closed tonight, as the relay lists them ("song,dance"); empty for none
  std::string was;        // in NOT NOW, the card one SIDE hold comes back to (N3); empty for none
  std::string finish;     // the meeting LET'S FINISH may ask about, two digits; empty for none
  std::string way;        // the meeting COMING may say this person is on the way to, two digits; empty for none
  bool here = false;      // that was said, so what is offered next is HERE: at the spot, and waiting
  bool help = false;      // the venue has a team that may be asked to come: HELP is in the chooser
  std::string number;     // on the asked face (kind finish): the meeting the other person asked to finish
  std::string next;       // what comes next tonight, said on a woken face ("BREAK 20:45"); empty for none
  bool operator==(const Show& o) const {
    return kind == o.kind && intent == o.intent && big == o.big && small == o.small && code == o.code &&
           dim == o.dim && quiet == o.quiet && away == o.away && hasArmed == o.hasArmed && armed == o.armed &&
           rev == o.rev && closed == o.closed && was == o.was && finish == o.finish && number == o.number &&
           way == o.way && here == o.here && help == o.help && next == o.next;
  }
  bool operator!=(const Show& o) const { return !(*this == o); }
};

/** A face in one of the card colours, as the stand-in's BandFace decides it. */
inline bool lit(const Show& s) {
  return hueFor(s.intent) && (s.kind == "meet" || hueFor(s.kind));
}

// ---------- UTF-8 ----------

/** One code point from UTF-8 at `i`, and how many bytes it took. A bad byte is U+FFFD, one byte at a time. */
inline size_t decodeUtf8(const std::string& s, size_t i, uint32_t& cp) {
  const unsigned char c = static_cast<unsigned char>(s[i]);
  size_t n;
  uint32_t least;
  if (c < 0x80) { cp = c; return 1; }
  if ((c & 0xE0) == 0xC0) { n = 2; cp = c & 0x1F; least = 0x80; }
  else if ((c & 0xF0) == 0xE0) { n = 3; cp = c & 0x0F; least = 0x800; }
  else if ((c & 0xF8) == 0xF0) { n = 4; cp = c & 0x07; least = 0x10000; }
  else { cp = 0xFFFD; return 1; }
  if (i + n > s.size()) { cp = 0xFFFD; return 1; }
  for (size_t k = 1; k < n; ++k) {
    const unsigned char d = static_cast<unsigned char>(s[i + k]);
    if ((d & 0xC0) != 0x80) { cp = 0xFFFD; return 1; }
    cp = (cp << 6) | (d & 0x3F);
  }
  if (cp < least || cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) { cp = 0xFFFD; return 1; }
  return n;
}

inline void encodeUtf8(std::string& out, uint32_t cp) {
  if (cp < 0x80) {
    out += static_cast<char>(cp);
  } else if (cp < 0x800) {
    out += static_cast<char>(0xC0 | (cp >> 6));
    out += static_cast<char>(0x80 | (cp & 0x3F));
  } else if (cp < 0x10000) {
    out += static_cast<char>(0xE0 | (cp >> 12));
    out += static_cast<char>(0x80 | ((cp >> 6) & 0x3F));
    out += static_cast<char>(0x80 | (cp & 0x3F));
  } else {
    out += static_cast<char>(0xF0 | (cp >> 18));
    out += static_cast<char>(0x80 | ((cp >> 12) & 0x3F));
    out += static_cast<char>(0x80 | ((cp >> 6) & 0x3F));
    out += static_cast<char>(0x80 | (cp & 0x3F));
  }
}

// ---------- reading a frame ----------
//
// The relay's frames are small and flat, so this reads just enough JSON for
// them rather than carrying a library: objects, strings with every escape,
// and anything else skipped. It never reads past the text it was given, and
// nesting deeper than any frame the relay sends is refused, not recursed.

namespace json {

class Reader {
 public:
  explicit Reader(const std::string& text) : s_(text) {}

  size_t at() const { return i_; }

  void space() {
    while (i_ < s_.size() && (s_[i_] == ' ' || s_[i_] == '\t' || s_[i_] == '\n' || s_[i_] == '\r')) ++i_;
  }

  bool peek(char c) {
    space();
    return i_ < s_.size() && s_[i_] == c;
  }

  bool eat(char c) {
    if (!peek(c)) return false;
    ++i_;
    return true;
  }

  /** A string, into `out` if given, up to `cap` bytes of it kept. */
  bool string(std::string* out, size_t cap = 256) {
    if (!eat('"')) return false;
    while (i_ < s_.size()) {
      const unsigned char c = static_cast<unsigned char>(s_[i_++]);
      if (c == '"') return true;
      if (c < 0x20) return false;
      if (c != '\\') {
        if (out && out->size() < cap) *out += static_cast<char>(c);
        continue;
      }
      if (i_ >= s_.size()) return false;
      uint32_t cp;
      switch (s_[i_++]) {
        case '"': cp = '"'; break;
        case '\\': cp = '\\'; break;
        case '/': cp = '/'; break;
        case 'b': cp = 0x08; break;
        case 'f': cp = 0x0C; break;
        case 'n': cp = 0x0A; break;
        case 'r': cp = 0x0D; break;
        case 't': cp = 0x09; break;
        case 'u':
          if (!hex4(cp)) return false;
          if (cp >= 0xD800 && cp <= 0xDBFF) {
            // A high surrogate wants a low one straight after; alone, it is U+FFFD.
            const size_t back = i_;
            uint32_t lo = 0;
            if (i_ + 1 < s_.size() && s_[i_] == '\\' && s_[i_ + 1] == 'u' && (i_ += 2, hex4(lo)) && lo >= 0xDC00 &&
                lo <= 0xDFFF) {
              cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00);
            } else {
              i_ = back;
              cp = 0xFFFD;
            }
          } else if (cp >= 0xDC00 && cp <= 0xDFFF) {
            cp = 0xFFFD;
          }
          break;
        default:
          return false;
      }
      if (out && out->size() < cap) encodeUtf8(*out, cp);
    }
    return false;
  }

  /** null. */
  bool null() { return literal("null"); }

  /**
   * A number, read. `whole` says whether it was a whole number small enough
   * to keep, and only then is `out` set.
   */
  bool integer(int64_t& out, bool& whole) {
    space();
    const size_t from = i_;
    if (!number()) return false;
    const std::string text = s_.substr(from, i_ - from);
    whole = text.find_first_of(".eE") == std::string::npos && text.size() <= 16;
    if (whole) out = std::strtoll(text.c_str(), nullptr, 10);
    return true;
  }

  /** true or false; anything else is not a boolean. */
  bool boolean(bool& out) {
    if (literal("true")) { out = true; return true; }
    if (literal("false")) { out = false; return true; }
    return false;
  }

  /** Any value at all, read past and not kept. */
  bool skip(int depth = 0) {
    if (depth > 8) return false;
    space();
    if (i_ >= s_.size()) return false;
    const char c = s_[i_];
    if (c == '"') return string(nullptr);
    if (c == '{') return object([&](const std::string&) { return skip(depth + 1); });
    if (c == '[') {
      ++i_;
      if (eat(']')) return true;
      do {
        if (!skip(depth + 1)) return false;
      } while (eat(','));
      return eat(']');
    }
    if (c == 't' || c == 'f') { bool b; return boolean(b); }
    if (c == 'n') return literal("null");
    return number();
  }

  /** An object, calling `field(key)` for each key, which must read that key's value. */
  template <class Field>
  bool object(Field&& field) {
    if (!eat('{')) return false;
    if (eat('}')) return true;
    do {
      std::string key;
      if (!string(&key, 32) || !eat(':') || !field(key)) return false;
    } while (eat(','));
    return eat('}');
  }

 private:
  bool literal(const char* w) {
    space();
    size_t n = 0;
    while (w[n]) {
      if (i_ + n >= s_.size() || s_[i_ + n] != w[n]) return false;
      ++n;
    }
    i_ += n;
    return true;
  }

  bool hex4(uint32_t& v) {
    if (i_ + 4 > s_.size()) return false;
    v = 0;
    for (int k = 0; k < 4; ++k) {
      const char c = s_[i_++];
      v <<= 4;
      if (c >= '0' && c <= '9') v |= static_cast<uint32_t>(c - '0');
      else if (c >= 'a' && c <= 'f') v |= static_cast<uint32_t>(c - 'a' + 10);
      else if (c >= 'A' && c <= 'F') v |= static_cast<uint32_t>(c - 'A' + 10);
      else return false;
    }
    return true;
  }

  bool number() {
    const size_t from = i_;
    auto digits = [&] {
      const size_t d = i_;
      while (i_ < s_.size() && s_[i_] >= '0' && s_[i_] <= '9') ++i_;
      return i_ > d;
    };
    if (i_ < s_.size() && s_[i_] == '-') ++i_;
    if (!digits()) { i_ = from; return false; }
    if (i_ < s_.size() && s_[i_] == '.') { ++i_; if (!digits()) return false; }
    if (i_ < s_.size() && (s_[i_] == 'e' || s_[i_] == 'E')) {
      ++i_;
      if (i_ < s_.size() && (s_[i_] == '+' || s_[i_] == '-')) ++i_;
      if (!digits()) return false;
    }
    return true;
  }

  const std::string& s_;
  size_t i_ = 0;
};

}  // namespace json

/** A frame from the relay: its type, and the show, the reason, the answer or the secret it carries. */
/** Who waved at the person and waits: the newest one's handle, how many, and the newest one's number. */
struct Waves {
  std::string ref;
  int64_t n = 0;
  int64_t seq = 0;  // the relay's clock in ms when the wave was made: past 32 bits
};

/** A meeting its person and their match both said they found: its number, and its card or none. */
struct Found {
  int64_t n = 0;
  std::string intent;
};

/** A show's guessed (LET'S GUESS): how many answers its person has given, and whether the last was right. */
struct Guessed {
  int64_t n = 0;
  bool right = false;
};

struct Frame {
  std::string t;
  bool hasShow = false;
  Show show;
  int sound = -1;          // the show's sound switch: 1 on, 0 off, -1 not said (so not part of the Show)
  int beat = -1;           // the show's beat switch, the same way
  int calm = -1;           // the show's calm switch, the same way: no blinking and no flashing
  int slow = -1;           // the show's more-time switch, the same way: the face and a choice wait twice as long
  int clock = -1;          // the venue's time in minutes past midnight, -1 not said (so not part of the Show)
  Waves waves;             // the show's waves, nobody unless said (so not part of the Show either)
  Found found;             // the show's found, none unless said (nor this)
  int64_t calledIt = 0;    // the show's calledIt: when the opener its person called was named, 0 unless said
  Guessed guessed;         // the show's guessed: n 0 unless said with a whole number and a true or false
  int64_t finished = 0;    // the show's finished: when a meeting of its person's finished, 0 unless said
  int64_t notYet = 0;      // the show's notYet: when the other said not yet to its person's ask, 0 unless said
  int64_t news = 0;        // the show's news: when the venue last said something to its person, 0 unless said
  std::string why;
  bool hasOk = false;      // {t:'set', ok:false, why}: the relay refused a choice
  bool ok = true;
  bool hasSecret = false;  // {t:'paired', secret}: given on YES, kept in RAM only
  std::string secret;
};

/**
 * Reads one frame. A field of the wrong type is left at its default rather
 * than refusing the frame; text that is not one whole JSON object is refused.
 */
inline bool readFrame(const std::string& text, Frame& f) {
  json::Reader r(text);
  auto text_ = [&r](std::string& out, size_t cap) {
    if (!r.peek('"')) return r.skip();
    std::string v;
    if (!r.string(&v, cap)) return false;
    out = v;
    return true;
  };
  auto flag = [&r](bool& out) { return (r.peek('t') || r.peek('f')) ? r.boolean(out) : r.skip(); };
  const bool ok = r.object([&](const std::string& key) {
    if (key == "t") return text_(f.t, 32);
    if (key == "why") return text_(f.why, 64);
    if (key == "ok") {
      if (!r.peek('t') && !r.peek('f')) return r.skip();
      f.hasOk = true;
      return r.boolean(f.ok);
    }
    if (key == "secret") {
      if (!r.peek('"')) return r.skip();
      f.hasSecret = true;
      return text_(f.secret, 32);
    }
    if (key != "show") return r.skip();
    if (!r.peek('{')) return r.skip();
    f.hasShow = true;
    Show s;
    const bool read = r.object([&](const std::string& k) {
      if (k == "kind") return text_(s.kind, 16);
      if (k == "intent") return text_(s.intent, 16);
      if (k == "big") return text_(s.big, 64);
      if (k == "small") return text_(s.small, 128);
      if (k == "code") return text_(s.code, 8);
      if (k == "closed") return text_(s.closed, 64);
      if (k == "was") return text_(s.was, 16);
      if (k == "finish") return text_(s.finish, 8);
      if (k == "way") return text_(s.way, 8);
      if (k == "number") return text_(s.number, 8);
      if (k == "next") return text_(s.next, 32);
      if (k == "dim") return flag(s.dim);
      if (k == "quiet") return flag(s.quiet);
      if (k == "away") return flag(s.away);
      if (k == "help") return flag(s.help);
      if (k == "here") return flag(s.here);
      if (k == "armed") {
        // null says "nothing armed", which is not the same as not saying.
        if (r.peek('n')) {
          s.hasArmed = true;
          s.armed.clear();
          return r.null();
        }
        if (!r.peek('"')) return r.skip();
        s.hasArmed = true;
        return text_(s.armed, 16);
      }
      if (k == "rev") {
        int64_t v = 0;
        bool whole = false;
        if (!r.integer(v, whole)) return r.skip();
        s.rev = whole ? v : 0;
        return true;
      }
      if (k == "sound") {
        // Only true or false says it; anything else leaves the band's switch as it was.
        if (!r.peek('t') && !r.peek('f')) return r.skip();
        bool on = false;
        if (!r.boolean(on)) return false;
        f.sound = on ? 1 : 0;
        return true;
      }
      if (k == "beat") {
        if (!r.peek('t') && !r.peek('f')) return r.skip();
        bool on = false;
        if (!r.boolean(on)) return false;
        f.beat = on ? 1 : 0;
        return true;
      }
      if (k == "clock") {
        int64_t v = 0;
        bool whole = false;
        if (!r.integer(v, whole)) return r.skip();
        if (whole && v >= 0 && v < 1440) f.clock = static_cast<int>(v);
        return true;
      }
      if (k == "slow") {
        if (!r.peek('t') && !r.peek('f')) return r.skip();
        bool on = false;
        if (!r.boolean(on)) return false;
        f.slow = on ? 1 : 0;
        return true;
      }
      if (k == "calm") {
        if (!r.peek('t') && !r.peek('f')) return r.skip();
        bool on = false;
        if (!r.boolean(on)) return false;
        f.calm = on ? 1 : 0;
        return true;
      }
      if (k == "waves") {
        if (!r.peek('{')) return r.skip();
        return r.object([&](const std::string& w) {
          if (w == "ref") {
            if (!text_(f.waves.ref, 16)) return false;
            // A handle is ten lower-case hex: anything else is no one the band can answer.
            if (f.waves.ref.size() != 10 || f.waves.ref.find_first_not_of("0123456789abcdef") != std::string::npos)
              f.waves.ref.clear();
            return true;
          }
          if (w != "n" && w != "seq") return r.skip();
          int64_t v = 0;
          bool whole = false;
          if (!r.integer(v, whole)) return r.skip();
          (w == "n" ? f.waves.n : f.waves.seq) = whole ? v : 0;
          return true;
        });
      }
      if (k == "calledIt" || k == "finished" || k == "notYet" || k == "news") {
        if (!r.peek('{')) return r.skip();
        int64_t& out = k == "calledIt" ? f.calledIt : k == "finished" ? f.finished : k == "news" ? f.news : f.notYet;
        return r.object([&](const std::string& w) {
          if (w != "n") return r.skip();
          int64_t v = 0;
          bool whole = false;
          if (!r.integer(v, whole)) return r.skip();
          out = whole ? v : 0;
          return true;
        });
      }
      if (k == "guessed") {
        if (!r.peek('{')) return r.skip();
        int64_t n = 0;
        int right = -1;
        const bool ok = r.object([&](const std::string& w) {
          if (w == "right") {
            if (!r.peek('t') && !r.peek('f')) return r.skip();
            bool b = false;
            if (!r.boolean(b)) return false;
            right = b ? 1 : 0;
            return true;
          }
          if (w != "n") return r.skip();
          int64_t v = 0;
          bool whole = false;
          if (!r.integer(v, whole)) return r.skip();
          n = whole ? v : 0;
          return true;
        });
        // Both, or none: a count without a yes or no is nothing the band can play.
        if (n && right >= 0) {
          f.guessed.n = n;
          f.guessed.right = right == 1;
        }
        return ok;
      }
      if (k == "found") {
        if (!r.peek('{')) return r.skip();
        return r.object([&](const std::string& w) {
          if (w == "intent") {
            if (!text_(f.found.intent, 16)) return false;
            if (!hueFor(f.found.intent)) f.found.intent.clear();  // a card, or none: the flash is white
            return true;
          }
          if (w != "n") return r.skip();
          int64_t v = 0;
          bool whole = false;
          if (!r.integer(v, whole)) return r.skip();
          f.found.n = whole ? v : 0;
          return true;
        });
      }
      return r.skip();
    });
    if (s.kind.empty()) s.kind = "off";
    f.show = s;
    return read;
  });
  r.space();
  return ok && r.at() == text.size();
}

// ---------- text the screen can draw ----------

namespace detail {
// U+0100..U+017F, Latin Extended-A, each folded to its base letter.
constexpr char LATIN_A[] =
    "AaAaAa" "CcCcCcCc" "DdDd" "EeEeEeEeEe" "GgGgGgGg" "HhHh" "IiIiIiIiIi" "Ii" "Jj" "Kkk" "LlLlLlLlLl"
    "NnNnNnnNn" "OoOoOo" "Oo" "RrRrRr" "SsSsSsSs" "TtTtTt" "UuUuUuUuUuUu" "Ww" "YyY" "ZzZzZz" "s";
static_assert(sizeof(LATIN_A) - 1 == 0x80, "one letter for each of U+0100..U+017F");

// U+00C0..U+00FF, the accented half of Latin-1.
constexpr const char* LATIN_1[] = {
    "A", "A", "A", "A", "A", "A", "AE", "C", "E", "E", "E", "E", "I", "I", "I", "I",
    "D", "N", "O", "O", "O", "O", "O", "x", "O", "U", "U", "U", "U", "Y", "TH", "ss",
    "a", "a", "a", "a", "a", "a", "ae", "c", "e", "e", "e", "e", "i", "i", "i", "i",
    "d", "n", "o", "o", "o", "o", "o", "/", "o", "u", "u", "u", "u", "y", "th", "y",
};
static_assert(sizeof(LATIN_1) / sizeof(LATIN_1[0]) == 0x40, "one entry for each of U+00C0..U+00FF");

inline const char* fold1(uint32_t cp) {
  if (cp >= 0xC0 && cp <= 0xFF) return LATIN_1[cp - 0xC0];
  if (cp == 0x152) return "OE";
  if (cp == 0x153) return "oe";
  switch (cp) {
    case 0x00A0: return " ";
    case 0x00B4: case 0x2018: case 0x2019: case 0x201A: case 0x201B: case 0x2032: return "'";
    case 0x00AB: case 0x00BB: case 0x201C: case 0x201D: case 0x201E: case 0x201F: case 0x2033: return "\"";
    case 0x00B7: case 0x2010: case 0x2011: case 0x2012: case 0x2013: case 0x2014: case 0x2015: case 0x2022:
    case 0x2212: return "-";
    case 0x2026: return "...";
    default: return nullptr;
  }
}
}  // namespace detail

/**
 * Text in the screen fonts' alphabet, which is ASCII: curly quotes, dashes,
 * the ellipsis and Latin accents folded to it, anything else left out, and
 * the spaces that leaves tidied. A pick in a script the fonts cannot draw
 * comes out empty, and the face shows no second line rather than boxes.
 */
inline std::string fold(const std::string& in) {
  std::string raw;
  for (size_t i = 0; i < in.size();) {
    uint32_t cp;
    i += decodeUtf8(in, i, cp);
    if (cp >= 0x20 && cp < 0x7F) raw += static_cast<char>(cp);
    else if (const char* sub = detail::fold1(cp)) raw += sub;
    else if (cp >= 0x100 && cp <= 0x17F) raw += detail::LATIN_A[cp - 0x100];
  }
  std::string out;
  for (char c : raw) {
    if (c == ' ' && (out.empty() || out.back() == ' ')) continue;
    out += c;
  }
  while (!out.empty() && out.back() == ' ') out.pop_back();
  return out;
}

inline std::string upper(std::string s) {
  for (char& c : s)
    if (c >= 'a' && c <= 'z') c = static_cast<char>(c - 'a' + 'A');
  return s;
}

/** Greedy word wrap. A word wider than the line keeps a line to itself; the fitting below notices. */
inline std::vector<std::string> wrap(const std::string& text, int maxWidth,
                                     const std::function<int(const std::string&)>& width) {
  std::vector<std::string> lines;
  std::string line, word;
  auto place = [&] {
    if (word.empty()) return;
    const std::string next = line.empty() ? word : line + " " + word;
    if (line.empty() || width(next) <= maxWidth) line = next;
    else { lines.push_back(line); line = word; }
    word.clear();
  };
  for (char c : text) {
    if (c == ' ') place();
    else word += c;
  }
  place();
  if (!line.empty()) lines.push_back(line);
  return lines;
}

struct Fit {
  int font = 0;
  std::vector<std::string> lines;
};

/**
 * The first of `fonts` fonts, largest first, at which `text` wraps into lines
 * that each fit `maxWidth` and together stand no taller than `maxHeight`. If
 * none does, the smallest.
 */
inline Fit fit(const std::string& text, int fonts, int maxWidth, int maxHeight,
               const std::function<int(int, const std::string&)>& width, const std::function<int(int)>& lineHeight) {
  Fit f;
  for (int i = 0; i < fonts; ++i) {
    f.font = i;
    f.lines = wrap(text, maxWidth, [&](const std::string& s) { return width(i, s); });
    bool fits = static_cast<int>(f.lines.size()) * lineHeight(i) <= maxHeight;
    for (const std::string& l : f.lines) fits = fits && width(i, l) <= maxWidth;
    if (fits) break;
  }
  return f;
}

// ---------- the face ----------

enum class Signal { LIVE, NO_WIFI, NO_RELAY };

/** What the screen shows: the relay's show, unless the wrist or the signal overrules it. */
struct Face {
  Show show;
  bool offline = false;
};

/**
 * NOT NOW from the wrist is dark at once, before the relay has heard it. And
 * a relay out of reach for long enough is not believed: the person may have
 * gone invisible from their phone since, and a wrist left showing blue would
 * say otherwise.
 */
inline Face faceFor(const Show* last, bool stale, bool quietDark) {
  Face f;
  f.offline = stale;
  if (quietDark) { f.show.quiet = true; return f; }
  if (stale) return f;
  if (last) f.show = *last;
  return f;
}

struct Words {
  std::string big, small;
};

/** The words on the face, already in the screen's alphabet. */
inline Words wordsFor(const Face& f, bool awake, int battery, Signal signal) {
  const Show& s = f.show;
  const std::string pct = battery >= 0 ? std::to_string(battery) + "%" : "";
  if (s.kind == "pairing") return {s.code, ""};
  if (s.kind == "check") return {s.big, "ON YOUR PHONE?"};
  if (s.kind == "finish") return {s.big, s.small};  // the other person asked to finish: the relay's own words
  if (s.kind == "waiting") return {"OPEN YOUR PHONE", "OR SWITCH ME OFF"};
  const std::string next = awake ? upper(fold(s.next)) : "";
  // Woken, a card says what comes next tonight, where the relay said; and the meeting face what a SIDE hold does there.
  if (lit(s) && s.kind != "meet" && !next.empty()) return {fold(s.big), next};
  if (lit(s))
    return {fold(s.big), s.kind == "meet" && awake && s.small == "MEET" ? "HOLD SIDE: FOUND" : upper(fold(s.small))};
  if (s.kind != "off" || !awake) return {};
  if (f.offline) {
    // No Wi-Fi at all, a SIDE hold sets it from a phone (setupWanted below); the battery goes to the corner.
    if (signal == Signal::NO_WIFI) return {"NO WI-FI", "HOLD SIDE: SET UP"};
    return {"NO SIGNAL", pct.empty() ? "NO RELAY" : "NO RELAY - " + pct};
  }
  if (s.quiet) return {"NOT NOW", next.empty() ? pct : next};
  if (s.away) return {"OPEN YOUR PHONE", "TO COME BACK"};
  return {"READY", next.empty() ? pct : next};
}

/** How bright the backlight is: black is off, not a black picture lit from behind. */
inline uint8_t lightFor(const Face& f, bool awake) {
  const Show& s = f.show;
  if (s.kind == "test" || s.kind == "finish") return LIGHT_FULL;
  if (lit(s)) return s.dim ? LIGHT_DIM : LIGHT_FULL;
  if (s.kind == "pairing" || s.kind == "check") return LIGHT_PAIR;
  return s.kind == "waiting" || awake ? LIGHT_AWAKE : LIGHT_OFF;
}

// ---------- the pairing code ----------

/** The address a pairing code opens, exactly as app/lib/pairing.js pairUrl() makes it. */
inline std::string pairUrl(std::string origin, const std::string& code) {
  while (!origin.empty() && origin.back() == '/') origin.pop_back();
  return origin + "/pair/" + code;
}

/**
 * The smallest QR version that holds `bytes` in byte mode at error correction
 * L, which is what the screen library draws; 0 past version 10.
 */
inline int qrVersion(size_t bytes) {
  static const size_t HOLDS[] = {17, 32, 53, 78, 106, 134, 154, 192, 230, 271};
  for (int v = 0; v < 10; ++v)
    if (bytes <= HOLDS[v]) return v + 1;
  return 0;
}

inline int qrSize(int version) { return 17 + 4 * version; }

/** Pixels per module in a square `side` wide with four light modules all round it; 0 if it will not fit. */
inline int qrModule(int version, int side) { return version ? side / (qrSize(version) + 8) : 0; }

// ---------- the line to the relay ----------

/**
 * When to ask, when silence means the socket is dead (a socket can die
 * without ever closing), and when what the relay last said is too old to show.
 */
class Link {
 public:
  enum Act { WAIT, PING, DROP };

  void opened(uint32_t now) {
    up_ = true;
    ever_ = true;
    heard_ = asked_ = now;
  }
  void heard(uint32_t now) { heard_ = now; }
  void closed(uint32_t now) {
    if (up_) lost_ = now;
    up_ = false;
  }

  Act tick(uint32_t now) {
    if (!up_) return WAIT;
    if (now - heard_ > DEAF_MS) return DROP;
    if (now - asked_ >= PING_EVERY_MS) {
      asked_ = now;
      return PING;
    }
    return WAIT;
  }

  bool up() const { return up_; }
  /** Out of reach for STALE_MS, or never reached at all. */
  bool stale(uint32_t now) const { return !up_ && (!ever_ || now - lost_ >= STALE_MS); }

 private:
  bool up_ = false;
  bool ever_ = false;
  uint32_t heard_ = 0, asked_ = 0, lost_ = 0;
};

/**
 * NOT NOW from the wrist. The face goes dark at once; the hold is sent as soon
 * as there is a relay to send it to — again, if the socket drops before the
 * relay answers — and the face stays dark until the relay shows something
 * that is not a card, or QUIET_CONFIRM_MS passes. A card the relay was
 * already sending when the hold went out is not shown.
 */
class Quiet {
 public:
  void held() {
    pending_ = true;
    sent_ = false;
  }
  bool due(bool up) const { return pending_ && !sent_ && up; }
  void sent(uint32_t now) {
    sent_ = true;
    at_ = now;
  }
  void closed() { sent_ = false; }
  void shown(const Show& s) {
    if (pending_ && sent_ && !lit(s)) pending_ = false;
  }
  void tick(uint32_t now) {
    if (pending_ && sent_ && now - at_ >= QUIET_CONFIRM_MS) pending_ = false;
  }
  bool dark() const { return pending_; }

 private:
  bool pending_ = false;
  bool sent_ = false;
  uint32_t at_ = 0;
};

/**
 * When the battery is worth telling the relay about. A reading on a battery
 * wanders a point either way, and the relay dims the light at 15%, so a
 * one-point change waits BATTERY_DRIFT_MS; two points go at the next chance.
 */
class BatteryReport {
 public:
  bool due(int level, uint32_t now) const {
    if (level < 0) return false;
    if (last_ < 0) return true;
    if (level == last_ || now - at_ < BATTERY_EVERY_MS) return false;
    return std::abs(level - last_) >= 2 || now - at_ >= BATTERY_DRIFT_MS;
  }
  void sent(int level, uint32_t now) {
    last_ = level;
    at_ = now;
  }
  void reset() { last_ = -1; }

 private:
  int last_ = -1;
  uint32_t at_ = 0;
};

/**
 * When to ask the radio to join the Wi-Fi again. The core's own reconnect is
 * not enough: a StickS3 that booted while its hotspot was off never joined it
 * once it came on, and one WiFi.begin() then joined in 12 s (25 Sep 2026).
 * So while a network is set and not joined, the loop begins again every
 * REJOIN_MS, counted from the last time it was joined or begun.
 */
class Rejoin {
 public:
  /** `set`: a network name is saved; `joined`: the radio is on it. True when it is time to begin again. */
  bool due(bool set, bool joined, uint32_t now) {
    if (!set || joined) {
      since_ = now;
      return false;
    }
    // Signed: begun a moment after the loop read `now` is not 49 days ago.
    if (static_cast<int32_t>(now - since_) < static_cast<int32_t>(REJOIN_MS)) return false;
    since_ = now;
    return true;
  }
  /** WiFi.begin() was just called for another reason: the wait starts again. */
  void began(uint32_t now) { since_ = now; }

 private:
  uint32_t since_ = 0;
};

// ---------- the networks it knows ----------
//
// A band handed from one person to another keeps the Wi-Fi it knew: on 13 Oct 2026 a band set up to a teammate's
// hotspot came back to its owner and showed NO WI-FI, its built-in network forgotten. So it knows a few: those set on
// it (from a phone in setup, or at the console), newest first, and the one it was built with, last.

constexpr size_t NETS_KEPT = 3;  // networks set on a band that it keeps, beside the one it was built with

struct KnownNet {
  std::string ssid, pass;
};

class Nets {
 public:
  explicit Nets(KnownNet built) : built_(std::move(built)) {}

  /** Set on the band: to the front, with this password, and kept once; the oldest goes past NETS_KEPT. */
  void add(const std::string& ssid, const std::string& pass) {
    if (ssid.empty()) return;
    for (size_t i = 0; i < set_.size(); ++i)
      if (set_[i].ssid == ssid) {
        set_.erase(set_.begin() + static_cast<std::ptrdiff_t>(i));
        break;
      }
    set_.insert(set_.begin(), {ssid, pass});
    if (set_.size() > NETS_KEPT) set_.resize(NETS_KEPT);
  }
  /** The console's `pass`: for the newest network set, or the built one when none is. */
  void setNewestPass(const std::string& pass) {
    if (set_.empty()) add(built_.ssid, pass);
    else set_[0].pass = pass;
  }
  void forgetAll() { set_.clear(); }
  /** Those set on it, newest first. */
  const std::vector<KnownNet>& set() const { return set_; }
  /** Every network it may join, in the order it prefers them: those set on it, then the built one if not among them. */
  std::vector<KnownNet> all() const {
    std::vector<KnownNet> out = set_;
    if (built_.ssid.empty()) return out;
    for (const KnownNet& n : set_)
      if (n.ssid == built_.ssid) return out;
    out.push_back(built_);
    return out;
  }
  /** Their names, as the console says them: "cimi, Y70". */
  std::string names() const {
    std::string s;
    for (const KnownNet& n : all()) s += (s.empty() ? "" : ", ") + n.ssid;
    return s;
  }
  /**
   * Which of all() to join, from the names a scan heard: the first one near, or after `failed` (the index of a try
   * that did not join, -1 for none) the next one near, round to the start. None near, -1.
   */
  int pick(const std::vector<std::string>& seen, int failed) const {
    const std::vector<KnownNet> known = all();
    const int count = static_cast<int>(known.size());
    for (int k = 1; k <= count; ++k) {
      const int i = (failed + k) % count;
      for (const std::string& s : seen)
        if (s == known[static_cast<size_t>(i)].ssid) return i;
    }
    return -1;
  }
  /** None heard: the one after `failed`, round to the start, blind; a hidden network is never heard by name. */
  int next(int failed) const {
    const int count = static_cast<int>(all().size());
    return count ? (failed + 1) % count : -1;
  }

 private:
  KnownNet built_;
  std::vector<KnownNet> set_;
};

// ---------- where the relay is ----------

struct Relay {
  bool ok = false;
  bool secure = true;
  std::string host;
  uint16_t port = 0;
  std::string origin;  // the app's address, which the pairing code opens
};

inline std::string trim(const std::string& s) {
  const size_t a = s.find_first_not_of(" \t\r\n");
  if (a == std::string::npos) return "";
  return s.substr(a, s.find_last_not_of(" \t\r\n") - a + 1);
}

/**
 * The relay from what someone typed: wss://host, https://host (the address
 * `npm run tunnel` prints), ws://host:port or http://host:port on a LAN, or a
 * bare host, taken as wss. Any path is dropped — the socket is always at
 * /api/ws, as the app's own is.
 */
inline Relay parseRelay(const std::string& typed) {
  Relay r;
  std::string s = trim(typed);
  for (char& c : s)
    if (c >= 'A' && c <= 'Z') c = static_cast<char>(c - 'A' + 'a');
  size_t at = 0;
  auto scheme = [&](const char* p, bool secure) {
    const std::string pre(p);
    if (s.compare(0, pre.size(), pre) != 0) return false;
    at = pre.size();
    r.secure = secure;
    return true;
  };
  if (!scheme("wss://", true) && !scheme("https://", true) && !scheme("ws://", false) && !scheme("http://", false)) {
    if (s.find("://") != std::string::npos) return r;
    r.secure = true;
  }
  const size_t end = s.find_first_of("/?#", at);
  const std::string authority = s.substr(at, end == std::string::npos ? std::string::npos : end - at);
  if (authority.empty() || authority.find('@') != std::string::npos) return r;
  std::string host = authority;
  long port = r.secure ? 443 : 80;
  const size_t colon = authority.rfind(':');
  if (colon != std::string::npos) {
    host = authority.substr(0, colon);
    const std::string p = authority.substr(colon + 1);
    if (p.empty() || p.size() > 5 || p.find_first_not_of("0123456789") != std::string::npos) return r;
    port = std::strtol(p.c_str(), nullptr, 10);
    if (port < 1 || port > 65535) return r;
  }
  if (host.empty() || host.size() > 253 || host.front() == '.' || host.front() == '-') return r;
  if (host.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789.-") != std::string::npos) return r;
  r.host = host;
  r.port = static_cast<uint16_t>(port);
  r.ok = true;
  const bool usual = port == (r.secure ? 443 : 80);
  r.origin = std::string(r.secure ? "https://" : "http://") + host + (usual ? "" : ":" + std::to_string(port));
  return r;
}

// ---------- what it says ----------

/** The relay's own test for an id (relay/server.js): lower-case hex, 16 to 64 of it. */
inline bool validId(const std::string& id) {
  if (id.size() < 16 || id.size() > 64) return false;
  return id.find_first_not_of("0123456789abcdef") == std::string::npos;
}

// ---------- who it is ----------
//
// A key made at every boot and kept only in RAM, and an id that is its hash.
// The relay recomputes the id from the key in every hello, so knowing an id —
// every phone that ever paired it was told it — is not enough to speak as it.
// Switching it off and on makes it a new wristband.

namespace detail {
constexpr uint32_t SHA_K[64] = {
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2};
inline uint32_t rotr(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }
}  // namespace detail

/** SHA-256 of `n` bytes, as 64 lower-case hex digits. */
inline std::string sha256Hex(const uint8_t* data, size_t n) {
  uint32_t h[8] = {0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19};
  std::vector<uint8_t> m;
  if (n) m.assign(data, data + n);
  m.push_back(0x80);
  while (m.size() % 64 != 56) m.push_back(0);
  const uint64_t bits = static_cast<uint64_t>(n) * 8;
  for (int i = 7; i >= 0; --i) m.push_back(static_cast<uint8_t>(bits >> (8 * i)));
  for (size_t off = 0; off < m.size(); off += 64) {
    uint32_t w[64];
    for (int i = 0; i < 16; ++i)
      w[i] = (static_cast<uint32_t>(m[off + 4 * i]) << 24) | (static_cast<uint32_t>(m[off + 4 * i + 1]) << 16) |
             (static_cast<uint32_t>(m[off + 4 * i + 2]) << 8) | static_cast<uint32_t>(m[off + 4 * i + 3]);
    for (int i = 16; i < 64; ++i) {
      const uint32_t s0 = detail::rotr(w[i - 15], 7) ^ detail::rotr(w[i - 15], 18) ^ (w[i - 15] >> 3);
      const uint32_t s1 = detail::rotr(w[i - 2], 17) ^ detail::rotr(w[i - 2], 19) ^ (w[i - 2] >> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    uint32_t a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
    for (int i = 0; i < 64; ++i) {
      const uint32_t t1 = k + (detail::rotr(e, 6) ^ detail::rotr(e, 11) ^ detail::rotr(e, 25)) + ((e & f) ^ (~e & g)) +
                          detail::SHA_K[i] + w[i];
      const uint32_t t2 = (detail::rotr(a, 2) ^ detail::rotr(a, 13) ^ detail::rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c));
      k = g;
      g = f;
      f = e;
      e = d + t1;
      d = c;
      c = b;
      b = a;
      a = t1 + t2;
    }
    h[0] += a;
    h[1] += b;
    h[2] += c;
    h[3] += d;
    h[4] += e;
    h[5] += f;
    h[6] += g;
    h[7] += k;
  }
  static const char DIGITS[] = "0123456789abcdef";
  std::string out;
  for (uint32_t x : h)
    for (int s = 28; s >= 0; s -= 4) out += DIGITS[(x >> s) & 0xF];
  return out;
}

/** Lower-case hex to bytes, two digits a byte; anything else, and nothing comes back. */
inline std::vector<uint8_t> hexBytes(const std::string& hex) {
  auto nibble = [](char c) { return c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : -1; };
  std::vector<uint8_t> out;
  if (hex.size() % 2) return out;
  for (size_t i = 0; i < hex.size(); i += 2) {
    const int hi = nibble(hex[i]), lo = nibble(hex[i + 1]);
    if (hi < 0 || lo < 0) return {};
    out.push_back(static_cast<uint8_t>((hi << 4) | lo));
  }
  return out;
}

/** A band key: 128 random bits as 32 hex, made at every boot and kept only in RAM. Never the chip's MAC. */
inline std::string makeKey(const std::function<uint32_t()>& random32) {
  static const char DIGITS[] = "0123456789abcdef";
  std::string key;
  for (int w = 0; w < 4; ++w) {
    const uint32_t v = random32();
    for (int k = 28; k >= 0; k -= 4) key += DIGITS[(v >> k) & 0xF];
  }
  return key;
}

/** A wristband's id: the first 32 hex of SHA-256 over its key's 16 bytes, as the relay recomputes it. */
inline std::string idFor(const std::string& keyHex) {
  const std::vector<uint8_t> bytes = hexBytes(keyHex);
  const uint8_t none[1] = {0};
  return sha256Hex(bytes.empty() ? none : bytes.data(), bytes.size()).substr(0, 32);
}

// ---------- near: what a band hears of the others ----------
//
// While it is on the relay, paired and not in NOT NOW, a band beacons four
// bytes over ESP-NOW under an address new at every boot, and now and then
// listens for the others' beacons. What it heard goes to the relay, which
// alone decides who is near (relay/room.js): the band shows none of it, and
// no phone is ever sent a number. main.cpp holds the radio; this holds what
// a listen keeps and the report it becomes.

constexpr uint32_t BEACON_MS = 500;        // a beacon this often
constexpr uint32_t LISTEN_MS = 1000;       // a listen lasts this long...
constexpr uint32_t HEAR_EVERY_MS = 10000;  // ...once in this long, and is reported as soon as it ends
constexpr size_t HEARD_MAX = 12;           // a report names the strongest this many bands
constexpr size_t FRAME_MAX = 384;          // the longest frame a band sends, its ending 0 counted: a full report is 346
constexpr uint8_t BEACON[4] = {'O', 'T', 'B', '1'};  // all a beacon says; the address it comes from says whose

// ---------- markers: a band the venue leaves at the bar or by the stage ----------
//
// A marker joins no Wi-Fi and reaches no relay: it beacons MARK_BEACON and
// its area's letter on every channel in turn, so a band hears it whatever
// channel the venue's Wi-Fi is on. A band's listen keeps the markers it heard
// beside the bands, and the relay names each person's area from them
// (docs/superpowers/specs/2026-09-27-wrist-markers-design.md).

constexpr uint8_t MARK_BEACON[4] = {'O', 'T', 'B', 'M'};  // a marker's beacon, then its area's letter
constexpr int MARK_CHANNELS = 13;                         // a marker beacons on channels 1 to this, in turn

/** An area a marker can name: its word on the console and in a report, as relay/room.js MARKS has it; its letter on the air; its face. */
struct MarkArea {
  const char* area;
  char letter;
  const char* words;
};
constexpr MarkArea MARK_AREA[] = {
    {"bar", 'b', "NEAR THE BAR"},
    {"stage", 's', "BY THE STAGE"},
    {"back", 'o', "OUT THE BACK"},
};
constexpr size_t MARK_AREAS = sizeof MARK_AREA / sizeof MARK_AREA[0];

/** The area a word names, as `marker bar` on the console says it, or -1. */
inline int markNamed(const std::string& area) {
  for (size_t i = 0; i < MARK_AREAS; ++i)
    if (area == MARK_AREA[i].area) return static_cast<int>(i);
  return -1;
}

/** The area a beacon's letter names, or -1: a letter no marker has is nothing. */
inline int markLettered(uint8_t letter) {
  for (size_t i = 0; i < MARK_AREAS; ++i)
    if (letter == static_cast<uint8_t>(MARK_AREA[i].letter)) return static_cast<int>(i);
  return -1;
}

/** One sweep of a marker's beacon, every BEACON_MS: channel 1 to MARK_CHANNELS, in turn. */
inline std::vector<int> markSweep() {
  std::vector<int> s;
  for (int ch = 1; ch <= MARK_CHANNELS; ++ch) s.push_back(ch);
  return s;
}

constexpr int MARK_POWER_MIN = 2;   // dBm: the least a marker's `power` takes...
constexpr int MARK_POWER_MAX = 20;  // ...and the most, the radio's own range in whole dB

/**
 * `power <dBm>` on a marker's console, for tests only: a marker turned down
 * reads as one further away. A whole number of dBm from MARK_POWER_MIN to
 * MARK_POWER_MAX, as the radio's quarter-dBm steps, or -1.
 */
inline int markPower(const std::string& dbm) {
  if (dbm.empty() || dbm.size() > 2 || dbm.find_first_not_of("0123456789") != std::string::npos) return -1;
  const int d = std::atoi(dbm.c_str());
  return d >= MARK_POWER_MIN && d <= MARK_POWER_MAX ? d * 4 : -1;
}

// ---------- one Wi-Fi channel for every band (docs/superpowers/specs/2026-10-04-near-channels-design.md, B) ----------

constexpr int WIFI_CHANNEL_MAX = 13;   // `channel` takes 1 to this; 12 and 13 are allowed in Australia, not everywhere

/** `channel <n>` on the console: 1 to WIFI_CHANNEL_MAX joins only there, 0 joins any as before; -1 is not a channel. */
inline int wifiChannel(const std::string& s) {
  if (s.empty() || s.size() > 2 || s.find_first_not_of("0123456789") != std::string::npos) return -1;
  const int c = std::atoi(s.c_str());
  return c <= WIFI_CHANNEL_MAX ? c : -1;
}

/** An access point a scan saw: what a band pinned to a channel chooses among. */
struct SeenPoint {
  std::string ssid;
  int rssi;
  int channel;
};

/**
 * Which access point a band pinned to `channel` joins: the strongest named `ssid` on that channel, or -1 for none.
 * To the core a channel is only where its scan starts (esp_wifi_types.h, `sta.channel`), and a band given one alone
 * joins the first point it finds on any; so the band chooses here, and joins that one point by its address.
 */
inline int pickPinned(const std::vector<SeenPoint>& seen, const std::string& ssid, int channel) {
  int best = -1;
  for (size_t i = 0; i < seen.size(); ++i) {
    if (seen[i].ssid != ssid || seen[i].channel != channel) continue;
    if (best < 0 || seen[i].rssi > seen[static_cast<size_t>(best)].rssi) best = static_cast<int>(i);
  }
  return best;
}

/** Six address bytes as twelve lower-case hex digits, as the hello's air and a report write them. */
inline std::string airHex(const uint8_t* mac) {
  static const char DIGITS[] = "0123456789abcdef";
  std::string s;
  for (int i = 0; i < 6; ++i) {
    s += DIGITS[mac[i] >> 4];
    s += DIGITS[mac[i] & 0xF];
  }
  return s;
}

/** This boot's address on the air, from the band's own noise: locally administered and unicast, so never the chip's. */
inline void makeAir(uint8_t* out, const std::function<uint32_t()>& random32) {
  const uint32_t a = random32(), b = random32();
  out[0] = static_cast<uint8_t>((a & 0xFC) | 0x02);
  out[1] = static_cast<uint8_t>(a >> 8);
  out[2] = static_cast<uint8_t>(a >> 16);
  out[3] = static_cast<uint8_t>(a >> 24);
  out[4] = static_cast<uint8_t>(b);
  out[5] = static_cast<uint8_t>(b >> 8);
}

/** One listen: each band heard, at the strongest of its beacons, and only the strongest HEARD_MAX bands; and each marker area heard. */
class Hearing {
 public:
  struct Heard {
    uint8_t mac[6];
    int rssi;
  };
  struct Marked {
    const char* area;
    int rssi;
  };

  /** A beacon from `mac` at `rssi` dBm, brought into -100..0, the range the relay takes. */
  void heard(const uint8_t* mac, int rssi) {
    rssi = rssi < -100 ? -100 : rssi > 0 ? 0 : rssi;
    for (Heard& h : heard_) {
      if (std::equal(h.mac, h.mac + 6, mac)) {
        if (rssi > h.rssi) h.rssi = rssi;
        return;
      }
    }
    Heard h;
    std::copy(mac, mac + 6, h.mac);
    h.rssi = rssi;
    if (heard_.size() < HEARD_MAX) {
      heard_.push_back(h);
      return;
    }
    // Full: a stronger band takes the place of the weakest.
    auto weakest = std::min_element(heard_.begin(), heard_.end(), [](const Heard& x, const Heard& y) { return x.rssi < y.rssi; });
    if (rssi > weakest->rssi) *weakest = h;
  }

  /** A marker's beacon with `letter` at `rssi` dBm: each area once, at its strongest, brought into -100..0 as a band's is. */
  void heardMark(uint8_t letter, int rssi) {
    const int i = markLettered(letter);
    if (i < 0) return;
    rssi = rssi < -100 ? -100 : rssi > 0 ? 0 : rssi;
    if (!marked_[i] || rssi > marks_[i]) marks_[i] = rssi;
    marked_[i] = true;
  }

  /** How many bands were heard; markers are never among them. */
  size_t size() const { return heard_.size(); }
  void clear() {
    heard_.clear();
    for (bool& m : marked_) m = false;
  }

  /** Everyone heard, the strongest first. */
  std::vector<Heard> strongest() const {
    std::vector<Heard> s = heard_;
    std::stable_sort(s.begin(), s.end(), [](const Heard& x, const Heard& y) { return x.rssi > y.rssi; });
    return s;
  }

  /** Each marker area heard, the strongest first. */
  std::vector<Marked> marks() const {
    std::vector<Marked> s;
    for (size_t i = 0; i < MARK_AREAS; ++i)
      if (marked_[i]) s.push_back({MARK_AREA[i].area, marks_[i]});
    std::stable_sort(s.begin(), s.end(), [](const Marked& x, const Marked& y) { return x.rssi > y.rssi; });
    return s;
  }

  /**
   * The report the relay reads: {"t":"heard","ch":6,"near":[["02abcdef0123",-48],...]}. Heard nobody, near is [].
   * Heard a marker, it ends ,"marks":[["bar",-52],...]; heard none, it says nothing of markers.
   */
  std::string frame(int ch) const {
    std::string f = "{\"t\":\"heard\",\"ch\":" + std::to_string(ch) + ",\"near\":[";
    bool first = true;
    for (const Heard& h : strongest()) {
      f += std::string(first ? "" : ",") + "[\"" + airHex(h.mac) + "\"," + std::to_string(h.rssi) + "]";
      first = false;
    }
    f += "]";
    const std::vector<Marked> m = marks();
    if (!m.empty()) {
      f += ",\"marks\":[";
      for (size_t i = 0; i < m.size(); ++i) f += std::string(i ? "," : "") + "[\"" + m[i].area + "\"," + std::to_string(m[i].rssi) + "]";
      f += "]";
    }
    return f + "}";
  }

 private:
  std::vector<Heard> heard_;
  bool marked_[MARK_AREAS] = {};
  int marks_[MARK_AREAS] = {};
};

/** A marker: the area it names, the beacon it sends, and its face, dark until a key lights it for WAKE_MS. */
class Marker {
 public:
  explicit Marker(int area) : area_(area) {}

  const char* area() const { return MARK_AREA[area_].area; }
  std::vector<uint8_t> beacon() const {
    return {MARK_BEACON[0], MARK_BEACON[1], MARK_BEACON[2], MARK_BEACON[3], static_cast<uint8_t>(MARK_AREA[area_].letter)};
  }

  /** Either key, pressed or held: there is nothing else for a key to do on a marker. */
  void press(uint32_t now) {
    pressed_ = true;
    pressedAt_ = now;
  }
  bool lit(uint32_t now) const { return pressed_ && now - pressedAt_ < WAKE_MS; }
  Words words() const { return {"MARKER", MARK_AREA[area_].words}; }

 private:
  int area_;
  bool pressed_ = false;
  uint32_t pressedAt_ = 0;
};

/**
 * The first thing a wristband says on every connection: who it is, the key
 * that proves it, the protocol, and — when it has them — the secret its
 * pairing gave it, a NOT NOW still waiting to be sent, its battery, and the
 * address it beacons under this boot.
 */
inline std::string helloFrame(const std::string& id, const std::string& key, int battery,
                              const std::string& secret = "", bool quiet = false, const std::string& air = "") {
  std::string f = "{\"t\":\"wristband\",\"id\":\"" + id + "\",\"key\":\"" + key + "\",\"v\":2";
  if (!secret.empty()) f += ",\"secret\":\"" + secret + "\"";
  if (quiet) f += ",\"quiet\":true";
  if (battery >= 0) f += ",\"battery\":" + std::to_string(battery);
  if (!air.empty()) f += ",\"air\":\"" + air + "\"";
  return f + "}";
}

inline std::string batteryFrame(int level) { return "{\"t\":\"battery\",\"level\":" + std::to_string(level) + "}"; }

/** The check on the face turned away: the two digits as the face shows them. */
inline std::string refuseFrame(const std::string& number) { return "{\"t\":\"refuse\",\"number\":\"" + number + "\"}"; }

/** LET'S FINISH from the wrist: `say` is ask, yes or no, about the meeting with this number. */
inline std::string finishFrame(const std::string& number, const std::string& say) {
  return "{\"t\":\"finish\",\"number\":\"" + number + "\",\"say\":\"" + say + "\"}";
}

constexpr const char* HOLD_FRAME = "{\"t\":\"hold\"}";
constexpr const char* PING_FRAME = "{\"t\":\"ping\"}";

// ---------- the wrist: both buttons, the chooser, and the line to the relay ----------
//
// The same machine as app/lib/wrist.js, line for line, and held to the same
// table of cases (tests/fixtures/wrist-cases.json). It takes key downs and
// ups, the link coming and going, the relay's frames and the time, and gives
// back the frames to send and the screen to draw. main.cpp only feeds it.

/** The words each card shows, as relay/band.js bandShow() sends them. A preview draws these. */
inline const char* cardWords(const std::string& intent) {
  const Hue* h = hueFor(intent);
  return h ? h->words : "";
}

/** Is `id` one of a show's closed cards ("song,dance")? */
inline bool closedIn(const std::string& closed, const std::string& id) {
  size_t at = 0;
  while (at <= closed.size()) {
    const size_t end = std::min(closed.find(',', at), closed.size());
    if (closed.compare(at, end - at, id) == 0) return true;
    at = end + 1;
  }
  return false;
}

/**
 * The card SIDE steps to from `card`: the next open one in CARDS, off after the last, unpair after off, and the first
 * open one after unpair. `closed` is the show's closed cards; the relay never closes them all.
 */
inline std::string cardAfter(const std::string& card, const std::string& closed = "") {
  std::vector<std::string> order;
  for (size_t i = 0; i < CARD_COUNT; ++i)
    if (!closedIn(closed, CARDS[i].id)) order.push_back(CARDS[i].id);
  order.push_back("off");
  order.push_back("unpair");
  for (size_t i = 0; i < order.size(); ++i)
    if (order[i] == card) return order[(i + 1) % order.size()];
  return order[0];
}

/**
 * The card one SIDE out of NOT NOW comes back on (N3): the one the person had, when the show names it and it is still
 * open, or else the first open card. wrist.js backTo() is its twin.
 */
inline std::string backTo(const std::string& was, const std::string& closed = "") {
  for (size_t i = 0; i < CARD_COUNT; ++i)
    if (was == CARDS[i].id && !closedIn(closed, was)) return was;
  return cardAfter("unpair", closed);
}

/** What the screen shows: two lines on one field, the backlight, the KEEP HOLDING bar, and letters to draw with their QR. */
struct Screen {
  std::string big, small;
  std::string field = "black";  // black | white | hi | song | dance | guess | red | orange | finish
  std::string ink = "text2";    // ink | text2 | white | hi | song | dance | guess | finish
  uint8_t light = LIGHT_OFF;
  int bar = -1;                 // 0..99 while KEY1 is held past BAR_MS; -1 otherwise
  std::string code;             // the pairing letters
  std::string corner;           // the battery, small in a corner: see withCorner()
};

/**
 * The battery, small in the top right corner, on every lit face on black that
 * does not already say it: the letters, the check, a preview, a wave. Never on
 * a card, whose colour is the whole point from across a room, nor on a flash.
 */
inline Screen withCorner(Screen s, int battery) {
  const bool says = s.big.find('%') != std::string::npos || s.small.find('%') != std::string::npos;
  if (battery >= 0 && s.light != LIGHT_OFF && s.field == "black" && !says) s.corner = std::to_string(battery) + "%";
  return s;
}

/**
 * Motion: the accelerometer, in g, at about 100 Hz, read only while a face asks for it (Wrist::motionOn).
 * A clink is two bands knocking together on their meeting faces; a raised wave answers SOMEONE WAVED.
 * Every threshold was measured on two StickC Plus bands, 9 Oct 2026 (the wrist-motion trial).
 */
namespace motion {

constexpr float SOFT_G = 0.7f;         // a knock: the fast part passes this...
constexpr float HARD_G = 1.5f;         // ...and a clink needs one side this hard
constexpr float FALL = 0.4f;           // a knock falls under this share of its own peak...
constexpr uint32_t KNOCK_MAX_MS = 60;  // ...this soon, or it was a shove
constexpr uint32_t KNOCK_QUIET_MS = 300;  // no second knock this soon after one
constexpr uint32_t CLINK_WINDOW_MS = 30;  // two knocks this close are one clink
constexpr int CLINK_RSSI = -45;        // and only from a band this loud: nearby
constexpr float SWING_G = 0.5f;        // a swing past this, either way, on one axis
constexpr int SWINGS = 4;              // this many alternating swings...
constexpr uint32_t SWINGS_MS = 2000;   // ...within this long
constexpr float STILL_G = 0.15f;       // the fast part under this is still...
constexpr uint32_t STILL_MS = 800;     // ...for this long, as a wrist being looked at is
constexpr uint32_t LEAD_MS = 2500;     // and the first swing comes within this after it
constexpr uint32_t KEEP_MS = 1000;     // knocks kept this long for pairing
constexpr uint32_t GAP_MS = 200;       // samples further apart than this start the reading again
constexpr uint32_t TAKE_BACK_MS = 2000;  // a raised wave shows WAVING this long, a key stopping it, before it goes

inline float norm3(const float v[3]) { return std::sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }

/** A knock: when it started and how hard it peaked. at == 0: none. */
struct Knock {
  uint32_t at = 0;
  float peak = 0;
};

/** What another band said over the air: its knock, in our clock. */
struct Heard {
  std::string air;
  uint8_t seq = 0;
  int rssi = 0;
  float peak = 0;
  uint32_t at = 0;
  bool used = false;
};

/** The reading while a face asks for motion: on the heap only then, as the beat's tracker is. */
struct Reading {
  // A ~200 ms average of each axis, taken away to leave the movement. A sample far from it moves it at most
  // 0.5 g's worth, so a hard knock does not drag it along.
  float g[3] = {0, 0, 1};
  bool primed = false;
  uint32_t lastAt = 0;
  // Knocks.
  uint32_t knockFrom = 0, knockLast = 0;
  float knockPeak = 0;
  std::vector<Knock> ours;
  std::vector<Heard> heard;
  // Swings, and the stillness before them.
  bool still = false;
  uint32_t stillFrom = 0, stillSeen = 0;
  int sign[3] = {0, 0, 0};
  bool led[3] = {false, false, false};
  std::vector<uint32_t> swingAt[3];

  /** The movement in this sample: the sample less the average. */
  void movement(const float a[3], float hp[3]) {
    if (!primed) {
      for (int i = 0; i < 3; ++i) g[i] = a[i];
      primed = true;
    }
    for (int i = 0; i < 3; ++i) {
      hp[i] = a[i] - g[i];
      g[i] += 0.05f * std::max(-0.5f, std::min(0.5f, hp[i]));
    }
  }

  /** A short sharp spike in `mag`: it passes SOFT_G and falls under FALL of its peak within KNOCK_MAX_MS. */
  Knock knock(uint32_t now, float mag) {
    Knock none;
    if (knockFrom) {
      knockPeak = std::max(knockPeak, mag);
      if (mag < knockPeak * FALL) {
        Knock k;
        k.at = knockFrom;
        k.peak = knockPeak;
        knockLast = knockFrom;
        knockFrom = 0;
        return k;
      }
      if (now - knockFrom >= KNOCK_MAX_MS) {
        knockFrom = 0;
        knockLast = now;
      }
      return none;
    }
    if (mag >= SOFT_G && (knockLast == 0 || now - knockLast >= KNOCK_QUIET_MS)) {
      knockFrom = now ? now : 1;
      knockPeak = mag;
    }
    return none;
  }

  void forget(uint32_t now) {
    heard.erase(std::remove_if(heard.begin(), heard.end(),
                               [now](const Heard& h) { return h.used || now - h.at >= KEEP_MS; }),
                heard.end());
    ours.erase(std::remove_if(ours.begin(), ours.end(), [now](const Knock& k) { return now - k.at >= KEEP_MS; }),
               ours.end());
  }

  /** A knock of ours and one heard, close in time, loud, one side hard: the air of the band it was. Else empty. */
  std::string pair() {
    for (Heard& h : heard) {
      if (h.used || h.rssi < CLINK_RSSI) continue;
      for (size_t o = 0; o < ours.size(); ++o) {
        if (h.peak < HARD_G && ours[o].peak < HARD_G) continue;
        const int32_t dt = static_cast<int32_t>(h.at - ours[o].at);
        if (dt > static_cast<int32_t>(CLINK_WINDOW_MS) || dt < -static_cast<int32_t>(CLINK_WINDOW_MS)) continue;
        h.used = true;
        ours.erase(ours.begin() + static_cast<std::ptrdiff_t>(o));
        return h.air;
      }
    }
    return "";
  }

  /** Our own knock. */
  std::string felt(const Knock& k, uint32_t now) {
    forget(now);
    if (ours.size() >= 8) ours.erase(ours.begin());
    ours.push_back(k);
    return pair();
  }

  /** Another band's knock, `age` ms before `now`. Each is sent three times: the same one counts once. */
  std::string heardFrom(const std::string& air, uint8_t seq, int rssi, float peak, uint32_t age, uint32_t now) {
    forget(now);
    for (Heard& h : heard)
      if (h.seq == seq && h.air == air) {
        h.rssi = std::max(h.rssi, rssi);
        return pair();
      }
    if (heard.size() >= 8) heard.erase(heard.begin());
    Heard h;
    h.air = air;
    h.seq = seq;
    h.rssi = rssi;
    h.peak = peak;
    h.at = now - age;
    heard.push_back(h);
    return pair();
  }

  /**
   * A raised wave: SWINGS alternating swings past SWING_G on one axis within SWINGS_MS, the first of them
   * within LEAD_MS of the wrist having been still for STILL_MS. Dancing is never still that long.
   */
  bool waved(uint32_t now, const float hp[3]) {
    if (norm3(hp) < STILL_G) {
      if (!still) {
        still = true;
        stillFrom = now;
      }
      if (now - stillFrom >= STILL_MS) stillSeen = now ? now : 1;
    } else {
      still = false;
    }
    for (int a = 0; a < 3; ++a) {
      const int s = hp[a] > SWING_G ? 1 : hp[a] < -SWING_G ? -1 : 0;
      if (s == 0 || s == sign[a]) continue;
      sign[a] = s;
      std::vector<uint32_t>& at = swingAt[a];
      at.erase(std::remove_if(at.begin(), at.end(), [now](uint32_t t) { return now - t >= SWINGS_MS; }), at.end());
      if (at.empty()) led[a] = stillSeen && now - stillSeen <= LEAD_MS;  // a new run of swings
      at.push_back(now);
      if (static_cast<int>(at.size()) >= SWINGS) {
        const bool ok = led[a];
        for (int i = 0; i < 3; ++i) {
          swingAt[i].clear();
          sign[i] = 0;
        }
        if (ok) return true;
      }
    }
    return false;
  }
};

}  // namespace motion

/** A knock of this band's, for main.cpp to put on the air: its sequence, when it began, how hard. */
struct AirKnock {
  uint8_t seq = 0;
  uint32_t at = 0;
  float peak = 0;
};

class Wrist {
 public:
  explicit Wrist(const std::string& key) : key_(key), id_(idFor(key)) {}

  const std::string& id() const { return id_; }
  const std::string& secret() const { return secret_; }
  bool up() const { return link_.up(); }

  /** This boot's address on the air: the hello says it, so the relay knows whose beacons they are. */
  void setAir(const std::string& air) { air_ = air; }
  /** Whether to beacon and listen: on the relay, paired, and not in NOT NOW. */
  bool nearOn() const { return link_.up() && !secret_.empty() && current() != "notnow"; }
  /** Whether to read the accelerometer: on the meeting face for a clink, on SOMEONE WAVED for a raised wave. */
  bool motionOn(uint32_t now) const { return knocksOn(now) || (mode_ == WAVES && link_.up()); }

  /** One accelerometer sample, in g. A knock goes on the air and may pair into a clink; a wave becomes WAVING. */
  void sample(const float a[3], uint32_t now) {
    advance(now);
    if (motionOn(now)) {
      if (!reading_ || now - reading_->lastAt > motion::GAP_MS) reading_.reset(new motion::Reading());
      reading_->lastAt = now;
      float hp[3];
      reading_->movement(a, hp);
      if (mode_ == WAVES) {
        if (reading_->waved(now, hp)) {
          mode_ = WAVING;
          stepAt_ = now;
          react("waving");
        }
      } else {
        const motion::Knock k = reading_->knock(now, motion::norm3(hp));
        if (k.at) {
          AirKnock out;
          out.seq = ++knockSeq_;
          out.at = k.at;
          out.peak = k.peak;
          if (airKnocks_.size() >= 4) airKnocks_.erase(airKnocks_.begin());
          airKnocks_.push_back(out);
          clink(reading_->felt(k, now));
        }
      }
    }
    settle(now);
  }

  /** This band's knocks since last asked, for main.cpp to broadcast. */
  std::vector<AirKnock> airKnocks() {
    std::vector<AirKnock> out;
    out.swap(airKnocks_);
    return out;
  }

  /** Another band's knock heard over the air: `air` sent it, `age` ms before `now`, `peak` g hard. */
  void heardKnock(const std::string& air, uint8_t seq, int rssi, float peak, uint32_t age, uint32_t now) {
    advance(now);
    if (reading_ && knocksOn(now) && air != air_) clink(reading_->heardFrom(air, seq, rssi, peak, age, now));
    settle(now);
  }

  /** Somebody's: paired, or a phone asking about its number right now. A band nobody's turns itself off (IDLE_OFF_MS). */
  bool owned() const { return !secret_.empty() || show_.kind == "check"; }

  /** A battery reading. Low at 15% or below, again only after 20%; very low at 5% or below, again only after 10%. */
  void setBattery(int level, uint32_t now) {
    advance(now);
    battery_ = level >= 0 && level <= 100 ? level : -1;
    // Past both at once is still one warning: a moment plays one.
    if (battery_ >= 0) {
      if (battery_ <= 15 && armedLow_) {
        armedLow_ = false;
        warn(BATTERY);
      } else if (battery_ >= 20) {
        armedLow_ = true;
      }
      if (battery_ <= 5 && armedEmpty_) {
        armedEmpty_ = false;
        warn(BATTERY);
      } else if (battery_ >= 10) {
        armedEmpty_ = true;
      }
    }
    settle(now);
  }
  void setWifi(bool on) { wifi_ = on; }
  /** The relay answered a ping, or anything else was heard. */
  void heard(uint32_t now) { link_.heard(now); }

  /** Everything to send since the last take: frame text, "DROP" to drop the socket, or "SETUP" to start Wi-Fi setup. */
  std::vector<std::string> take() {
    std::vector<std::string> o;
    o.swap(out_);
    return o;
  }

  /** The names of the sounds due to start since the last ask: the player plays the newest. */
  std::vector<std::string> sounds() {
    std::vector<std::string> d;
    d.swap(due_);
    return d;
  }

  void keyDown(int k, uint32_t now) {
    advance(now);
    Key& s = k == 1 ? k1_ : k2_;
    if (s.down) return;
    s.down = true;
    s.since = now;
    s.fired = false;
    // A raised wave not yet gone: any key stops it. Nothing is sent, and the hold this starts is not NOT NOW.
    if (mode_ == WAVING) {
      rest();
      s.fired = true;
      settle(now);
      return;
    }
    // Any KEY1 press-down freezes a choice at once: no commit can fire.
    if (k == 1 && (mode_ == LOOK || mode_ == CHOOSING)) frozen_ = true;
    // FACE going down on UNPAIR?, COMING?, FINISH? or HELP? calls it off.
    if (k == 1 && mode_ == ASKING) rest();
    if (k == 1) awayKey_ = false;
    // During a wave's flashes a key only ticks: a meeting calling underneath is answered after them.
    const bool whole = waveFlashing(now);
    // The key that answers a call only answers: letting it go, or holding it, does nothing more.
    if (blinking(now) && !whole) {
      calling_ = false;
      s.fired = true;
    } else if (pairingFace(now)) {
      // On the letters or the check a key says where to go, and lights the letters again; nothing more —
      // except FACE on the check, which may yet be held to turn it away.
      s.fired = !(k == 1 && show_.kind == "check");
      if (!s.fired) awayKey_ = true;  // SIDE going down meanwhile leaves a FACE hold as it is
      hintUntil_ = now + HINT_MS;
      if (show_.kind == "pairing") litUntil_ = now + PAIR_AWAKE_MS;
    } else if (k == 1 && (mode_ == REST || mode_ == RESULT) && finishFace(now)) {
      awayKey_ = true;  // FACE on FINISH?: held, it says not yet; let go sooner, it only wakes
    }
    // Every press is heard as it goes down; NOT NOW is silent. A tick does not end a wave's flashes.
    if (!silent_) {
      if (!whole) react("tick");
      else if (soundOn_) due_.push_back("tick");
    }
    settle(now);
  }

  /** Both keys went down together: the power-off hold (PowerOff below). Neither does anything of its own after. */
  void bothDown(uint32_t now) {
    advance(now);
    k1_.fired = k2_.fired = true;
    awayKey_ = false;
    settle(now);
  }

  void keyUp(int k, uint32_t now) {
    advance(now);
    Key& s = k == 1 ? k1_ : k2_;
    if (!s.down) return;
    s.down = false;
    // FACE let go on the check before HOLD_MS: it said where to go as it went down, and does nothing more.
    if (k == 1 && awayKey_) {
      awayKey_ = false;
      if (finishFace(now)) wake(now);
    } else if (!s.fired && !waveFlashing(now)) {
      if (mode_ == WAVES) {
        rest();  // in the wave face a press of either key closes it; SIDE never starts the chooser there
      } else if (k == 2) {
        step(now);
      } else if (opensWaves()) {
        mode_ = WAVES;
        stepAt_ = now;
      } else {
        // Pressed again while its words are up, FACE says the time; once more, and the words are back.
        const bool again = mode_ == REST && !frozen_ && static_cast<int32_t>(wakeUntil_ - now) > 0;
        if (frozen_) rest();
        wake(now);
        clockUp_ = again && !clockUp_ && clockFace(now);
      }
    }
    settle(now);
  }

  void linkUp(uint32_t now) {
    advance(now);
    if (link_.stale(now)) haveShow_ = false;
    link_.opened(now);
    warnedReach_ = false;  // it has the relay again
    // A hold not yet heard rides on the hello: the relay applies it before anything else.
    const bool quiet = quiet_.dark();
    if (quiet) quiet_.sent(now);
    out_.push_back(helloFrame(id_, key_, battery_, secret_, quiet, air_));
    settle(now);
  }

  void linkDown(uint32_t now) {
    advance(now);
    closed(now);
    settle(now);
  }

  void frame(const std::string& text, uint32_t now) {
    advance(now);
    heardFrame(text, now);
    settle(now);
  }

  void tick(uint32_t now) {
    advance(now);
    ticked(now);
    listen(now);
    settle(now);
  }

  /** Whether to have the microphone open: a lit card could pulse, the switch is on, and it is not NOT NOW (beat §2). */
  bool listening(uint32_t now) const {
    return beatOn_ && !calmOn_ && haveShow_ && lit(show_) && show_.kind != "meet" && !link_.stale(now) && current() != "notnow";
  }

  /** One block of the microphone's five levels, and the time it ends. Not listening, it is not heard (beat §2). */
  void hear(const BandLevels& levels, uint32_t now) {
    listen(now);
    if (!tracker_) return;
    tracker_->hear(levels, now);
    for (const BeatPulse& p : tracker_->take()) {
      if (pulsesN_ == 2) {
        pulses_[0] = pulses_[1];
        pulsesN_ = 1;
      }
      pulses_[pulsesN_++] = p;
    }
  }

  /** The microphone's delay from a sound to the block that hears it, in ms: this model's. */
  void setMicLatency(double ms) {
    micLatency_ = ms;
    if (tracker_) tracker_->setLatency(ms);
  }

  /** The beat's period in ms once the band has it, and 0 before: for the console. */
  double beatPeriod() const { return tracker_ && tracker_->locked() ? tracker_->period() : 0; }

 private:
  void heardFrame(const std::string& text, uint32_t now) {
    link_.heard(now);
    Frame f;
    if (!readFrame(text, f)) return;
    if (f.t == "paired" && f.hasSecret) {
      secret_ = f.secret;
      return;
    }
    if (f.t == "set" && f.hasOk && !f.ok) {
      if (mode_ == SENDING) result(now, f.why == "changed" ? "CHANGED" : "NOT SENT");
      return;
    }
    // The relay's answer to a wave back. Landed: the face rests, and the meeting, if it made one, comes as a show.
    if (f.t == "wave" && f.hasOk) {
      if (mode_ == WAVEBACK) {
        if (f.ok) rest();
        else result(now, f.why == "changed" ? "CHANGED" : "NOT SENT");
      }
      return;
    }
    // The relay's answer to a found. Taken: the face rests, and FOUND: WAITING, or the found itself, comes as a show.
    if (f.t == "found" && f.hasOk) {
      if (mode_ == FOUND) {
        if (f.ok) rest();
        else result(now, "NOT SENT");
      }
      return;
    }
    // The relay's answer to a LET'S FINISH ask: it reached the other person, or it did not.
    if (f.t == "finish" && f.hasOk) {
      if (mode_ == FINISHING) result(now, f.ok ? "ASKED" : "NOT SENT");
      return;
    }
    // The relay's answer to HELP: the venue's team has it, or it does not.
    if (f.t == "help" && f.hasOk) {
      if (mode_ == HELPING) result(now, f.ok ? "ASKED" : "NOT SENT");
      return;
    }
    // The relay's answer to COMING: the other person has been told, or not.
    if (f.t == "way" && f.hasOk) {
      if (mode_ == COMING) result(now, f.ok ? "TOLD" : "NOT SENT");
      return;
    }
    if (f.t != "show" || !f.hasShow) return;
    // Reactions come from changes; a show that differs only in its sound switch is no change.
    const bool same = haveShow_ && show_ == f.show;
    const bool wasCheck = haveShow_ && show_.kind == "check";
    const std::string wasKind = haveShow_ ? show_.kind : std::string();
    const std::string wasBig = haveShow_ ? show_.big : std::string();
    const std::string wasNumber = haveShow_ ? show_.number : std::string();
    const bool wasSilent = silent_;
    show_ = f.show;
    haveShow_ = true;
    waves_ = f.waves;
    // A FACE hold on the check, or on FINISH?, ends with that face: letting go, or holding on, does nothing more.
    if (awayKey_ && (show_.kind != wasKind || show_.big != wasBig || show_.number != wasNumber)) {
      awayKey_ = false;
      k1_.fired = true;
    }
    // A show's own switch counts for what it causes.
    if (f.sound >= 0) soundOn_ = f.sound == 1;
    if (f.beat >= 0) beatOn_ = f.beat == 1;
    if (f.calm >= 0) calmOn_ = f.calm == 1;
    if (f.slow >= 0) slowOn_ = f.slow == 1;
    // The venue's time, in minutes past midnight: the band counts on from it.
    if (f.clock >= 0) {
      clockMin_ = f.clock;
      clockAt_ = now;
    }
    if (show_.kind == "pairing") {
      // Unpaired, or nobody came for it: the band is nobody's, so NOT NOW is over and no meeting is anyone's.
      const bool wasPaired = !secret_.empty();
      secret_.clear();
      silent_ = false;
      called_.clear();
      calling_ = false;
      waveSeq_ = 0;
      waveOwed_ = false;
      if (wasCheck) react("fall", nullptr, 1);    // the check ended without YES
      if (wasPaired) playWarn();                  // unpaired; the letters end any choice, so at once
      soundOn_ = true;                            // after the letters' own reactions
      beatOn_ = true;
      calmOn_ = false;
      slowOn_ = false;
      // New letters light for PAIR_AWAKE_MS; the same letters again (a reconnect) do not.
      if (show_.code != pairCode_) {
        pairCode_ = show_.code;
        litUntil_ = now + PAIR_AWAKE_MS;
      }
    } else {
      pairCode_.clear();
    }
    // The waiting face lights when waiting starts. Losing the relay does not end it; any other show does.
    if (show_.kind != "waiting") {
      waiting_ = false;
      warnedWait_ = false;
    } else if (!waiting_) {
      waiting_ = true;
      waitAt_ = now;
      litUntil_ = now + PAIR_AWAKE_MS;
    }
    quiet_.shown(show_);
    // NOT NOW's silence starts and ends only with a show about the person (rule 1).
    if (personal()) {
      if (show_.quiet) silent_ = true;
      else if (!quiet_.dark()) silent_ = false;
      // A show about the person that is not a meeting ends a call and forgets its number.
      if (show_.kind != "meet") {
        called_.clear();
        calling_ = false;
      }
    }
    if (mode_ == LOOK || mode_ == CHOOSING || mode_ == ASKING) {
      // A show not about the person, or one whose rev moved, cancels the choice.
      if (!personal() || show_.rev != basis_) rest();
    } else if (mode_ == UNPAIRING && !personal()) {
      rest();  // unpaired: the letters are the answer
    } else if (mode_ == SENDING && personal() && show_.rev > basis_ && show_.armed == choice_ && !show_.quiet) {
      result(now, "SET");
    } else if ((mode_ == WAVES || mode_ == WAVING) && !waiting()) {
      rest();  // the wave face follows the shows: nobody left waiting, off SAY HI, or not about the person
    }
    // Away starts at an away show and ends at one that is not; the same again after a reconnect is no change.
    if (!show_.away) {
      warnedAway_ = false;
    } else if (!warnedAway_) {
      warnedAway_ = true;
      warn(AWAY);
    }
    // NOT NOW is over: what came up in it plays once, after this moment's own reactions (rule 1).
    if (wasSilent && !silent_) payOwed();
    // A wave newer than any called for calls; either way the number moves up (waves §3).
    const bool newer = waves_.seq > waveSeq_;
    if (newer) waveSeq_ = waves_.seq;
    if (silent_) return;
    // A show that differs only in its sound or its waves is no change.
    if (!same) {
      if (show_.kind == "check") {
        react("ask", "check", 1);
      } else if (show_.kind == "finish") {
        react("ask", "finish", 1);  // the other person asked to finish: answered here or on the phone
      } else if (show_.kind == "test") {
        react("up", nullptr, 1);  // paired, or TEST THE LIGHT: the white face is its flash
      } else if (show_.kind == "meet" && show_.big != called_) {
        // A number not yet called for calls until it is answered (rule 4).
        react("jingle", nullptr, 1);
        called_ = show_.big;
        calling_ = true;
        callAt_ = now;
      }
    }
    // Found by both (found §2): a number not yet played for plays once, in the meeting's card. A show about the
    // person that names none is past FOUND_SHOW_MS, and the same number may then play for another meeting.
    if (f.found.n && f.found.n != foundPlayed_) {
      foundPlayed_ = f.found.n;
      react("found", "found", 1, f.found.intent);
    } else if (!f.found.n && personal()) {
      foundPlayed_ = 0;
    }
    // The opener its person called: once a naming, in FIRST SONG's colour. Past CALLED_SHOW_MS a show names none.
    if (f.calledIt && f.calledIt != calledItPlayed_) {
      calledItPlayed_ = f.calledIt;
      react("calledit", "calledit", 1);
    } else if (!f.calledIt && personal()) {
      calledItPlayed_ = 0;
    }
    // A LET'S GUESS answer: once each, right or wrong. Past GUESSED_SHOW_MS a show names none.
    if (f.guessed.n && f.guessed.n != guessedPlayed_) {
      guessedPlayed_ = f.guessed.n;
      react(f.guessed.right ? "right" : "wrong", f.guessed.right ? "right" : "wrong", 1);
    } else if (!f.guessed.n && personal()) {
      guessedPlayed_ = 0;
    }
    // LET'S FINISH: a meeting finished plays once on both bands; the other's not yet once on the asker's.
    if (f.finished && f.finished != finishedPlayed_) {
      finishedPlayed_ = f.finished;
      react("up", "finish", 1);
    } else if (!f.finished && personal()) {
      finishedPlayed_ = 0;
    }
    if (f.notYet && f.notYet != notYetPlayed_) {
      notYetPlayed_ = f.notYet;
      react("fall", nullptr, 1);
    } else if (!f.notYet && personal()) {
      notYetPlayed_ = 0;
    }
    // The venue said something (a notice, or that help is on the way): once each, and the face wakes to say so.
    if (f.news && f.news != newsPlayed_) {
      newsPlayed_ = f.news;
      react("news", "news", 1);
      wake(now);
    } else if (!f.news && personal()) {
      newsPlayed_ = 0;
    }
    // After a meeting's jingle. A wave call already under way takes the new wave in; the open wave face counts it.
    if (newer && !waveCalling() && mode_ != WAVES) callWave();
  }

  void ticked(uint32_t now) {
    if (calling_ && link_.stale(now)) calling_ = false;  // a show no longer believed calls no more
    // Out of reach: a paired band, STALE_MS without the relay. Waiting: STALE_MS after it began.
    if (!secret_.empty() && link_.stale(now) && !warnedReach_) {
      warnedReach_ = true;
      warn(REACH);
    }
    if (waiting_ && now - waitAt_ >= STALE_MS && !warnedWait_) {
      warnedWait_ = true;
      warn(WAIT);
    }
    switch (link_.tick(now)) {
      case Link::DROP:
        out_.push_back("DROP");
        closed(now);
        break;
      case Link::PING:
        out_.push_back(PING_FRAME);
        break;
      default:
        break;
    }
    if (k1_.down && !k1_.fired && now - k1_.since >= HOLD_MS) {
      k1_.fired = true;
      if (awayKey_) turnAway(now);
      else hold(now);
    }
    // A SIDE hold that comes due during a wave's flashes does nothing else.
    if (k2_.down && !k2_.fired && now - k2_.since >= HOLD_MS) {
      k2_.fired = true;
      if (!waveFlashing(now)) sideHeld(now);
    }
    if (quiet_.due(link_.up())) {
      out_.push_back(HOLD_FRAME);
      quiet_.sent(now);
    }
    quiet_.tick(now);
    if ((mode_ == LOOK || mode_ == WAVES || mode_ == ASKING) && now - stepAt_ >= paced(CHOOSE_MS)) {
      rest();
    } else if (mode_ == WAVING && now - stepAt_ >= motion::TAKE_BACK_MS) {
      waveBack(now);
    } else if (mode_ == CHOOSING && !frozen_) {
      if (!fromQuiet_ && now - stepAt_ >= paced(COMMIT_MS)) commit(now);
      else if (fromQuiet_ && now - stepAt_ >= paced(CHOOSE_MS)) rest();
    } else if (mode_ == SENDING && now - sentAt_ >= CONFIRM_MS) {
      result(now, "NOT SENT");
      // Drop the socket: a set stuck in it can no longer land, and the next hello's show is the truth.
      if (link_.up()) {
        out_.push_back("DROP");
        closed(now);
      }
      // Hiding may arrive late; showing may not. Leaving NOT NOW failed, so hold it again.
      if (fromQuiet_) quiet_.held();
    } else if ((mode_ == WAVEBACK || mode_ == FOUND || mode_ == UNPAIRING || mode_ == FINISHING ||
                mode_ == HELPING || mode_ == COMING) &&
               now - sentAt_ >= CONFIRM_MS) {
      // As for a choice: NOT SENT, and the socket dropped, so a wave, a found, an unpair or a finish stuck in it can no
      // longer land.
      result(now, "NOT SENT");
      if (link_.up()) {
        out_.push_back("DROP");
        closed(now);
      }
    } else if (mode_ == RESULT && static_cast<int32_t>(now - resultUntil_) >= 0) {
      rest();
    }
  }

 public:
  Screen face(uint32_t now) const {
    Screen f;
    if (mode_ == LOOK) {
      const std::string cur = current();
      if (!link_.up()) f = noSignal();
      else if (cur == "notnow") f = words("NOT NOW", "SIDE TO CHANGE", "black", "text2", LIGHT_AWAKE);
      else if (cur == "off") f = words("READY", "SIDE TO CHANGE", "black", "text2", LIGHT_AWAKE);
      else f = words(cardWords(cur), "SIDE TO CHANGE", cur, "ink", LIGHT_FULL);
    } else if (mode_ == CHOOSING || mode_ == SENDING) {
      const char* small = mode_ == SENDING ? "SENDING" : fromQuiet_ ? "HOLD SIDE TO SHOW" : "SIDE: NEXT";
      f = preview_ == "off"      ? words("OFF", small, "black", "text2", LIGHT_AWAKE)
          : preview_ == "unpair" ? words("UNPAIR", small, "black", "text2", LIGHT_AWAKE)
          : preview_ == "finish" ? words("FINISH", small, "black", "finish", LIGHT_AWAKE)
          : preview_ == "way"    ? words(show_.here ? "HERE" : "COMING", small, "black", "text2", LIGHT_AWAKE)
          : preview_ == "help"   ? words("GET HELP", small, "black", "text2", LIGHT_AWAKE)
                                 : words(cardWords(preview_), small, "black", preview_, LIGHT_AWAKE);
    } else if (mode_ == ASKING) {
      f = words(asking_ == "finish" ? "FINISH?" : asking_ == "help" ? "GET HELP?" : asking_ == "way" ? (askHere_ ? "HERE?" : "COMING?") : "UNPAIR?", "HOLD SIDE: YES", "black", "text2", LIGHT_AWAKE);
    } else if (mode_ == UNPAIRING) {
      f = words("UNPAIR", "SENDING", "black", "text2", LIGHT_AWAKE);
    } else if (mode_ == FINISHING) {
      f = words("FINISH", "SENDING", "black", "text2", LIGHT_AWAKE);
    } else if (mode_ == HELPING) {
      f = words("GET HELP", "SENDING", "black", "text2", LIGHT_AWAKE);
    } else if (mode_ == COMING) {
      f = words(askHere_ ? "HERE" : "COMING", "SENDING", "black", "text2", LIGHT_AWAKE);
    } else if (mode_ == WAVES) {
      // As the chooser shows HI, in its own words: that someone waved, and how many wait. Never who.
      const std::string count = waves_.n > 9 ? "9+" : std::to_string(waves_.n);
      f = words("SOMEONE WAVED", waves_.n > 1 ? count + " WAITING - HOLD SIDE" : "HOLD SIDE: WAVE BACK", "black", "hi",
                LIGHT_AWAKE);
    } else if (mode_ == WAVING) {
      f = words("WAVING", "HOLD FACE: STOP", "black", "hi", LIGHT_AWAKE);
    } else if (mode_ == WAVEBACK) {
      f = words("WAVE BACK", "SENDING", "black", "hi", LIGHT_AWAKE);
    } else if (mode_ == FOUND) {
      f = restFace(now, true);  // the meeting face, while its found is on the way
      f.small = "SENDING";
    } else {
      f = restFace(now, static_cast<int32_t>(wakeUntil_ - now) > 0 || mode_ == RESULT);
      if (mode_ == RESULT) f.small = word_;
      else if (listening(now)) f = pulsed(f, now);
    }
    if (k1_.down && !k1_.fired && now - k1_.since >= BAR_MS) {
      f.small = "KEEP HOLDING";
      f.bar = std::min<int>(99, static_cast<int>((now - k1_.since) * 100 / HOLD_MS));
      if (f.light < LIGHT_AWAKE) f.light = LIGHT_AWAKE;
    }
    // A call blinks: the meeting face as it is, then off. A flash, while it lasts, is drawn over it.
    if (!calmOn_ && blinking(now) && (now - callAt_) % (2 * BLINK_MS) >= BLINK_MS) f.light = LIGHT_OFF;
    return withCorner(flashOver(f, now), battery_);
  }

 private:
  /**
   * Not listening, the band forgets the beat it had: its microphone is closed. The tracker is made only while it
   * listens, and let go after: its 6 KB are heap a wristband needs for its relay's TLS handshake.
   */
  void listen(uint32_t now) {
    if (listening(now)) {
      if (!tracker_) {
        tracker_.reset(new BeatTracker());
        tracker_->setLatency(micLatency_);
      }
    } else if (tracker_) {
      tracker_.reset();
      pulsesN_ = 0;
    }
  }

  /** A lit card at rest, on the beat: its light falls from full to half over each pulse, for a beat (beat §1). */
  Screen pulsed(Screen f, uint32_t now) const {
    const BeatPulse* p = nullptr;
    for (size_t i = 0; i < pulsesN_; ++i) {
      if (pulses_[i].at <= now) p = &pulses_[i];
    }
    if (p && now - p->at < p->period) f.light = static_cast<uint8_t>(pulseLight(f.light, now - p->at, p->period));
    return f;
  }

  /** A flash, step by step: on is its colour at full light and nothing else; off is the backlight off. */
  Screen flashOver(Screen f, uint32_t now) const {
    if (!playingOn_ || !playing_.flash) return f;
    const Flash& fl = *playing_.flash;
    const uint32_t t = now - playing_.at;
    if (static_cast<int32_t>(t) < 0 || t >= flashMs(&fl)) return f;
    // Calm: the same colour for the same time, without going dark in between.
    if (calmOn_ || t % (uint32_t(fl.on) + fl.off) < fl.on) {
      Screen on;
      on.field = playing_.colour;
      on.ink = "ink";
      on.light = LIGHT_FULL;
      return on;
    }
    f.light = LIGHT_OFF;
    return f;
  }

 private:
  enum Mode { REST, LOOK, CHOOSING, SENDING, RESULT, WAVES, WAVEBACK, FOUND, WAVING, ASKING, UNPAIRING, FINISHING, HELPING, COMING };
  struct Key {
    bool down = false;
    bool fired = false;
    uint32_t since = 0;
  };
  /** One reaction. cls: 0 a key or a result, 1 a call, 2 a warning. `whole`: a wave's flashes, which no key ends. */
  struct Reaction {
    const char* sound = nullptr;
    const Flash* flash = nullptr;
    std::string colour;
    int cls = 0;
    bool audible = true;
    bool whole = false;
    uint32_t at = 0, until = 0;
  };

  /** A reaction of this moment. `card`: the colour a "set" or "found" flash takes. */
  void react(const char* sound, const char* flash = nullptr, int cls = 0, const std::string& card = "") {
    Reaction r;
    r.sound = sound;
    r.flash = flash ? flashFor(flash) : nullptr;
    if (r.flash) r.colour = std::string(r.flash->colour) == "card" ? (card.empty() ? "white" : card) : r.flash->colour;
    r.cls = cls;
    r.audible = soundOn_;
    r.whole = flash && std::string(flash) == "wave";
    moment_.push_back(r);
  }

  /** A wave's flashes are on the face: a key only ticks (waves decision 6). */
  bool waveFlashing(uint32_t now) const {
    return playingOn_ && playing_.whole && static_cast<int32_t>(now - (playing_.at + flashMs(playing_.flash))) < 0;
  }

  /** A wave call playing, waiting its turn, or owed: a new wave joins it. */
  bool waveCalling() const {
    if ((playingOn_ && playing_.whole) || waveOwed_) return true;
    for (const Reaction& r : queue_)
      if (r.whole) return true;
    for (const Reaction& r : moment_)
      if (r.whole) return true;
    return false;
  }

  /** A wave newer than any called for: hello, and its flashes now, or once the face rests (waves §1.2). */
  void callWave() {
    if (mode_ == REST) {
      react("hello", "wave", 1);
    } else {
      react("hello", nullptr, 1);
      waveOwed_ = true;
    }
  }

  void start(Reaction r, uint32_t at) {
    r.at = at;
    r.until = at + std::max(soundMs(r.sound), flashMs(r.flash));
    playing_ = r;
    playingOn_ = true;
    if (r.sound && r.audible) due_.push_back(r.sound);
  }

  /** A warning: orange twice with warn. One a moment, however many came up in it. */
  void playWarn() {
    for (const Reaction& r : moment_)
      if (r.cls == 2) return;
    react("warn", "warn", 2);
  }

  /** A warning came up. In NOT NOW, or while the face is not resting, it is owed (rules 1 and 6). */
  void warn(uint8_t w) {
    if (silent_ || mode_ != REST) owed_ |= w;
    else playWarn();
  }

  /** What is owed plays once, if any of it still holds. */
  void payOwed() {
    const bool holds = ((owed_ & REACH) && warnedReach_) || ((owed_ & WAIT) && warnedWait_) ||
                       ((owed_ & AWAY) && warnedAway_) || ((owed_ & BATTERY) && battery_ >= 0 && battery_ <= 15);
    if (holds) playWarn();
    owed_ = 0;
  }

  /** The end of a moment: its reactions go first, in order, and what was already waiting plays after them. */
  void settle(uint32_t now) {
    if (reading_ && !motionOn(now)) reading_.reset();  // the reading lives only while a face asks for it
    // A wave's flashes, or a warning, that waited for a choice play once the face rests.
    if (waveOwed_ && !silent_ && mode_ == REST) {
      waveOwed_ = false;
      react(nullptr, "wave", 1);
    }
    if (owed_ && !silent_ && mode_ == REST) payOwed();
    if (moment_.empty()) return;
    std::stable_sort(moment_.begin(), moment_.end(), [](const Reaction& a, const Reaction& b) { return a.cls < b.cls; });
    std::vector<Reaction> next(moment_.begin() + 1, moment_.end());
    next.insert(next.end(), queue_.begin(), queue_.end());
    queue_.swap(next);
    const Reaction first = moment_.front();
    moment_.clear();
    start(first, now);
  }

  /** Each reaction starts when the one before it ends. */
  void advance(uint32_t now) {
    while (playingOn_ && static_cast<int32_t>(now - playing_.until) >= 0) {
      const uint32_t at = playing_.until;
      playingOn_ = false;
      if (!queue_.empty()) {
        const Reaction next = queue_.front();
        queue_.erase(queue_.begin());
        start(next, at);
      }
    }
  }

  static Screen words(const std::string& big, const std::string& small, const std::string& field, const std::string& ink,
                      uint8_t light) {
    Screen s;
    s.big = big;
    s.small = small;
    s.field = field;
    s.ink = ink;
    s.light = light;
    return s;
  }

  bool personal() const { return haveShow_ && show_.hasArmed; }

  /** A call blinks on the resting face only: no look, choice, send or result on it. */
  bool blinking(uint32_t now) const {
    return calling_ && mode_ == REST && !link_.stale(now) && haveShow_ && show_.kind == "meet";
  }

  /** The letters or the check on the face: the band is nobody's yet, and a key only says where to go. */
  bool pairingFace(uint32_t now) const {
    return !link_.stale(now) && !quiet_.dark() && haveShow_ && (show_.kind == "pairing" || show_.kind == "check");
  }

  /** A meeting's number on the face, believed and not under NOT NOW: a SIDE hold there says found. A number is two digits. */
  bool meetingFace(uint32_t now) const {
    const std::string& n = show_.big;
    const bool number = n.size() == 2 && n[0] >= '1' && n[0] <= '9' && n[1] >= '0' && n[1] <= '9';
    return haveShow_ && show_.kind == "meet" && number && !link_.stale(now) && !quiet_.dark();
  }

  /** FINISH? on the face, believed and not under NOT NOW: the other person asked, and SIDE or FACE held answers. */
  bool finishFace(uint32_t now) const {
    return haveShow_ && show_.kind == "finish" && !link_.stale(now) && !quiet_.dark();
  }

  /** A time the wearer reads or decides in: twice as long for someone who asked for more of it. */
  uint32_t paced(uint32_t ms) const { return slowOn_ ? ms * 2 : ms; }

  /** A press shows the face for WAKE_MS; the waiting face, which sleeps, stays lit PAIR_AWAKE_MS from it. */
  void wake(uint32_t now) {
    wakeUntil_ = now + paced(WAKE_MS);
    if (haveShow_ && show_.kind == "waiting") litUntil_ = now + PAIR_AWAKE_MS;
  }

  /** NOT NOW (a hold not yet shown, or the relay's quiet), else what is armed, else "off". */
  std::string current() const {
    if (quiet_.dark() || (haveShow_ && show_.quiet)) return "notnow";
    return haveShow_ && !show_.armed.empty() ? show_.armed : "off";
  }

  /** Where a second press may say the time: on a card or READY and NOT NOW, never over a number or a question. */
  bool clockFace(uint32_t now) const {
    if (clockMin_ < 0 || !haveShow_ || link_.stale(now)) return false;
    if (show_.kind == "off") return !show_.away;
    return lit(show_) && show_.kind != "meet" && show_.kind != "finish" && show_.kind != "test";
  }
  std::string clockWords(uint32_t now) const {
    const uint32_t at = (static_cast<uint32_t>(clockMin_) + (now - clockAt_) / 60000u) % 1440u;
    const auto two = [](uint32_t n) { return std::string(n < 10 ? "0" : "") + std::to_string(n); };
    return two(at / 60) + ":" + two(at % 60);
  }

  std::string pct() const { return battery_ >= 0 ? std::to_string(battery_) + "%" : ""; }

  Screen noSignal() const {
    if (!wifi_) return words("NO WI-FI", "HOLD SIDE: SET UP", "black", "text2", LIGHT_AWAKE);
    return words("NO SIGNAL", pct().empty() ? "NO RELAY" : "NO RELAY - " + pct(), "black", "text2", LIGHT_AWAKE);
  }

  /** The face at rest: faceFor(), wordsFor() and lightFor(), as the relay's show has it. */
  Screen restFace(uint32_t now, bool awake) const {
    const Face f = faceFor(haveShow_ ? &show_ : nullptr, link_.stale(now), quiet_.dark());
    const Signal signal = !wifi_ ? Signal::NO_WIFI : link_.up() ? Signal::LIVE : Signal::NO_RELAY;
    const Words w = wordsFor(f, awake, battery_, signal);
    const Show& s = f.show;
    Screen out;
    out.big = w.big;
    out.small = w.small;
    if (clockUp_ && awake && clockFace(now)) {
      out.big = clockWords(now);
      out.small = pct();
    }
    out.light = lightFor(f, awake);
    out.field = s.kind == "test" ? "white" : s.kind == "finish" ? "finish" : lit(s) ? s.intent : "black";
    out.ink = s.kind == "test" || s.kind == "finish" || lit(s)   ? "ink"
              : s.kind == "pairing" || s.kind == "check" ? "white"
                                                         : "text2";
    if (s.kind == "pairing") out.code = s.code;
    // Rule 5, over what the relay says: a press on the letters or the check says where to go, and the
    // letters and the waiting face sleep. Asleep, only the light goes: the picture stays for the next press.
    if ((s.kind == "pairing" || s.kind == "check") && static_cast<int32_t>(hintUntil_ - now) > 0)
      out.small = "PAIR ON YOUR PHONE";
    if ((s.kind == "pairing" || s.kind == "waiting") && static_cast<int32_t>(now - litUntil_) >= 0)
      out.light = LIGHT_OFF;
    return out;
  }

  void rest() {
    mode_ = REST;
    frozen_ = false;
    preview_.clear();
    word_.clear();
  }

  void closed(uint32_t now) {
    link_.closed(now);
    quiet_.closed();
    if (mode_ == WAVES || mode_ == WAVING) rest();  // the wave face follows the link
  }

  /** Someone waits on the person showing SAY HI, as the show says. */
  bool waiting() const {
    return personal() && show_.armed == "hi" && !show_.quiet && waves_.n > 0 && !waves_.ref.empty();
  }

  /** A FACE press on the resting HI or meeting face, with someone waiting and the link up, opens the wave face. */
  bool opensWaves() const { return mode_ == REST && link_.up() && !quiet_.dark() && waiting(); }

  /**
   * FACE held on the check: its person did not ask for this number — someone who read the letters off the
   * wrist may be holding it open. The relay drops it only if it is still this number, and answers with letters.
   */
  void turnAway(uint32_t now) {
    awayKey_ = false;
    if (haveShow_ && show_.kind == "check") out_.push_back(refuseFrame(show_.big));
    else if (finishFace(now)) answerFinish(now, "no");  // FINISH?: not yet, instead of NOT NOW
  }

  void hold(uint32_t now) {
    quiet_.held();
    rest();
    wakeUntil_ = now;
    // Going into NOT NOW is the one sound it makes; a hold inside NOT NOW is silent.
    if (!silent_) react("down");
    silent_ = true;
    calling_ = false;  // NOT NOW ends a call
    waveOwed_ = false;
  }

  /** SET, CHANGED or NOT SENT on the face, with its sound and flash. In NOT NOW a failed try to come back is silent. */
  void result(uint32_t now, const char* w) {
    mode_ = RESULT;
    word_ = w;
    resultUntil_ = now + paced(RESULT_MS);
    preview_.clear();
    frozen_ = false;
    if (silent_) return;
    const std::string word = w;
    if (word == "SET") react("up", "set", 0, choice_);
    else if (word == "CHANGED") react("fall", "changed");
    else if (word == "ASKED" || word == "TOLD") react("up");  // LET'S FINISH reached the other person: their answer comes as a show
    else react("low", "notsent");
  }

  /** `held`: a KEY2 hold sends it at once, and says so with a double tick, except from NOT NOW, which is silent. */
  void commit(uint32_t now, bool held = false) {
    if (frozen_) return;
    // "In force" is checked again: a preview equal to what is armed sends nothing.
    if (preview_ == current() || !link_.up()) {
      rest();
      return;
    }
    // UNPAIR, COMING, FINISH and HELP are not sent on their own: they ask first, and only a SIDE hold there says yes.
    if (preview_ == "unpair" || preview_ == "way" || preview_ == "finish" || preview_ == "help") {
      asking_ = preview_;
      askHere_ = show_.here;
      askAbout_ = preview_ == "way" ? show_.way : show_.finish;
      mode_ = ASKING;
      stepAt_ = now;
      return;
    }
    choice_ = preview_ == "off" ? "" : preview_;
    out_.push_back("{\"t\":\"set\",\"intent\":" + (choice_.empty() ? std::string("null") : "\"" + choice_ + "\"") +
                   ",\"basis\":" + std::to_string(basis_) + "}");
    mode_ = SENDING;
    sentAt_ = now;
    if (held && !silent_) react("double");
  }

  /** A SIDE hold in the wave face: wave back to the newest waiting, from the state its show carried. */
  void waveBack(uint32_t now) {
    out_.push_back("{\"t\":\"wave\",\"ref\":\"" + waves_.ref + "\",\"basis\":" + std::to_string(show_.rev) + "}");
    mode_ = WAVEBACK;
    sentAt_ = now;
    react("double");
  }

  /** The meeting face, resting, on a paired band: knocks are read. */
  bool knocksOn(uint32_t now) const { return (mode_ == REST || mode_ == RESULT) && !secret_.empty() && meetingFace(now); }

  /**
   * Our knock paired with the band at `air`: the relay finds the meeting only if that band is the other person's
   * there, and marks it found only when that band says the same of us. Nothing on the face until it does.
   */
  void clink(const std::string& air) {
    if (air.empty() || !link_.up()) return;
    out_.push_back("{\"t\":\"clink\",\"air\":\"" + air + "\",\"number\":\"" + show_.big + "\"}");
    react("clink");
  }

  /** A SIDE hold on the meeting face: the two of them found each other. Out of reach, NOT SENT at once. */
  void sayFound(uint32_t now) {
    if (!link_.up()) {
      result(now, "NOT SENT");
      return;
    }
    out_.push_back("{\"t\":\"found\",\"number\":\"" + show_.big + "\"}");
    mode_ = FOUND;
    sentAt_ = now;
    react("double");
  }

  /** A SIDE hold on UNPAIR?: yes. The relay answers with letters; out of reach, NOT SENT at once. */
  void unpairNow(uint32_t now) {
    if (!link_.up()) {
      result(now, "NOT SENT");
      return;
    }
    out_.push_back("{\"t\":\"unpair\"}");
    mode_ = UNPAIRING;
    sentAt_ = now;
    react("double");
  }

  /** A SIDE hold on FINISH?: ask the other person, about the meeting the show offers. Out of reach, NOT SENT at once. */
  void finishNow(uint32_t now) {
    if (!link_.up()) {
      result(now, "NOT SENT");
      return;
    }
    if (show_.finish.empty() || show_.finish != askAbout_) {  // no longer offered, or another meeting's by now
      rest();
      return;
    }
    out_.push_back(finishFrame(show_.finish, "ask"));
    mode_ = FINISHING;
    sentAt_ = now;
    react("double");
  }

  /** A SIDE hold on HELP?: the venue's team is asked to come to this person. Out of reach, NOT SENT at once. */
  void helpNow(uint32_t now) {
    if (!link_.up()) {
      result(now, "NOT SENT");
      return;
    }
    if (!show_.help) {  // no team here to ask
      rest();
      return;
    }
    out_.push_back("{\"t\":\"help\"}");
    mode_ = HELPING;
    sentAt_ = now;
    react("double");
  }

  /** A SIDE hold on COMING?, or on HERE? once that was said: whoever this person is meeting is told. Out of reach, NOT SENT at once. */
  void comingNow(uint32_t now) {
    if (!link_.up()) {
      result(now, "NOT SENT");
      return;
    }
    if (show_.way.empty() || show_.way != askAbout_ || show_.here != askHere_) {  // no longer what was asked: found, over, moved, or said already
      rest();
      return;
    }
    out_.push_back("{\"t\":\"way\",\"number\":\"" + show_.way + "\"" + (askHere_ ? ",\"here\":true" : "") + "}");
    mode_ = COMING;
    sentAt_ = now;
    react("double");
  }

  /** Held on the asked face: yes (SIDE) or not yet (FACE). No waiting: the relay's next show is the answer. */
  void answerFinish(uint32_t now, const char* say) {
    if (!link_.up()) {
      result(now, "NOT SENT");
      return;
    }
    out_.push_back(finishFrame(show_.number, say));
    react("double");
  }

  /**
   * Where SIDE steps in the chooser: cardAfter(), with three between OFF and UNPAIR: COMING while someone is still
   * to be met, FINISH while the show offers a meeting, and HELP where the venue has a team.
   */
  std::string stepAfter(const std::string& from) const {
    if (from == "off" && !show_.way.empty()) return "way";
    if ((from == "off" || from == "way") && !show_.finish.empty()) return "finish";
    if ((from == "off" || from == "way" || from == "finish") && show_.help) return "help";
    if (from == "way" || from == "finish" || from == "help") return "unpair";
    return cardAfter(from, show_.closed);
  }

  /** A KEY2 press let go before HOLD_MS. */
  void step(uint32_t now) {
    if (k1_.down || frozen_ || mode_ == SENDING || mode_ == WAVEBACK || mode_ == UNPAIRING || mode_ == FINISHING || mode_ == HELPING || mode_ == COMING) return;
    // A SIDE press on UNPAIR?, COMING?, FINISH? or HELP? calls it off.
    if (mode_ == ASKING) {
      rest();
      wake(now);
      return;
    }
    if (mode_ == RESULT) rest();
    if (mode_ == REST) {
      wake(now);
      if (!personal() || finishFace(now)) return;  // not about the person, or FINISH? to answer: KEY2 only wakes
      mode_ = LOOK;
      stepAt_ = now;
      basis_ = show_.rev;
      return;
    }
    if (!link_.up()) return;  // offline, KEY2 changes nothing
    if (mode_ == LOOK) {
      const std::string cur = current();
      fromQuiet_ = cur == "notnow";
      preview_ = fromQuiet_ ? backTo(show_.was, show_.closed) : stepAfter(cur);   // out of NOT NOW: the card they had
      // From READY, the first card, not COMING, FINISH, HELP or UNPAIR.
      if (preview_ == "unpair" || preview_ == "way" || preview_ == "finish" || preview_ == "help") preview_ = cardAfter("unpair", show_.closed);
      mode_ = CHOOSING;
      stepAt_ = now;
      return;
    }
    preview_ = stepAfter(preview_);
    stepAt_ = now;
  }

  /** KEY2 held for HOLD_MS: send now in a choice; with no preview yet, only wake. */
  void sideHeld(uint32_t now) {
    if (k1_.down || frozen_) return;
    // With no Wi-Fi, once the face says so, the hold asks for Wi-Fi setup: "SETUP" in what is taken, which
    // main.cpp answers by starting again as a Wi-Fi of its own. Not while a show is still believed: a blip
    // in the Wi-Fi under a meeting leaves its FOUND hold alone.
    if (!wifi_ && !link_.up() && (link_.stale(now) || mode_ == LOOK)) {
      out_.push_back("SETUP");
      return;
    }
    if (mode_ == ASKING) { if (asking_ == "finish") finishNow(now); else if (asking_ == "help") helpNow(now); else if (asking_ == "way") comingNow(now); else unpairNow(now); }
    else if (mode_ == CHOOSING) commit(now, true);
    else if (mode_ == WAVES) waveBack(now);
    else if (mode_ == LOOK) { if (!comeBack(now)) stepAt_ = now; }
    else if ((mode_ == REST || mode_ == RESULT) && finishFace(now)) answerFinish(now, "yes");
    else if ((mode_ == REST || mode_ == RESULT) && meetingFace(now)) sayFound(now);
    else if (mode_ == REST || mode_ == RESULT) { step(now); if (mode_ == LOOK) comeBack(now); }
  }

  /**
   * In NOT NOW one SIDE hold comes back, as the phone says (F11): the card they had (N3), or else the first open
   * card, sent at once. Stray presses still only look, and a NOT NOW the relay has not yet heard is not undone by the next hold.
   */
  bool comeBack(uint32_t now) {
    if (current() != "notnow" || quiet_.dark()) return false;
    step(now);
    if (mode_ != CHOOSING) return false;
    commit(now, true);
    return true;
  }

  std::string key_, id_, secret_, air_;
  int battery_ = -1;
  bool wifi_ = true;
  Link link_;
  Quiet quiet_;
  Show show_;
  bool haveShow_ = false;
  Key k1_, k2_;
  Mode mode_ = REST;
  std::string preview_, choice_, word_;
  std::string asking_;  // what ASKING asks about: "unpair" or "finish"
  std::string askAbout_;  // the number of the meeting COMING? or FINISH? is about, as it was when the question came up
  bool askHere_ = false;  // whether what is asked is HERE?, not COMING?: as it was when the question came up
  bool fromQuiet_ = false, frozen_ = false;
  uint32_t wakeUntil_ = 0, stepAt_ = 0, sentAt_ = 0, resultUntil_ = 0;
  int64_t basis_ = 0;
  std::vector<std::string> out_;
  // Reactions (rule 6): this input's, not yet in order; the one playing; those waiting their turn.
  std::vector<Reaction> moment_, queue_;
  Reaction playing_;
  bool playingOn_ = false;
  std::vector<std::string> due_;
  bool soundOn_ = true;  // the person's switch, as the last show that said it had it (rule 3)
  bool silent_ = false;  // NOT NOW, for the sake of silence (rule 1)
  bool calmOn_ = false;  // the person's calm switch, the same way: a call is one steady colour, and nothing blinks
  bool slowOn_ = false;  // the person's more-time switch, the same way: paced()
  bool beatOn_ = true;   // the person's beat switch, as the last show that said it had it (beat §1)
  // The beat (beat §2): the tracker while it listens, the microphone's delay, and its last two pulses, the newer
  // perhaps due.
  std::unique_ptr<BeatTracker> tracker_;
  std::unique_ptr<motion::Reading> reading_;
  std::vector<AirKnock> airKnocks_;
  uint8_t knockSeq_ = 0;
  double micLatency_ = 0;
  BeatPulse pulses_[2] = {};
  size_t pulsesN_ = 0;
  // The meeting call (rule 4): the number last called for, whether it still calls, and since when.
  std::string called_;
  bool calling_ = false;
  uint32_t callAt_ = 0;
  // Waves: who waits, as the last show said; the newest wave number called for (the relay's clock, past 32
  // bits); and a call's flashes, owed until the face rests.
  Waves waves_;
  int64_t waveSeq_ = 0;
  bool waveOwed_ = false;
  // Found by both (found §2): the number last played for, until a show about the person names none.
  int64_t foundPlayed_ = 0;
  // The opener its person called (FIRST SONG?): when the naming last played for was, until a show about them names none.
  int64_t calledItPlayed_ = 0;
  int64_t newsPlayed_ = 0;
  int64_t guessedPlayed_ = 0;  // LET'S GUESS: how many answers had played, until a show about the person names none
  // LET'S FINISH: when the finish and the not yet last played for were, until a show about the person names none.
  int64_t finishedPlayed_ = 0, notYetPlayed_ = 0;
  // Rule 5: the letters and the waiting face sleep. Until when they are lit, which letters lit them, when
  // waiting began, and until when a press says where to go.
  int clockMin_ = -1;       // the venue's time as last said, in minutes past midnight; -1 while it has not been
  uint32_t clockAt_ = 0;    // when that was
  bool clockUp_ = false;    // FACE pressed again: the time is on the face
  uint32_t litUntil_ = 0;
  std::string pairCode_;
  bool waiting_ = false;
  uint32_t waitAt_ = 0;
  uint32_t hintUntil_ = 0;
  // FACE went down on the check, or on FINISH?: held to HOLD_MS it turns the check away or says not yet, and it ends
  // with that face.
  bool awayKey_ = false;
  // Rule 7: each warning plays once per change. Which have played (true while their condition holds), which
  // battery thresholds are armed, and which came up in NOT NOW or during a choice and are owed, by bit.
  enum Warning : uint8_t { REACH = 1, WAIT = 2, AWAY = 4, BATTERY = 8 };
  bool warnedReach_ = false, warnedWait_ = false, warnedAway_ = false;
  bool armedLow_ = true, armedEmpty_ = true;
  uint8_t owed_ = 0;
};

// ---------- which way up (docs/superpowers/specs/2026-09-28-wrist-landscape-design.md §2) ----------

// A band's face reads from one of its two landscape sides: the USB-C socket to
// the left of the words, or to their right. The side is held, and the power
// button turns it over. It is not worked out from the accelerometer: a watch
// face is seen from above, and gravity cannot say which edge is nearer the
// eyes (measured on the owner's wrist, 28 Sep 2026; the spec has the numbers).

/** `turn` on the console: 0 for usb-left, 1 for usb-right, -1 for anything else. (Not `word`: Arduino.h defines that.) */
inline int turnNamed(const std::string& name) {
  if (name == "usb-left") return 0;
  if (name == "usb-right") return 1;
  return -1;
}

inline const char* turnName(bool usbRight) { return usbRight ? "usb-right" : "usb-left"; }

/** Standard base64, padded: how `snap` sends a frame over the console. */
inline std::string toBase64(const uint8_t* bytes, size_t n) {
  static const char ALPHABET[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  std::string out;
  out.reserve((n + 2) / 3 * 4);
  for (size_t i = 0; i < n; i += 3) {
    const uint32_t v = (static_cast<uint32_t>(bytes[i]) << 16) | (i + 1 < n ? static_cast<uint32_t>(bytes[i + 1]) << 8 : 0) |
                       (i + 2 < n ? static_cast<uint32_t>(bytes[i + 2]) : 0);
    out += ALPHABET[(v >> 18) & 63];
    out += ALPHABET[(v >> 12) & 63];
    out += i + 1 < n ? ALPHABET[(v >> 6) & 63] : '=';
    out += i + 2 < n ? ALPHABET[v & 63] : '=';
  }
  return out;
}

// ---------- the serial console ----------

/** A line typed at the serial console: its first word, lower-cased, and everything after the space that ends it. */
struct Command {
  std::string verb, arg;
};

inline Command readCommand(const std::string& line) {
  std::string s = line;
  while (!s.empty() && (s.back() == '\r' || s.back() == '\n')) s.pop_back();
  const size_t a = s.find_first_not_of(" \t");
  if (a == std::string::npos) return {};
  const size_t sp = s.find(' ', a);
  Command c;
  c.verb = s.substr(a, sp == std::string::npos ? std::string::npos : sp - a);
  for (char& ch : c.verb)
    if (ch >= 'A' && ch <= 'Z') ch = static_cast<char>(ch - 'A' + 'a');
  if (sp != std::string::npos) c.arg = s.substr(sp + 1);
  return c;
}

/**
 * A key pressed from the USB console, as a finger would: `press face` or
 * `press side` is let go before any bar shows, `hold face` or `hold side` just
 * after the hold. Only the cable reaches the console, and whoever holds the
 * cable holds the band: this is for testing on a real band without hands.
 */
constexpr uint32_t PRESS_MS = 120;
constexpr uint32_t PRESS_HOLD_MS = HOLD_MS + 200;

// ---------- turning the band off ----------
//
// A band left on in a bag drains all week: Wi-Fi, the beacon and the socket never rest. Off is the power chip's own
// off (the AXP192 on a StickC Plus, the M5PM1 on a StickS3): nothing runs and nothing drains but the chip, and the
// power button turns the band on again, as a phone's does. Two ways there: FACE and SIDE held together for
// OFF_HOLD_MS, which no bump in a crowd does and which every band has; and, on a StickC Plus, a hold of the power
// button, whose short press turns the face over. The relay is told first, so the phone says OFF, not out of reach.
//
// Not while it is plugged in. On USB the power chip turns itself straight back on: a StickC Plus told to power off
// on a cable was back on the relay, with a new address, within twenty seconds (5 Oct 2026). Plugged in, it charges
// and drains nothing, so the face says to unplug it first, and it stays on.
//
// And by itself: a band nobody has paired, off its cable, with no key pressed for IDLE_OFF_MS, turns itself off.
// One forgotten in a bag after the show drains half an hour, not the night (his pick, 5 Oct 2026). A marker never
// does: it is nobody's by design, and it has a night to beacon through.

constexpr uint32_t OFF_HOLD_MS = 3000;  // FACE and SIDE held together this long turn the band off
constexpr uint32_t OFF_BAR_MS = 300;    // the hold shows its bar from here, as KEEP HOLDING does
constexpr uint32_t OFF_SAY_MS = 600;    // the relay has this long to hear the off before the socket is let go
constexpr uint32_t OFF_SHOW_MS = 2500;  // POWER OFF, and how to turn it on, stays this long before the power goes
constexpr uint32_t IDLE_OFF_MS = 30u * 60u * 1000u;  // nobody's, unplugged and untouched this long: off by itself

inline std::string offFrame() { return "{\"t\":\"off\"}"; }

class PowerOff {
 public:
  /**
   * Both keys as read now. True on the read where both went down: the Wrist is told then (bothDown), so that
   * neither key's own press or hold happens. Let go of either before OFF_HOLD_MS and nothing more happens.
   */
  bool keys(bool face, bool side, uint32_t now, bool plugged = false) {
    if (going_) return false;
    if (!(face && side)) {
      both_ = spent_ = false;
      return false;
    }
    if (!both_) {
      both_ = true;
      since_ = now;
      return true;
    }
    if (!spent_ && now - since_ >= OFF_HOLD_MS) {
      spent_ = true;  // one hold, one answer: still held after UNPLUG, it does not ask again
      start(now, plugged);
    }
    return false;
  }
  /**
   * Whether the band was in use just now: paired or being paired, plugged in, a key down, or a console line. A band
   * that has been none of those for IDLE_OFF_MS turns itself off; the next tick says so (idleDue).
   */
  void used(uint32_t now) { usedAt_ = now; }
  bool idleDue(uint32_t now) const { return !going_ && now - usedAt_ >= IDLE_OFF_MS; }

  /** Off from elsewhere: the power button's hold, or `off` on the console. Plugged in, it only says to unplug. */
  void start(uint32_t now, bool plugged = false) {
    if (going_) return;
    if (plugged) {
      refusedAt_ = now;
      refused_ = true;
      return;
    }
    going_ = true;
    at_ = now;
    said_ = false;
  }
  bool going() const { return going_; }
  /** The off frame, once: true on the first ask after the off began. */
  bool sayOff() {
    if (!going_ || said_) return false;
    said_ = true;
    return true;
  }
  /** The socket is let go once the relay has had time to hear the off, so it never sees a band merely lost. */
  bool dropDue(uint32_t now) const { return going_ && now - at_ >= OFF_SAY_MS; }
  bool cutDue(uint32_t now) const { return going_ && now - at_ >= OFF_SHOW_MS; }
  /** Whether the face is this hold's: past OFF_BAR_MS of both held, saying to unplug, or going off. */
  bool showing(uint32_t now) const {
    return going_ || unplugFace(now) || (both_ && !spent_ && now - since_ >= OFF_BAR_MS);
  }

  Screen face(uint32_t now) const {
    Screen f;
    f.ink = "white";
    f.light = LIGHT_AWAKE;
    f.big = "POWER OFF";
    if (!going_ && unplugFace(now)) {
      f.big = "UNPLUG";
      f.small = "TO TURN IT OFF";
    } else if (going_) {
      f.small = "POWER BUTTON: ON";
    } else {
      f.small = "KEEP HOLDING";
      f.bar = std::min<int>(99, static_cast<int>((now - since_) * 100 / OFF_HOLD_MS));
    }
    return f;
  }

 private:
  bool unplugFace(uint32_t now) const { return refused_ && now - refusedAt_ < OFF_SHOW_MS; }

  bool both_ = false, spent_ = false, going_ = false, said_ = false, refused_ = false;
  uint32_t since_ = 0, at_ = 0, refusedAt_ = 0, usedAt_ = 0;
};

struct KeyPress {
  int key = 0;  // 1 the face, 2 the side, 3 both at once; 0 when the line is not a press
  uint32_t ms = 0;
};

inline KeyPress pressFor(const Command& c) {
  KeyPress p;
  if (c.verb != "press" && c.verb != "hold") return p;
  const std::string which = upper(trim(c.arg));
  p.key = which == "FACE" ? 1 : which == "SIDE" ? 2 : which == "BOTH" ? 3 : 0;
  // Both at once is only ever a hold, and the power-off one: a band so held from the console turns off.
  if (p.key) p.ms = p.key == 3 ? OFF_HOLD_MS + 200 : c.verb == "hold" ? PRESS_HOLD_MS : PRESS_MS;
  return p;
}

/** What the screen shows, for the console: its words, its field and its light, and the bar while there is one. */
inline std::string faceLine(const Screen& s) {
  std::string words = s.big;
  if (!s.small.empty()) words += (words.empty() ? "" : " / ") + s.small;
  std::string line = "face: " + (words.empty() ? std::string("no words") : words) + " (" + s.field + ", light " +
                     std::to_string(s.light);
  if (s.bar >= 0) line += ", bar " + std::to_string(s.bar);
  return line + ")";
}

/**
 * What the console says about a frame the wrist sends, or "" for nothing: a
 * hello says whether it carries a secret, never the secret itself, a choice
 * says what was chosen, and a wave back or a found only that it was sent.
 */
inline std::string saidLine(const std::string& frame) {
  if (frame == "DROP") return "the relay went quiet; trying again";
  if (frame == HOLD_FRAME) return "NOT NOW, from the wrist";
  if (frame == offFrame()) return "turning off, told the relay";
  if (frame.rfind("{\"t\":\"wave\"", 0) == 0) return "a wave back from the wrist";
  if (frame.rfind("{\"t\":\"found\"", 0) == 0) return "found, from the wrist";
  if (frame.rfind("{\"t\":\"unpair\"", 0) == 0) return "unpaired, from the wrist";
  if (frame.rfind("{\"t\":\"finish\"", 0) == 0) {
    const std::string mark = "\"say\":\"";
    const size_t a = frame.find(mark);
    const size_t b = a == std::string::npos ? a : frame.find('"', a + mark.size());
    return "a finish, from the wrist: " + (b == std::string::npos ? std::string("?") : frame.substr(a + mark.size(), b - a - mark.size()));
  }
  if (frame.rfind("{\"t\":\"refuse\"", 0) == 0) return "the check turned away, from the wrist";
  if (frame.rfind("{\"t\":\"wristband\"", 0) == 0)
    return frame.find("\"secret\":") == std::string::npos ? "hello to the relay, as a new wristband"
                                                          : "hello to the relay, with its secret";
  if (frame.rfind("{\"t\":\"set\"", 0) == 0) {
    const std::string mark = "\"intent\":\"";
    const size_t a = frame.find(mark);
    const size_t b = a == std::string::npos ? a : frame.find('"', a + mark.size());
    const char* words = b == std::string::npos ? "" : cardWords(frame.substr(a + mark.size(), b - a - mark.size()));
    return std::string("a choice from the wrist: ") + (*words ? words : "OFF");
  }
  return "";
}

/**
 * What the console says about a frame from the relay, or "" for nothing:
 * what it refuses, a pairing, the answer to a wave back or a found, and each
 * change in what it shows, how many wait and a meeting found included.
 * `shown` is what was last said about a show, kept by the caller. Never a
 * secret, and never who waved.
 */
inline std::string heardLine(const Frame& f, std::string& shown) {
  if (f.t == "error") return "the relay says: " + f.why;
  if (f.t == "set" && f.hasOk && !f.ok) return "the relay did not take the choice: " + f.why;
  if (f.t == "wave" && f.hasOk) return f.ok ? "the relay took the wave back" : "the relay did not take the wave back: " + f.why;
  if (f.t == "found" && f.hasOk) return f.ok ? "the relay took the found" : "the relay did not take the found: " + f.why;
  if (f.t == "finish" && f.hasOk) return f.ok ? "the relay took the finish" : "the relay did not take the finish";
  if (f.t == "paired" && f.hasSecret) return "paired: the relay gave it a secret";
  if (f.t != "show" || !f.hasShow) return "";
  const Show& s = f.show;
  std::string what = s.kind;
  if (s.kind == "pairing") what += " " + s.code;
  else if (s.kind == "check" || s.kind == "meet") what += " " + s.big;
  else if (s.kind == "finish") what += " " + s.number;
  else if (s.quiet) what += " (NOT NOW)";
  else if (s.away) what += " (away)";
  if (s.kind == "meet" && s.small == "FOUND: WAITING") what += " (found: waiting)";
  if (f.found.n > 0) what += " (found " + std::to_string(f.found.n) + ")";
  if (f.calledIt > 0) what += " (called the opener)";
  if (f.news > 0) what += " (news from the venue)";
  if (!s.next.empty()) what += " (next: " + s.next + ")";
  if (f.waves.n > 0) what += " (" + std::to_string(f.waves.n) + " waiting)";
  if (what == shown) return "";
  shown = what;
  return "the relay shows: " + what;
}

// ---------- setting its Wi-Fi from a phone ----------
//
// A SIDE hold on its NO WI-FI face, or `setup` at the console, and the band
// stops being a wristband for a while and becomes a Wi-Fi of its own, OTB-XXXX, with a password made fresh
// each time and shown on its face beside a code that joins it. A phone that
// joins is sent to one page: pick the network the band should join, type its
// password, save. The band keeps it and starts again on it. So anyone can put
// a band on their own Wi-Fi with only their phone, where before it took a
// laptop, a cable and the serial console.

constexpr uint32_t SETUP_IDLE_MS = 10u * 60u * 1000u;   // the page not asked for this long: back to being a wristband
constexpr uint32_t SETUP_SAVED_MS = 2500;               // SAVED stays this long before it starts again on the new Wi-Fi
constexpr int SETUP_PASS_LEN = 10;                      // 31 letters, 10 of them: about 50 bits

/** Letters to read off a small face and type: no I, L, O, 0 or 1, as the pairing letters have none. Unbiased. */
inline std::string setupLetters(int n, const std::function<uint32_t()>& random32) {
  static const char LETTERS[] = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  constexpr uint64_t COUNT = sizeof(LETTERS) - 1;
  constexpr uint64_t SPAN = ((uint64_t(1) << 32) / COUNT) * COUNT;  // a draw past this would favour the first few
  std::string s;
  while (static_cast<int>(s.size()) < n) {
    const uint32_t r = random32();
    if (r < SPAN) s += LETTERS[r % COUNT];
  }
  return s;
}

/** The code a phone's camera joins a Wi-Fi from, its name and password escaped as that format asks. */
inline std::string wifiQr(const std::string& ssid, const std::string& pass) {
  const auto esc = [](const std::string& v) {
    std::string o;
    for (char c : v) {
      if (c == '\\' || c == ';' || c == ',' || c == ':' || c == '"') o += '\\';
      o += c;
    }
    return o;
  };
  return "WIFI:T:WPA;S:" + esc(ssid) + ";P:" + esc(pass) + ";;";
}

/** Why a network name and password cannot be kept, or "" when they can. An empty password is an open network. */
inline std::string setupCheck(const std::string& ssid, const std::string& pass) {
  if (ssid.empty()) return "Pick a network, or type its name.";
  if (ssid.size() > 32) return "A Wi-Fi name is at most 32 characters.";
  for (unsigned char c : ssid)
    if (c < 0x20 || c == 0x7F) return "That Wi-Fi name has a character a name cannot hold.";
  if (pass.empty()) return "";
  const bool hex = pass.size() == 64 && pass.find_first_not_of("0123456789abcdefABCDEF") == std::string::npos;
  if (!hex && (pass.size() < 8 || pass.size() > 63)) return "A Wi-Fi password is 8 to 63 characters.";
  for (unsigned char c : pass)
    if (c < 0x20 || c > 0x7E) return "That password has a character a Wi-Fi password cannot hold.";
  return "";
}

/** Text made safe to stand in a page, in its words and in a quoted attribute. */
inline std::string htmlEscape(const std::string& v) {
  std::string o;
  for (char c : v) {
    switch (c) {
      case '&': o += "&amp;"; break;
      case '<': o += "&lt;"; break;
      case '>': o += "&gt;"; break;
      case '"': o += "&quot;"; break;
      case '\'': o += "&#39;"; break;
      default: o += c;
    }
  }
  return o;
}

/** A network the band heard while it looked. */
struct SeenNet {  // no defaults, so it stays an aggregate on the band's C++11
  std::string ssid;
  int rssi;
  bool open;
};

/** What the band heard, as the page lists it: named ones only, each once at its strongest, strongest first, 20 at most. */
inline std::vector<SeenNet> setupList(std::vector<SeenNet> seen) {
  std::vector<SeenNet> out;
  for (const SeenNet& n : seen) {
    if (n.ssid.empty()) continue;  // a hidden network: typed, never listed
    auto same = std::find_if(out.begin(), out.end(), [&](const SeenNet& o) { return o.ssid == n.ssid; });
    if (same == out.end()) out.push_back(n);
    else if (n.rssi > same->rssi) *same = n;
  }
  std::stable_sort(out.begin(), out.end(), [](const SeenNet& a, const SeenNet& b) { return a.rssi > b.rssi; });
  if (out.size() > 20) out.resize(20);
  return out;
}

namespace setup_page {
constexpr char HEAD[] =
    "<!doctype html><html lang=en><head><meta charset=utf-8>"
    "<meta name=viewport content=\"width=device-width,initial-scale=1\"><title>Wristband Wi-Fi</title><style>"
    "body{margin:0;padding:24px 16px;background:#0b0b10;color:#f4f3f7;font:16px/1.45 system-ui,sans-serif}"
    "main{max-width:420px;margin:0 auto}h1{font-size:22px;margin:0 0 8px}p{margin:0 0 16px;color:#9a99a4}"
    "label{display:block;margin:0 0 14px;font-weight:600}"
    "select,input{display:block;box-sizing:border-box;width:100%;margin-top:6px;padding:12px;border-radius:10px;"
    "border:1px solid #3a3946;background:#16161e;color:#f4f3f7;font:inherit}"
    "button{width:100%;padding:14px;border:0;border-radius:999px;background:#f4f3f7;color:#0b0b10;"
    "font:700 15px system-ui,sans-serif;letter-spacing:.06em}"
    ".again{margin-top:12px;background:none;color:#f4f3f7;border:1px solid #3a3946}"
    ".note{color:#ffb4a8;font-weight:600}.small{font-size:14px}</style></head><body><main>";
constexpr char TAIL[] = "</main></body></html>";
}  // namespace setup_page

/**
 * The page a phone on the band's own Wi-Fi is sent to. Every name in it was
 * heard over the air, so every one is escaped: a network called <script> is
 * only words. The password it has now is never put in the page.
 */
inline std::string setupPage(const std::vector<SeenNet>& seen, const std::string& now, const std::string& note,
                             const std::vector<std::string>& knows = {}) {
  std::string h = setup_page::HEAD;
  h += "<h1>Wristband Wi-Fi</h1><p>Pick the Wi-Fi this wristband joins. It needs 2.4 GHz, with a password or "
       "open, and no page to sign in on: a phone's hotspot works, a school's or a hotel's sign-in Wi-Fi does not.</p>";
  if (!note.empty()) h += "<p class=note>" + htmlEscape(note) + "</p>";
  h += "<form method=post action=/save><label>Network<select name=pick>";
  for (const SeenNet& n : setupList(seen)) {
    const char* how = n.rssi >= -60 ? "strong" : n.rssi >= -72 ? "fair" : "weak";
    const std::string e = htmlEscape(n.ssid);
    h += "<option value=\"" + e + "\"" + (n.ssid == now ? " selected" : "") + ">" + e + " - " + how +
         (n.open ? ", open" : "") + "</option>";
  }
  h += "<option value=\"\">Another one: type its name below</option></select></label>"
       "<label>Or type its name<input name=ssid maxlength=32 autocomplete=off autocapitalize=none></label>"
       "<label>Password<input name=pass type=password maxlength=64 autocomplete=off></label>"
       "<button>SAVE AND RESTART</button></form>"
       "<form method=post action=/scan><button class=again>LOOK AGAIN</button></form>";
  std::string known;
  for (const std::string& k : knows) known += (known.empty() ? "" : ", ") + htmlEscape(k);
  h += "<p class=small>" +
       (knows.size() > 1 ? "It knows " + known + ", and joins the first of them that is near."
        : now.empty()    ? std::string("It has no Wi-Fi yet.")
                         : "It joins " + htmlEscape(now) + " now.") +
       " A press on either of its buttons leaves this without changing anything.</p>";
  return h + setup_page::TAIL;
}

/** The page once a network is kept. */
inline std::string savedPage(const std::string& ssid) {
  return std::string(setup_page::HEAD) + "<h1>Saved</h1><p>The wristband starts again now and joins " + htmlEscape(ssid) +
         ". Your phone goes back to its own Wi-Fi by itself.</p><p>If its face says NO WI-FI, the name or the password "
         "was not right: hold its side button there, and set it up again.</p>" + setup_page::TAIL;
}

/** The network a saved form keeps: a typed name over a picked one. */
inline std::string setupChosen(const std::string& typed, const std::string& picked) { return typed.empty() ? picked : typed; }

/**
 * The time in setup: when the page was last asked for, when a network was
 * kept, and the buttons. SIDE may still be held as setup starts, so a press only
 * leaves once both have been let go.
 */
class SetupMode {
 public:
  void begin(uint32_t now) { asked_ = now; }
  void asked(uint32_t now) { asked_ = now; }
  void saved(uint32_t now) {
    saved_ = true;
    savedAt_ = now;
  }
  bool isSaved() const { return saved_; }
  /** Whether a press asks to leave setup, unchanged. */
  bool keys(bool face, bool side) {
    if (!face && !side) {
      free_ = true;
      return false;
    }
    return free_ && !saved_;
  }
  // Signed, as the page is asked for a moment after the loop read `now`: unsigned, that moment is 49 days.
  bool idleDue(uint32_t now) const { return !saved_ && static_cast<int32_t>(now - asked_) >= static_cast<int32_t>(SETUP_IDLE_MS); }
  bool restartDue(uint32_t now) const {
    return saved_ && static_cast<int32_t>(now - savedAt_) >= static_cast<int32_t>(SETUP_SAVED_MS);
  }

 private:
  bool free_ = false, saved_ = false;
  uint32_t asked_ = 0, savedAt_ = 0;
};

}  // namespace otb
