import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  CLEF_IDS, GEOMETRY, PracticeSession, clefsForScope, createEnterGate, createQuestion, diatonicIndex,
  makeChoices, makeDistractors, midiForNote, positionForStep, snapStaffPoint,
  validateStaffData, yForStep,
} from "../apps/single-note-trainer/js/engine.js";
import { scoreSvgMarkup } from "../apps/single-note-trainer/js/score.js";

const rawData = JSON.parse(await readFile(new URL("../data/staff-notes.json", import.meta.url)));
const notesByClef = validateStaffData(rawData);
const independentAnchors = {
  treble: {
    F3: [53, -6, "下加三线"], C4: [60, -2, "下加一线"], E4: [64, 0, "第一线"],
    F5: [77, 8, "第五线"], E6: [88, 14, "上加三线"],
  },
  bass: {
    A1: [33, -6, "下加三线"], G2: [43, 0, "第一线"], A3: [57, 8, "第五线"],
    C4: [60, 10, "上加一线"], G4: [67, 14, "上加三线"],
  },
};

function seededRandom(seed) {
  let state = seed >>> 0;
  return function () {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function sequenceRandom(prefix, fallback = 0.37) {
  let index = 0;
  return function () {
    const value = index < prefix.length ? prefix[index] : fallback;
    index += 1;
    return value;
  };
}

test("one held Enter key press can cause only one state transition", () => {
  const gate = createEnterGate();
  const enter = (repeat = false) => gate.keydown({
    key: "Enter", isComposing: false, repeat,
  });
  assert.equal(enter(), true);
  assert.equal(enter(true), false);
  assert.equal(enter(), false);
  gate.keyup({ key: "Enter" });
  assert.equal(enter(), true);
  gate.keyup({ key: "Space" });
  assert.equal(enter(true), false);
  assert.equal(gate.keydown({ key: "Enter", isComposing: true, repeat: false }), false);
});

test("JSON has 42 consecutive positions and independently checked musical anchors", () => {
  assert.equal(rawData.middle_c, "C4");
  assert.equal(rawData.middle_c_midi, 60);
  assert.deepEqual(CLEF_IDS, ["treble", "bass"]);
  assert.equal(notesByClef.treble.length + notesByClef.bass.length, 42);
  for (const clef of CLEF_IDS) {
    const rows = notesByClef[clef];
    assert.equal(rows.length, 21);
    assert.deepEqual([rows[0].step, rows.at(-1).step], [-6, 14]);
    assert.equal(new Set(rows.map((row) => row.note)).size, 21);
    assert.equal(new Set(rows.map((row) => row.step)).size, 21);
    for (let index = 1; index < rows.length; index += 1) {
      assert.equal(diatonicIndex(rows[index].note), diatonicIndex(rows[index - 1].note) + 1);
    }
    for (const [name, [midi, step, position]] of Object.entries(independentAnchors[clef])) {
      const row = rows.find((item) => item.note === name);
      assert.ok(row, clef + " " + name + " is in range");
      assert.deepEqual([row.midi, row.step, row.position], [midi, step, position]);
      assert.equal(row.midi, midiForNote(name));
      assert.equal(row.position, positionForStep(step));
    }
  }
});

test("runtime validation refuses damaged or incomplete standard data", () => {
  const damaged = structuredClone(rawData);
  damaged.clefs.treble[4].midi += 1;
  assert.throws(() => validateStaffData(damaged), /MIDI/);
  const missing = structuredClone(rawData);
  missing.clefs.bass.pop();
  assert.throws(() => validateStaffData(missing), /21 个/);
  const wrongAnchor = structuredClone(rawData);
  wrongAnchor.clefs.bass[10].step += 1;
  assert.throws(() => validateStaffData(wrongAnchor));
});

test("all target notes receive unique in-range distractors with octave and neighbor priority", () => {
  for (const clef of CLEF_IDS) {
    const rows = notesByClef[clef];
    for (const correct of rows) {
      const distractors = makeDistractors(correct, rows, seededRandom(correct.midi * 97));
      assert.equal(distractors.length, 3);
      assert.equal(new Set([correct.note, ...distractors.map((item) => item.note)]).size, 4);
      assert.ok(distractors.every((item) => rows.includes(item)));
      const nearestSameLetter = rows
        .filter((item) => item.note[0] === correct.note[0] && item.note !== correct.note)
        .sort((left, right) => Math.abs(left.midi - correct.midi) - Math.abs(right.midi - correct.midi))[0];
      assert.equal(distractors[0].note, nearestSameLetter.note);
      const neighbors = [-1, 1]
        .map((offset) => rows.find((item) => item.step === correct.step + offset))
        .filter(Boolean);
      for (const neighbor of neighbors) {
        assert.ok(distractors.some((item) => item.note === neighbor.note));
      }
      const choices = makeChoices(correct, rows, seededRandom(correct.midi * 101));
      assert.equal(choices.length, 4);
      assert.equal(new Set(choices.map((item) => item.note)).size, 4);
      assert.ok(choices.some((item) => item.note === correct.note));
    }
  }
});

test("an injected random source can select every note and both exercise directions", () => {
  for (const clef of CLEF_IDS) {
    for (let index = 0; index < 21; index += 1) {
      const question = createQuestion(
        notesByClef,
        [clef],
        sequenceRandom([0, (index + 0.1) / 21, 0.8]),
      );
      assert.equal(question.clef, clef);
      assert.equal(question.note.note, notesByClef[clef][index].note);
      assert.equal(question.direction, "name-to-staff");
      assert.deepEqual(question.choices, []);
    }
  }
  for (const directionSample of [0.1, 0.9]) {
    const question = createQuestion(
      notesByClef,
      ["treble", "bass"],
      sequenceRandom([0.8, 0.999, directionSample], 0.44),
    );
    assert.equal(question.clef, "bass");
    assert.equal(question.note.note, "G4");
    assert.equal(question.direction, directionSample < 0.5 ? "staff-to-name" : "name-to-staff");
    if (question.direction === "staff-to-name") {
      assert.equal(question.choices.length, 4);
      assert.equal(new Set(question.choices.map((item) => item.note)).size, 4);
      assert.ok(question.choices.some((item) => item.note === question.note.note));
    }
  }
});

test("the correct option appears in varied positions", () => {
  const positions = new Set();
  for (let seed = 1; seed <= 160; seed += 1) {
    const question = createQuestion(notesByClef, ["treble"], seededRandom(seed));
    if (question.direction === "staff-to-name") {
      positions.add(question.choices.findIndex((item) => item.note === question.note.note));
    }
  }
  assert.ok(positions.size >= 3, "correct answer placement should not be fixed");
});

test("the same stave transform handles all positions, resize, bounds, and upward midpoint ties", () => {
  const rects = [
    { left: 100, top: 50, width: 760, height: 400 },
    { left: 23, top: 47, width: 380, height: 200 },
    { left: 10, top: 20, width: 400, height: 200 },
  ];
  for (const rect of rects) {
    const scale = Math.min(rect.width / GEOMETRY.width, rect.height / GEOMETRY.height);
    const offsetX = (rect.width - GEOMETRY.width * scale) / 2;
    const offsetY = (rect.height - GEOMETRY.height * scale) / 2;
    for (let step = -6; step <= 14; step += 1) {
      const x = rect.left + offsetX + 430 * scale;
      const y = rect.top + offsetY + yForStep(step) * scale;
      assert.equal(snapStaffPoint(x, y, rect), step);
    }
  }
  const rect = rects[0];
  const tieY = (step) => rect.top + (GEOMETRY.baselineY - (step + 0.5) * GEOMETRY.halfStep);
  assert.equal(snapStaffPoint(400, tieY(-3), rect), -2);
  assert.equal(snapStaffPoint(400, tieY(5), rect), 6);
  assert.equal(snapStaffPoint(400, rect.top + yForStep(14) - 6, rect), 14);
  assert.equal(snapStaffPoint(400, rect.top + yForStep(-6) + 6, rect), -6);
  assert.equal(snapStaffPoint(400, rect.top + yForStep(14) - 6.1, rect), null);
  assert.equal(snapStaffPoint(100 + 200, 50 + yForStep(2), rect), null);
  assert.equal(snapStaffPoint(100 + 224, 50 + yForStep(2), rect), 2);
  assert.equal(snapStaffPoint(0, 0, { left: 0, top: 0, width: 0, height: 400 }), null);
});

test("document clef paths and bass dots align with the trainer staff lines", async () => {
  const common = {
    phase: "answering",
    direction: "name-to-staff",
    target: null,
    selected: null,
    feedback: null,
    previewStep: null,
  };
  const treble = scoreSvgMarkup({ ...common, clef: "treble" });
  const bass = scoreSvgMarkup({ ...common, clef: "bass" });
  const article = await readFile(new URL("../docs/music-foundation-training.html", import.meta.url), "utf8");
  for (const svg of [treble, bass]) {
    const group = svg.match(/class="score-clef"[^>]+transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)">(<g .*?<\/g>)/);
    assert.ok(group);
    const [, left, offset, scale, art] = group;
    assert.ok(article.includes(art), "reuse the reference clef artwork");
    assert.equal(Number(left) + 17 * Number(scale), Number(svg.match(/<line x1="(\d+)"/)[1]));
    const scaledY = (y) => Number(offset) + y * Number(scale);
    for (const [index, y] of [50, 60, 70, 80, 90].entries()) {
      assert.equal(scaledY(y), yForStep(8 - index * 2));
    }
    if (svg === bass) {
      const dots = [...art.matchAll(/<circle [^>]*cy="(\d+)"/g)].map((dot) => scaledY(Number(dot[1])));
      assert.deepEqual(dots, [yForStep(7), yForStep(5)]);
    }
  }
});

test("session allows changing an answer before a single submit and manual next", () => {
  let now = 1000;
  const session = new PracticeSession({ notesByClef, rng: seededRandom(18), now: () => now });
  assert.equal(session.view().phase, "settings");
  assert.equal(session.submit(), false);
  session.start(300, clefsForScope("all"));
  const originalQuestion = session.view().question;
  assert.equal(session.submit(), false);
  assert.equal(session.view().phase, "answering");
  assert.deepEqual(
    [session.view().correctSubmissions, session.view().wrongSubmissions],
    [0, 0],
  );
  const firstChoice = originalQuestion.direction === "staff-to-name"
    ? originalQuestion.choices[0].note
    : notesByClef[originalQuestion.clef][0].note;
  assert.equal(session.choose(firstChoice), true);
  assert.equal(session.choose(originalQuestion.note.note), true);
  assert.equal(session.view().selected.note, originalQuestion.note.note);
  assert.equal(session.submit(), true);
  const feedback = session.view();
  assert.equal(feedback.phase, "feedback");
  assert.equal(feedback.feedback.correct, true);
  assert.equal(session.choose(firstChoice), false);
  assert.equal(session.submit(), false);
  assert.deepEqual(
    [session.view().correctSubmissions, session.view().wrongSubmissions],
    [1, 0],
  );
  assert.equal(session.view().question, originalQuestion);
  assert.equal(session.next(), true);
  assert.equal(session.view().phase, "answering");
  assert.notEqual(session.view().question, originalQuestion);
  assert.equal(session.view().selected, null);
});

test("a wrong answer automatically becomes the next question once and every submission counts", () => {
  const session = new PracticeSession({ notesByClef, rng: seededRandom(77), now: () => 1000 });
  session.start(300, clefsForScope("all"));
  const question = session.view().question;
  const wrongNote = question.direction === "staff-to-name"
    ? question.choices.find((row) => row.note !== question.note.note).note
    : notesByClef[question.clef].find((row) => row.note !== question.note.note).note;

  assert.equal(session.choose(wrongNote), true);
  assert.equal(session.submit(), true);
  assert.deepEqual(
    [session.view().correctSubmissions, session.view().wrongSubmissions],
    [0, 1],
  );
  assert.equal(session.view().retryAvailable, true);
  assert.equal(session.next(), true);
  assert.equal(session.view().phase, "answering");
  assert.equal(session.view().question, question);
  assert.equal(session.view().selected, null);
  assert.equal(session.view().feedback, null);
  assert.equal(session.view().retryAvailable, false);

  assert.equal(session.choose(question.note.note), true);
  assert.equal(session.submit(), true);
  assert.equal(session.view().feedback.correct, true);
  assert.equal(session.view().retryAvailable, false);
  assert.deepEqual(
    [session.view().correctSubmissions, session.view().wrongSubmissions],
    [1, 1],
  );
  assert.equal(session.next(), true);
  assert.notEqual(session.view().question, question);
  assert.deepEqual(
    [session.view().correctSubmissions, session.view().wrongSubmissions],
    [1, 1],
  );
  assert.equal(session.view().retryUsed, false);
});

test("after the automatic repeat, a second wrong answer advances to a new question", () => {
  const session = new PracticeSession({ notesByClef, rng: seededRandom(78), now: () => 1000 });
  session.start(300, clefsForScope("treble"));
  const question = session.view().question;
  const wrongNote = question.direction === "staff-to-name"
    ? question.choices.find((row) => row.note !== question.note.note).note
    : notesByClef.treble.find((row) => row.note !== question.note.note).note;

  session.choose(wrongNote);
  session.submit();
  assert.equal(session.next(), true);
  assert.equal(session.view().question, question);
  assert.equal(session.view().retryUsed, true);
  session.choose(wrongNote);
  session.submit();
  assert.deepEqual(
    [session.view().correctSubmissions, session.view().wrongSubmissions],
    [0, 2],
  );
  assert.equal(session.view().retryAvailable, false);
  assert.equal(session.next(), true);
  assert.notEqual(session.view().question, question);
  assert.equal(session.view().retryUsed, false);
});

test("time expiry during wrong feedback still repeats that question before manual end", () => {
  let now = 0;
  const session = new PracticeSession({ notesByClef, rng: seededRandom(79), now: () => now });
  session.start(2, clefsForScope("bass"));
  const question = session.view().question;
  const wrongNote = question.direction === "staff-to-name"
    ? question.choices.find((row) => row.note !== question.note.note).note
    : notesByClef.bass.find((row) => row.note !== question.note.note).note;

  session.choose(wrongNote);
  session.submit();
  now = 2000;
  assert.equal(session.view().expired, true);
  assert.equal(session.view().retryAvailable, true);
  assert.equal(session.next(), true);
  assert.equal(session.view().question, question);
  assert.equal(session.view().retryUsed, true);
  session.choose(question.note.note);
  session.submit();
  assert.equal(session.view().phase, "feedback");
  assert.deepEqual(
    [session.view().correctSubmissions, session.view().wrongSubmissions],
    [1, 1],
  );
  assert.equal(session.next(), true);
  assert.equal(session.view().phase, "ended");
  assert.equal(session.view().question, question);
  assert.deepEqual(
    [session.view().correctSubmissions, session.view().wrongSubmissions],
    [1, 1],
  );
});

test("time expiration preserves an unanswered item, then its feedback, until manual end", () => {
  let now = 5000;
  const session = new PracticeSession({ notesByClef, rng: seededRandom(55), now: () => now });
  session.start(5, ["bass"]);
  const lastQuestion = session.view().question;
  now += 5000;
  assert.equal(session.view().expired, true);
  assert.equal(session.view().phase, "answering");
  assert.equal(session.view().remainingSeconds, 0);
  assert.equal(session.choose(lastQuestion.note.note), true);
  assert.equal(session.submit(), true);
  assert.equal(session.view().phase, "feedback");
  assert.equal(session.next(), true);
  assert.equal(session.view().phase, "ended");
  assert.equal(session.view().question, lastQuestion);
});

test("expiration while reading feedback does not generate a question", () => {
  let now = 0;
  const session = new PracticeSession({ notesByClef, rng: seededRandom(102), now: () => now });
  session.start(12, ["treble"]);
  const question = session.view().question;
  session.choose(question.note.note);
  session.submit();
  const feedback = session.view().feedback;
  now = 12_000;
  assert.equal(session.view().phase, "feedback");
  assert.equal(session.view().feedback, feedback);
  assert.equal(session.next(), true);
  assert.equal(session.view().phase, "ended");
  assert.equal(session.view().question, question);
});

test("absolute deadlines expire during a simulated background pause", () => {
  let now = 100_000;
  const session = new PracticeSession({ notesByClef, rng: seededRandom(500), now: () => now });
  session.start(60, ["treble"]);
  now += 60_000;
  assert.equal(session.view().expired, true);
  assert.equal(session.remainingSeconds(), 0);
  assert.equal(session.view().phase, "answering");
});

test("wrong-answer stave feedback names both notes and does not leak the answer beforehand", () => {
  const target = notesByClef.treble.find((row) => row.note === "G4");
  const before = scoreSvgMarkup({
    clef: "treble", phase: "answering", direction: "staff-to-name",
    target, selected: null, feedback: null, previewStep: null,
  });
  assert.match(before, /五线谱练习谱面/);
  assert.doesNotMatch(before, /G4|正确答案/);
  const after = scoreSvgMarkup({
    clef: "treble", phase: "feedback", direction: "staff-to-name", target,
    feedback: {
      correct: false,
      selected: notesByClef.treble.find((row) => row.note === "F4"),
      correctNote: target,
    },
    previewStep: null,
  });
  assert.match(after, /你的答案 F4/);
  assert.match(after, /正确答案 G4/);
  assert.match(after, /score-note--answer/);
  assert.match(after, /score-note--correct/);
});

test("wrong-octave feedback draws both complete note names side by side", () => {
  const correctNote = notesByClef.treble.find((row) => row.note === "C4");
  const selected = notesByClef.treble.find((row) => row.note === "C5");
  const result = scoreSvgMarkup({
    clef: "treble", phase: "feedback", direction: "staff-to-name", target: correctNote,
    feedback: { correct: false, selected, correctNote }, previewStep: null,
  });
  assert.match(result, /你的答案 C5/);
  assert.match(result, /正确答案 C4/);
  assert.match(result, /translate\(0 200\)/);
  assert.match(result, /translate\(0 284\)/);
});
