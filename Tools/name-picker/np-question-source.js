// np-question-source.js — the Name Picker's second source of task prompts: the teacher's question bank.
//
// A pick can carry a prompt (np_history `prompt`, 300 characters). Until Path 15 P4 the only source was the typed list in
// np_prompts. This module turns questions from `_shared/question-bank.js` into the same thing: the question's TEXT (never its
// answer, choices or picture: the winner modal is on a projector) and, when the id is the teacher's own, that id as `qid` so a
// later reader can find the question again. A built-in set's `seed:` id is never stored (question-bank.js's rule).
//
// Pure: no storage, no DOM, no Math.random of its own (the bag takes an rng).

/* The cap on a prompt (np_history `prompt`, np_prompts). It was 300 characters until AI-477, which cut the question itself
   off the end of a long word problem (the longest shipped one, 081's compound-interest problem, is 348 characters; the
   question bank keeps up to 2,000). 1,000 holds every shipped problem about three times over, and a pick's winner card
   still fits a projector window. Older saved prompts were cut at 300 and stay as they were saved. */
export const MAX_PROMPT = 1000;
export const MAX_QID = 80;

const str = v => (typeof v === "string" ? v : v == null ? "" : String(v));

/**
 * `text` within `max` characters, and when it is longer, never without its LAST sentence (the question): the start of the
 * text, then " … ", then the last sentence (itself cut from its front when it alone is longer than half of `max`). Cuts fall
 * between words. Text that already fits is returned as it is, so clipping twice gives what clipping once gave.
 */
export function clipPrompt(text, max = MAX_PROMPT) {
  const raw = str(text).trim();
  if (raw.length <= max) return raw;                // fits: exactly as it was written (saved prompts stay as saved)
  const s = raw.replace(/\s+/g, " ");
  if (s.length <= max) return s;
  // the last sentence: after the last ". ", "? " or "! " (a closing quote or bracket may follow the mark) that is not the very end
  let cut = 0;
  const re = /[.?!]["'\u201D\u2019)\]]*\s+(?=\S)/g;   // lookahead only: older iPhones cannot parse a lookbehind
  let m;
  while ((m = re.exec(s))) cut = m.index + m[0].length;
  let tail = s.slice(cut), sep = " \u2026 ";
  const tailMax = Math.floor(max / 2);
  if (tail.length > tailMax) {          // the last sentence alone is long: keep its end, from a word
    let t = s.slice(s.length - tailMax + 2);
    const sp = t.indexOf(" ");
    tail = "\u2026 " + (sp >= 0 ? t.slice(sp + 1) : t);
    sep = " ";
  }
  const room = max - tail.length - sep.length;
  let head = s.slice(0, Math.max(0, room));
  if (s.charAt(Math.max(0, room)) && !/\s/.test(s.charAt(Math.max(0, room)))) head = head.replace(/\s*\S*$/, "");
  return (head.trim() + sep + tail).trim();
}

/** How many of these questions are longer than `max` once their spaces are tidied (the ones clipPrompt would cut). */
export function countClipped(questions, max = MAX_PROMPT) {
  let n = 0;
  for (const q of Array.isArray(questions) ? questions : []) {
    if (q && typeof q === "object" && str(q.prompt).replace(/\s+/g, " ").trim().length > max) n++;
  }
  return n;
}

/** The id worth keeping on a history entry: a bank id, never a `seed:` id, 80 characters at most. '' when there is none. */
export function keepId(id) {
  const s = str(id).trim();
  return s && s.length <= MAX_QID && !/^seed:/i.test(s) ? s : "";
}

/** One question as a prompt: `{ text, qid }`, or null for a question with no words. */
export function toPrompt(q) {
  if (!q || typeof q !== "object") return null;
  const text = str(q.prompt).replace(/\s+/g, " ").trim();
  return text ? { text: clipPrompt(text, MAX_PROMPT), qid: keepId(q.id) } : null;
}

/** The usable prompts of a list of questions, in order; a question whose words repeat an earlier one is dropped. */
export function usable(questions) {
  const seen = new Set(), out = [];
  for (const q of Array.isArray(questions) ? questions : []) {
    const p = toPrompt(q);
    if (!p || seen.has(p.text)) continue;
    seen.add(p.text);
    out.push(p);
  }
  return out;
}

/** The id of the prompt with exactly this text, or ''. */
export function idFor(items, text) {
  const t = str(text);
  const hit = (items || []).find(p => p.text === t);
  return hit ? hit.qid : "";
}

/**
 * A shuffled bag over `items`: next() gives every item once before any comes round again, and the first of a new round is
 * never the last of the one before (when there is more than one item). `rng` is () => [0, 1).
 */
export function createBag(items, rng = Math.random) {
  let list = (items || []).slice(), queue = [], last = null;
  function refill() {
    queue = list.slice();
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    if (queue.length > 1 && last !== null && queue[queue.length - 1] === last) {
      const k = Math.floor(rng() * (queue.length - 1));
      [queue[queue.length - 1], queue[k]] = [queue[k], queue[queue.length - 1]];
    }
  }
  return {
    size: () => list.length,
    next() {
      if (!list.length) return null;
      if (!queue.length) refill();
      last = queue.pop();
      return last;
    },
    reset(items2) { list = (items2 || []).slice(); queue = []; last = null; }
  };
}

export default { MAX_PROMPT, MAX_QID, clipPrompt, countClipped, keepId, toPrompt, usable, idFor, createBag };
