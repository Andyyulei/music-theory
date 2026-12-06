export const CLEF_IDS = Object.freeze(["treble", "bass"]);
export const CLEF_LABELS = Object.freeze({
  treble: "高音谱号",
  bass: "低音谱号",
});
export const DIRECTION_LABELS = Object.freeze({
  "staff-to-name": "看谱选音名",
  "name-to-staff": "看音名点谱面",
});

export function createEnterGate() {
  let held = false;
  return Object.freeze({
    keydown(event) {
      if (event.key !== "Enter" || event.isComposing || event.repeat || held) return false;
      held = true;
      return true;
    },
    keyup(event) {
      if (event.key === "Enter") held = false;
    },
  });
}

const LETTERS = "CDEFGAB";
const SEMITONES = Object.freeze({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const FIRST_LINE_INDEX = Object.freeze({ treble: 30, bass: 18 });
const EXPECTED_RANGES = Object.freeze({
  treble: Object.freeze(["F3", "E6"]),
  bass: Object.freeze(["A1", "G4"]),
});
const MUSIC_ANCHORS = Object.freeze({
  treble: Object.freeze({
    F3: Object.freeze([53, -6, "下加三线"]),
    C4: Object.freeze([60, -2, "下加一线"]),
    E4: Object.freeze([64, 0, "第一线"]),
    G4: Object.freeze([67, 2, "第二线"]),
    F5: Object.freeze([77, 8, "第五线"]),
    C6: Object.freeze([84, 12, "上加二线"]),
    E6: Object.freeze([88, 14, "上加三线"]),
  }),
  bass: Object.freeze({
    A1: Object.freeze([33, -6, "下加三线"]),
    G2: Object.freeze([43, 0, "第一线"]),
    B2: Object.freeze([47, 2, "第二线"]),
    A3: Object.freeze([57, 8, "第五线"]),
    C4: Object.freeze([60, 10, "上加一线"]),
    G4: Object.freeze([67, 14, "上加三线"]),
  }),
});

export function parseNoteName(name) {
  const match = /^([A-G])(\d+)$/.exec(name);
  if (!match) throw new Error("无效的自然音名：" + name);
  return { letter: match[1], octave: Number(match[2]) };
}

export function diatonicIndex(name) {
  const parsed = parseNoteName(name);
  return parsed.octave * 7 + LETTERS.indexOf(parsed.letter);
}

export function midiForNote(name) {
  const parsed = parseNoteName(name);
  return 12 * (parsed.octave + 1) + SEMITONES[parsed.letter];
}

export function positionForStep(step) {
  if (!Number.isInteger(step) || step < -6 || step > 14) {
    throw new Error("谱面步数超出第一版范围");
  }
  const numerals = "零一二三四五六七八九十";
  if (step >= 0 && step <= 8) {
    return "第" + numerals[Math.floor(step / 2) + 1] + (step % 2 === 0 ? "线" : "间");
  }
  const distance = step < 0 ? -step : step - 8;
  return (step < 0 ? "下加" : "上加")
    + numerals[Math.ceil(distance / 2)]
    + (distance % 2 === 0 ? "线" : "间");
}

export function validateStaffData(data) {
  if (!data || data.middle_c !== "C4" || data.middle_c_midi !== 60) {
    throw new Error("识谱标准数据缺少中央 C = C4 = MIDI 60");
  }
  if (!data.clefs || Object.keys(data.clefs).sort().join(",") !== "bass,treble") {
    throw new Error("识谱标准数据必须同时包含高音与低音谱号");
  }

  const notesByClef = {};
  for (const clef of CLEF_IDS) {
    const rows = data.clefs[clef];
    if (!Array.isArray(rows) || rows.length !== 21) {
      throw new Error(CLEF_LABELS[clef] + "必须有 21 个连续音位");
    }
    if (rows[0].note !== EXPECTED_RANGES[clef][0]
      || rows[20].note !== EXPECTED_RANGES[clef][1]) {
      throw new Error(CLEF_LABELS[clef] + "音域边界不正确");
    }
    const names = new Set();
    const steps = new Set();
    let priorIndex = null;
    for (const row of rows) {
      const index = diatonicIndex(row.note);
      const step = index - FIRST_LINE_INDEX[clef];
      if (names.has(row.note) || steps.has(row.step)) {
        throw new Error(CLEF_LABELS[clef] + "存在重复音名或音位");
      }
      if (priorIndex !== null && index !== priorIndex + 1) {
        throw new Error(CLEF_LABELS[clef] + "音位有遗漏或顺序错误");
      }
      if (row.step !== step || row.step < -6 || row.step > 14) {
        throw new Error(row.note + "的谱面音位步数不正确");
      }
      if (row.midi !== midiForNote(row.note)) {
        throw new Error(row.note + "的 MIDI 音高不正确");
      }
      if (row.position !== positionForStep(step)) {
        throw new Error(row.note + "的线间名称不正确");
      }
      names.add(row.note);
      steps.add(row.step);
      priorIndex = index;
    }
    if (rows[0].step !== -6 || rows[20].step !== 14) {
      throw new Error(CLEF_LABELS[clef] + "未覆盖上下第三条加线");
    }
    const byName = new Map(rows.map(function (row) { return [row.note, row]; }));
    for (const entry of Object.entries(MUSIC_ANCHORS[clef])) {
      const row = byName.get(entry[0]);
      if (!row || row.midi !== entry[1][0] || row.step !== entry[1][1]
        || row.position !== entry[1][2]) {
        throw new Error("独立音乐锚点校验失败：" + clef + " " + entry[0]);
      }
    }
    notesByClef[clef] = rows.slice();
  }
  return notesByClef;
}

export function loadStaffDataUrl(moduleUrl) {
  return new URL("../../../data/staff-notes.json", moduleUrl);
}

export async function loadStaffData(fetcher, moduleUrl) {
  const response = await fetcher(loadStaffDataUrl(moduleUrl), { cache: "no-cache" });
  if (!response.ok) throw new Error("读取识谱数据失败（HTTP " + response.status + "）");
  return validateStaffData(await response.json());
}

function randomIndex(length, rng) {
  const value = rng();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new Error("随机源必须返回 [0, 1) 中的数字");
  }
  return Math.floor(value * length);
}

export function shuffle(items, rng) {
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = randomIndex(index + 1, rng);
    const current = result[index];
    result[index] = result[other];
    result[other] = current;
  }
  return result;
}

function notesAtStep(rows, step) {
  return rows.find(function (row) { return row.step === step; }) || null;
}

export function makeDistractors(correct, rows, rng) {
  if (!rows.some(function (row) { return row.note === correct.note; })) {
    throw new Error("正确答案不在本谱号音域内");
  }
  const chosen = [];
  const used = new Set([correct.note]);
  const add = function (row) {
    if (row && !used.has(row.note) && chosen.length < 3) {
      chosen.push(row);
      used.add(row.note);
    }
  };

  const sameLetterOctaves = rows
    .filter(function (row) {
      return row.note[0] === correct.note[0] && row.note !== correct.note;
    })
    .sort(function (left, right) {
      return Math.abs(left.midi - correct.midi) - Math.abs(right.midi - correct.midi);
    });
  add(sameLetterOctaves[0]);

  const adjacent = [-1, 1]
    .map(function (offset) { return notesAtStep(rows, correct.step + offset); })
    .filter(Boolean);
  for (const row of shuffle(adjacent, rng)) add(row);

  const distances = new Map();
  for (const row of rows) {
    if (used.has(row.note)) continue;
    const distance = Math.abs(row.step - correct.step);
    if (!distances.has(distance)) distances.set(distance, []);
    distances.get(distance).push(row);
  }
  for (const distance of Array.from(distances.keys()).sort(function (a, b) { return a - b; })) {
    for (const row of shuffle(distances.get(distance), rng)) add(row);
    if (chosen.length === 3) break;
  }
  if (chosen.length !== 3) throw new Error("无法为本题生成三个合法干扰项");
  return chosen;
}

export function makeChoices(correct, rows, rng) {
  return shuffle([correct].concat(makeDistractors(correct, rows, rng)), rng);
}

export function createQuestion(notesByClef, enabledClefs, rng) {
  if (!Array.isArray(enabledClefs) || enabledClefs.length === 0
    || enabledClefs.some(function (clef) { return !CLEF_IDS.includes(clef); })) {
    throw new Error("至少选择一个有效谱号");
  }
  const clef = enabledClefs[randomIndex(enabledClefs.length, rng)];
  const rows = notesByClef[clef];
  const note = rows[randomIndex(rows.length, rng)];
  const direction = randomIndex(2, rng) === 0 ? "staff-to-name" : "name-to-staff";
  return {
    clef: clef,
    note: note,
    direction: direction,
    choices: direction === "staff-to-name" ? makeChoices(note, rows, rng) : [],
  };
}

export const GEOMETRY = Object.freeze({
  width: 760,
  height: 400,
  baselineY: 260,
  halfStep: 12,
  minimumStep: -6,
  maximumStep: 14,
  clickMinX: 224,
  clickMaxX: 650,
});

export function yForStep(step) {
  return GEOMETRY.baselineY - step * GEOMETRY.halfStep;
}

export function snapStaffPoint(clientX, clientY, rect) {
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  const scale = Math.min(rect.width / GEOMETRY.width, rect.height / GEOMETRY.height);
  const drawnWidth = GEOMETRY.width * scale;
  const drawnHeight = GEOMETRY.height * scale;
  const offsetX = (rect.width - drawnWidth) / 2;
  const offsetY = (rect.height - drawnHeight) / 2;
  const svgX = (clientX - rect.left - offsetX) / scale;
  const svgY = (clientY - rect.top - offsetY) / scale;
  if (svgX < GEOMETRY.clickMinX || svgX > GEOMETRY.clickMaxX) return null;
  const fractionalStep = (GEOMETRY.baselineY - svgY) / GEOMETRY.halfStep;
  if (fractionalStep < GEOMETRY.minimumStep - 0.5
    || fractionalStep > GEOMETRY.maximumStep + 0.5) return null;
  return Math.max(
    GEOMETRY.minimumStep,
    Math.min(GEOMETRY.maximumStep, Math.floor(fractionalStep + 0.5)),
  );
}

export function clefsForScope(scope) {
  if (scope === "treble") return ["treble"];
  if (scope === "bass") return ["bass"];
  if (scope === "all") return CLEF_IDS.slice();
  throw new Error("无效的练习范围");
}

export class PracticeSession {
  constructor(options) {
    this.notesByClef = options.notesByClef;
    this.rng = options.rng || Math.random;
    this.now = options.now || Date.now;
    this.phase = "settings";
    this.deadline = null;
    this.expired = false;
    this.durationSeconds = null;
    this.enabledClefs = null;
    this.question = null;
    this.selected = null;
    this.feedback = null;
    this.correctSubmissions = 0;
    this.wrongSubmissions = 0;
    this.retryUsed = false;
    this.retryAvailable = false;
  }

  start(durationSeconds, enabledClefs) {
    if (this.phase !== "settings") throw new Error("本次练习已经开始");
    if (!Number.isInteger(durationSeconds) || durationSeconds <= 0) {
      throw new Error("练习时长必须是正整数秒");
    }
    this.enabledClefs = enabledClefs.slice();
    if (!this.enabledClefs.length
      || this.enabledClefs.some(function (clef) { return !CLEF_IDS.includes(clef); })) {
      throw new Error("练习范围无效");
    }
    this.durationSeconds = durationSeconds;
    this.deadline = this.now() + durationSeconds * 1000;
    this.expired = false;
    this.correctSubmissions = 0;
    this.wrongSubmissions = 0;
    this.retryUsed = false;
    this.retryAvailable = false;
    this.question = createQuestion(this.notesByClef, this.enabledClefs, this.rng);
    this.phase = "answering";
    return this.view();
  }

  refresh() {
    if (this.deadline !== null && this.phase !== "ended" && this.now() >= this.deadline) {
      this.expired = true;
    }
    return this;
  }

  remainingSeconds() {
    this.refresh();
    if (this.deadline === null) return null;
    return Math.max(0, Math.ceil((this.deadline - this.now()) / 1000));
  }

  choose(noteName) {
    this.refresh();
    if (this.phase !== "answering") return false;
    let selected = null;
    if (this.question.direction === "staff-to-name") {
      selected = this.question.choices.find(function (row) { return row.note === noteName; }) || null;
    } else {
      selected = this.notesByClef[this.question.clef]
        .find(function (row) { return row.note === noteName; }) || null;
    }
    if (!selected) return false;
    this.selected = selected;
    return true;
  }

  submit() {
    this.refresh();
    if (this.phase !== "answering" || !this.selected) return false;
    const correct = this.selected.note === this.question.note.note;
    if (correct) this.correctSubmissions += 1;
    else this.wrongSubmissions += 1;
    this.feedback = {
      correct,
      selected: this.selected,
      correctNote: this.question.note,
    };
    this.retryAvailable = !correct && !this.retryUsed;
    this.phase = "feedback";
    return true;
  }

  retry() {
    this.refresh();
    if (this.phase !== "feedback" || !this.retryAvailable || this.feedback.correct) return false;
    this.retryAvailable = false;
    this.retryUsed = true;
    this.feedback = null;
    this.selected = null;
    this.phase = "answering";
    return true;
  }

  next() {
    this.refresh();
    if (this.phase !== "feedback") return false;
    if (this.expired) {
      this.phase = "ended";
      return true;
    }
    this.question = createQuestion(this.notesByClef, this.enabledClefs, this.rng);
    this.selected = null;
    this.feedback = null;
    this.retryUsed = false;
    this.retryAvailable = false;
    this.phase = "answering";
    return true;
  }

  finish() {
    this.refresh();
    if (this.phase === "settings" || this.phase === "ended") return false;
    this.phase = "ended";
    return true;
  }

  view() {
    this.refresh();
    return {
      phase: this.phase,
      expired: this.expired,
      remainingSeconds: this.remainingSeconds(),
      durationSeconds: this.durationSeconds,
      enabledClefs: this.enabledClefs && this.enabledClefs.slice(),
      question: this.question,
      selected: this.selected,
      feedback: this.feedback,
      correctSubmissions: this.correctSubmissions,
      wrongSubmissions: this.wrongSubmissions,
      retryAvailable: this.retryAvailable,
      retryUsed: this.retryUsed,
    };
  }
}
