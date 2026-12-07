import { GEOMETRY, yForStep } from "./engine.js";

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
  const clefAnchorStep = clef === "treble" ? 2 : 6;
  const clefAnchorY = yForStep(clefAnchorStep);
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
    return '<line x1="174" x2="650" y1="' + y + '" y2="' + y + '" class="score-staff-line" />';
  }).join("");
  const key = clef === "treble" ? "𝄞" : "𝄢";
  const hitTop = yForStep(GEOMETRY.maximumStep) - GEOMETRY.halfStep / 2;
  const hitBottom = yForStep(GEOMETRY.minimumStep) + GEOMETRY.halfStep / 2;
  const canPlaceNote = phase === "answering" && direction === "name-to-staff";
  return '<svg class="score-svg' + (canPlaceNote ? " is-active" : "")
    + '" data-score-svg viewBox="0 0 ' + GEOMETRY.width + " "
    + GEOMETRY.height + '" role="img" aria-label="' + escapeHtml(accessible)
    + '" xmlns="http://www.w3.org/2000/svg">'
    + '<rect x="0" y="0" width="760" height="400" fill="transparent" />'
    + staffLines
    + '<text x="150" y="' + clefAnchorY + '" dominant-baseline="central"'
    + ' data-clef-anchor-step="' + clefAnchorStep + '" class="score-clef" aria-hidden="true">'
    + key + "</text>"
    + '<rect x="' + GEOMETRY.clickMinX + '" y="' + hitTop + '" width="'
    + (GEOMETRY.clickMaxX - GEOMETRY.clickMinX) + '" height="' + (hitBottom - hitTop)
    + '" class="score-hit-zone" data-score-hit aria-hidden="true" />'
    + '<g class="score-ledgers" aria-hidden="true">' + ledger.join("") + "</g>"
    + '<g class="score-marks">' + marks.join("") + "</g>"
    + '<g class="score-preview" data-preview aria-hidden="true">'
    + scorePreviewMarkup(previewStep) + "</g></svg>";
}
