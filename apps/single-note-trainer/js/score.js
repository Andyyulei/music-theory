import { GEOMETRY, yForStep } from "./engine.js";

// The source staff in docs/music-foundation-training.html starts at (17, 50).
const STAFF_LEFT = 122;
const CLEF_ART = {
  treble: '<g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">'
    + '<path d="M39 103 C55 103 47 84 44 71 L39 40 C37 28 49 23 49 38 C49 51 29 60 28 75 C26 91 51 95 54 80 C57 65 36 62 35 76 C34 82 40 86 44 83"/>'
    + '<path d="M40 99 C32 95 31 106 38 107"/></g>',
  bass: '<g fill="currentColor">'
    + '<path d="M29 60 C29 46 52 46 50 61 C48 73 38 80 28 84 C40 77 43 68 43 59 C43 51 34 51 32 58 C38 55 40 63 35 65 C31 67 27 64 29 60Z"/>'
    + '<circle cx="57" cy="55" r="2.3"/><circle cx="57" cy="65" r="2.3"/></g>',
};

function clefMarkup(clef) {
  const scale = GEOMETRY.halfStep * 2 / 10;
  const top = yForStep(8) - 50 * scale;
  const left = STAFF_LEFT - 17 * scale;
  return '<g class="score-clef" aria-hidden="true" transform="translate(' + left + ' ' + top
    + ') scale(' + scale + ')">' + CLEF_ART[clef] + '</g>';
}

const ESCAPE_MAP = Object.freeze({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;",
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return ESCAPE_MAP[character];
  });
}

function ledgerLines(step, x) {
  const lines = [];
  if (step <= -2) {
    for (let lineStep = -2; lineStep >= step; lineStep -= 2) {
      lines.push('<line x1="' + (x - 27) + '" x2="' + (x + 27)
        + '" y1="' + yForStep(lineStep) + '" y2="' + yForStep(lineStep)
        + '" class="score-ledger" />');
    }
  }
  if (step >= 10) {
    for (let lineStep = 10; lineStep <= step; lineStep += 2) {
      lines.push('<line x1="' + (x - 27) + '" x2="' + (x + 27)
        + '" y1="' + yForStep(lineStep) + '" y2="' + yForStep(lineStep)
        + '" class="score-ledger" />');
    }
  }
  return lines.join("");
}

function noteMark(row, x, kind, label) {
  const y = yForStep(row.step);
  const className = "score-note score-note--" + kind;
  const tag = label
    ? '<g class="score-note-tag" aria-hidden="true"><rect x="' + (x - 72)
      + '" y="' + (y - 51) + '" width="144" height="25" rx="12.5" />'
      + '<text x="' + x + '" y="' + (y - 34) + '">' + escapeHtml(label) + "</text></g>"
    : "";
  return '<g class="' + className + '" transform="translate(0 ' + y + ')" aria-hidden="true">'
    + '<ellipse cx="' + x + '" cy="0" rx="15" ry="10" transform="rotate(-16 ' + x
    + ' 0)" class="score-notehead" /></g>' + tag;
}

function markLedger(row, x) {
  return ledgerLines(row.step, x);
}

export function scorePreviewMarkup(step) {
  if (step === null) return "";
  const preview = { step: step };
  return markLedger(preview, 444) + noteMark(preview, 444, "preview", "");
}

export function scoreSvgMarkup(options) {
  const clef = options.clef;
  const phase = options.phase;
  const direction = options.direction;
  const target = options.target;
  const selected = options.selected;
  const feedback = options.feedback;
  const previewStep = options.previewStep;
  const clefName = clef === "treble" ? "高音谱号" : "低音谱号";
  let accessible = "五线谱练习谱面，" + clefName;
  const marks = [];
  const ledger = [];
  const centerX = 444;

  if (phase === "feedback" && feedback) {
    if (!feedback.correct) {
      accessible += "。你的答案 " + feedback.selected.note + "，正确答案 " + feedback.correctNote.note;
      marks.push(noteMark(feedback.selected, 337, "answer", "你的答案 " + feedback.selected.note));
      marks.push(noteMark(feedback.correctNote, 500, "correct", "正确答案 " + feedback.correctNote.note));
      ledger.push(markLedger(feedback.selected, 337), markLedger(feedback.correctNote, 500));
    } else {
      accessible += "。正确答案 " + feedback.correctNote.note;
      marks.push(noteMark(feedback.correctNote, centerX, "correct", "正确答案 " + feedback.correctNote.note));
      ledger.push(markLedger(feedback.correctNote, centerX));
    }
  } else if (direction === "staff-to-name" && target) {
    marks.push(noteMark(target, centerX, "question", ""));
    ledger.push(markLedger(target, centerX));
  } else if (direction === "name-to-staff" && selected) {
    marks.push(noteMark(selected, centerX, "answer", ""));
    ledger.push(markLedger(selected, centerX));
  }
  if (phase === "answering" && direction === "name-to-staff" && !selected) {
    accessible += "。尚未选择答案";
  }

  const staffLines = [0, 2, 4, 6, 8].map(function (step) {
    const y = yForStep(step);
    return '<line x1="' + STAFF_LEFT + '" x2="650" y1="' + y + '" y2="' + y + '" class="score-staff-line" />';
  }).join("");
  const hitTop = yForStep(GEOMETRY.maximumStep) - GEOMETRY.halfStep / 2;
  const hitBottom = yForStep(GEOMETRY.minimumStep) + GEOMETRY.halfStep / 2;
  const canPlaceNote = phase === "answering" && direction === "name-to-staff";
  return '<svg class="score-svg' + (canPlaceNote ? " is-active" : "")
    + '" data-score-svg viewBox="0 0 ' + GEOMETRY.width + " "
    + GEOMETRY.height + '" role="img" aria-label="' + escapeHtml(accessible)
    + '" xmlns="http://www.w3.org/2000/svg">'
    + '<rect x="0" y="0" width="760" height="400" fill="transparent" />'
    + staffLines
    + clefMarkup(clef)
    + '<rect x="' + GEOMETRY.clickMinX + '" y="' + hitTop + '" width="'
    + (GEOMETRY.clickMaxX - GEOMETRY.clickMinX) + '" height="' + (hitBottom - hitTop)
    + '" class="score-hit-zone" data-score-hit aria-hidden="true" />'
    + '<g class="score-ledgers" aria-hidden="true">' + ledger.join("") + "</g>"
    + '<g class="score-marks">' + marks.join("") + "</g>"
    + '<g class="score-preview" data-preview aria-hidden="true">'
    + scorePreviewMarkup(previewStep) + "</g></svg>";
}
