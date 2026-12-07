import {
  CLEF_LABELS,
  DIRECTION_LABELS,
  PracticeSession,
  clefsForScope,
  createEnterGate,
  loadStaffData,
  snapStaffPoint,
} from "./engine.js";
import { scorePreviewMarkup, scoreSvgMarkup } from "./score.js";

const app = document.querySelector("#app");
const layoutNames = Object.freeze({
  card: "集中卡片式",
  workbench: "左右工作台式",
  stage: "大谱台式",
});
const durationOptions = Object.freeze([300, 600, 1200, 1800]);
const appUrl = new URL(location.href);
const requestedLayout = appUrl.searchParams.get("ui");
let layout = Object.hasOwn(layoutNames, requestedLayout) ? requestedLayout : "card";
let notesByClef = null;
let session = null;
let timerId = null;
let renderedExpired = false;
let loadError = null;
let previewStep = null;
const enterGate = createEnterGate();
let primaryClickLockedUntil = 0;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;",
    })[character];
  });
}

function formatDuration(totalSeconds) {
  if (totalSeconds === null || totalSeconds === undefined) return "--:--";
  const seconds = Math.max(0, totalSeconds);
  return String(Math.floor(seconds / 60)).padStart(2, "0") + ":"
    + String(seconds % 60).padStart(2, "0");
}

function currentLayoutLinks() {
  return Object.keys(layoutNames).map(function (key) {
    const current = key === layout;
    return '<a class="layout-choice' + (current ? " is-current" : "")
      + '" href="?ui=' + key + '"'
      + (current ? ' aria-current="page"' : "")
      + ' data-layout-link="' + key + '">'
      + '<span class="layout-choice-number">' + (key === "card" ? "01" : key === "workbench" ? "02" : "03")
      + "</span><span><strong>" + layoutNames[key] + "</strong><small>"
      + (key === "card" ? "一题一张卡片，视线留在中央"
        : key === "workbench" ? "谱面与任务并列，便于来回对照"
          : "谱面占主位，操作收在底部")
      + "</small></span><span class=\"layout-choice-arrow\" aria-hidden=\"true\">↗</span></a>";
  }).join("");
}

function renderFrame(content, screen) {
  document.body.dataset.screen = screen;
  app.className = "app-root layout-" + layout + " screen-" + screen;
  app.innerHTML = content;
}

function renderLoading() {
  renderFrame(
    '<section class="message-screen" aria-busy="true"><p class="eyebrow">SINGLE NOTE / BIDIRECTIONAL</p>'
      + '<h1>正在读取标准音位</h1><p>数据校验成功后即可开始练习。</p>'
      + '<span class="loading-mark" aria-hidden="true"></span></section>',
    "loading",
  );
}

function renderError() {
  renderFrame(
    '<section class="message-screen error-screen"><p class="eyebrow">STANDARD DATA</p>'
      + '<h1>暂时无法加载识谱数据</h1><p>' + escapeHtml(loadError || "请检查网络后重试。")
      + "</p><button class=\"button button-primary\" type=\"button\" data-action=\"retry\">重新加载</button>"
      + '<a class="back-link" href="../../">返回音乐学习首页</a></section>',
    "error",
  );
}

function renderSettings() {
  const home = "../../";
  renderFrame(
    '<header class="settings-header"><a class="wordmark" href="' + home + '">'
      + '<span class="wordmark-dot" aria-hidden="true">♪</span><span>MUSIC / FOUNDATIONS</span></a>'
      + '<a class="back-link" href="../../docs/music-foundation-training.html">音乐基础训练文档</a></header>'
      + '<section class="settings-hero"><p class="eyebrow">单音 · 双向 · 本轮计数</p>'
      + "<h1>让谱面与音名，<br>在脑中接上。</h1>"
      + '<p class="lead">看谱选音名与看音名点谱面随机交替。每轮选好界面和音域后，选时长就直接开始。</p></section>'
      + '<section class="setup-section"><div class="section-heading"><div><p class="eyebrow">01 / 界面</p>'
      + "<h2>挑一个顺手的练习位置</h2></div><span class=\"section-aside\">三套共用相同题目与规则</span></div>"
      + '<nav class="layout-choices" aria-label="选择训练界面">' + currentLayoutLinks() + "</nav></section>"
      + '<section class="setup-section setup-controls"><div class="scope-panel"><p class="eyebrow">02 / 谱号范围</p>'
      + "<h2>这次练哪些音位？</h2><fieldset class=\"scope-options\"><legend class=\"visually-hidden\">选择练习范围</legend>"
      + '<label class="scope-option"><input type="radio" name="scope" value="all" checked><span class="radio-dot"></span>'
      + "<span><strong>高低谱号混合</strong><small>两个谱号、全部 42 个音位</small></span></label>"
      + '<label class="scope-option"><input type="radio" name="scope" value="treble"><span class="radio-dot"></span>'
      + "<span><strong>仅高音谱号</strong><small>F3 — E6，共 21 个位置</small></span></label>"
      + '<label class="scope-option"><input type="radio" name="scope" value="bass"><span class="radio-dot"></span>'
      + "<span><strong>仅低音谱号</strong><small>A1 — G4，共 21 个位置</small></span></label></fieldset></div>"
      + '<div class="duration-panel"><p class="eyebrow">03 / 练习时长</p><h2>选好就开始</h2>'
      + '<p class="duration-explainer">时间包含作答与阅读反馈。到时后可完成当前题，再手动结束。</p>'
      + '<div class="duration-options" role="group" aria-label="选择练习时长">'
      + durationOptions.map(function (seconds) {
        return '<button type="button" class="duration-button" data-duration="' + seconds
          + '"><strong>' + (seconds / 60) + "</strong><span>分钟</span></button>";
      }).join("")
      + "</div><p class=\"duration-footnote\">点选时长即开始第一题，不会另设开始按钮。</p></div></section>"
      + '<footer class="settings-footer"><span>自然音 · 无升降号 · 统计仅本轮显示</span>'
      + '<a href=\"../../\">音乐学习首页</a></footer>',
    "settings",
  );
  window.scrollTo(0, 0);
}

function noteNameForStep(clef, step) {
  return notesByClef[clef].find(function (row) { return row.step === step; }) || null;
}

function pointPromptMarkup(question, placement) {
  return '<div class="question-prompt point-prompt--' + placement + '"><p class="eyebrow">'
    + DIRECTION_LABELS[question.direction] + '</p><h1 class="target-heading">请找到 '
    + '<strong class="target-note">' + escapeHtml(question.note.note)
    + "</strong></h1><p>在本谱号的范围内点击一个位置。</p></div>";
}

function renderScorePanel(view) {
  const question = view.question;
  const touchPointer = typeof window.matchMedia === "function"
    && (window.matchMedia("(pointer: coarse)").matches
      || window.matchMedia("(max-width: 680px)").matches);
  const svg = scoreSvgMarkup({
    clef: question.clef,
    phase: view.phase,
    direction: question.direction,
    target: question.direction === "staff-to-name" ? question.note : null,
    selected: view.selected,
    feedback: view.feedback,
    previewStep: previewStep,
  });
  return '<section class="score-panel" aria-label="当前五线谱">'
    + '<div class="score-heading"><div><p class="eyebrow">当前谱号</p><h2>'
    + CLEF_LABELS[question.clef] + "</h2></div><span class=\"clef-name\">"
    + (question.clef === "treble" ? "TREBLE" : "BASS") + "</span></div>"
    + (question.direction === "name-to-staff" ? pointPromptMarkup(question, "score") : "")
    + '<div class="score-paper" data-score-container>' + svg + "</div>"
    + '<p class="score-caption">' + (view.phase === "feedback"
      ? "对照谱面位置与完整音名。"
      : question.direction === "staff-to-name"
        ? "看谱面，判断线间位置与八度。"
        : touchPointer
          ? "点按谱面选择或修改音位。"
          : "移动鼠标预览，再单击固定音位。")
    + "</p></section>";
}

function feedbackMarkup(view) {
  const result = view.feedback;
  const detail = result.correct
    ? "答对了，" + result.correctNote.note + "。"
    : "你的答案：" + result.selected.note + "。正确答案：" + result.correctNote.note + "。";
  return '<div class="feedback feedback--' + (result.correct ? "correct" : "incorrect")
    + '" role="status" aria-live="polite"><span class="feedback-symbol" aria-hidden="true">'
    + (result.correct ? "✓" : "↗") + "</span><div><strong>"
    + (result.correct ? "答对了" : "这次没有对上") + "</strong><p>"
    + escapeHtml(detail) + "</p></div></div>";
}

function feedbackHint(view) {
  if (view.expired) {
    return view.retryAvailable
      ? "时间已到。按 Enter 或点击下方按钮重做本题一次。"
      : "时间已到。看完反馈后按 Enter 或点击按钮结束。";
  }
  return view.retryAvailable
    ? "下一步会重做这道错题一次；之后继续随机出题。"
    : "按 Enter 或点击下方按钮继续。";
}

function pointInstructionsMarkup(view) {
  const title = view.expired
    ? "时间已到：完成当前题后结束练习"
    : view.retryUsed
      ? "这道错题正在重做"
      : "单击谱面放置音符";
  const detail = view.expired
    ? "选好谱面位置后提交并看完反馈；不会再抽新题。"
    : "淡色预览会吸附到最近的线或间。选好后按 Enter 或点击下方按钮提交。";
  return '<div class="point-instructions"><span class="point-icon" aria-hidden="true">⌖</span>'
    + '<div><strong>' + title + '</strong><p>' + detail + "</p></div></div>";
}

function renderTaskPanel(view) {
  const question = view.question;
  const directionTitle = DIRECTION_LABELS[question.direction];
  let task;
  if (question.direction === "staff-to-name") {
    task = '<div class="question-prompt"><p class="eyebrow">' + directionTitle + "</p>"
      + "<h1>这是什么音？</h1><p>选择一个包含八度编号的完整音名。</p></div>";
  } else {
    task = pointPromptMarkup(question, "task");
  }
  let response = "";
  if (question.direction === "staff-to-name") {
    response = '<div class="answer-choices" role="group" aria-label="选择完整音名">'
      + question.choices.map(function (choice) {
        const isSelected = view.selected && view.selected.note === choice.note;
        return '<button type="button" class="answer-choice' + (isSelected ? " is-selected" : "")
          + '" data-answer="' + escapeHtml(choice.note) + '" aria-pressed="'
          + (isSelected ? "true" : "false") + '"><span class="choice-letter">'
          + escapeHtml(choice.note[0]) + "</span><span>" + escapeHtml(choice.note.slice(1))
          + "</span></button>";
      }).join("") + "</div>";
  } else {
    response = "";
  }

  let status;
  if (view.phase === "feedback") {
    status = feedbackMarkup(view)
      + '<p class="action-hint" role="status" aria-live="polite">' + feedbackHint(view) + "</p>";
  } else if (question.direction === "name-to-staff") {
    status = pointInstructionsMarkup(view);
  } else {
    const answerHint = view.expired
      ? "时间已到。完成当前题并看完反馈后手动结束。"
      : view.retryUsed
        ? "这道错题正在重做；本次提交仍会计入答题次数。"
        : "可以先选择，再修改；按 Enter 或点击提交。";
    status = '<p class="action-hint" role="status" aria-live="polite">'
      + answerHint + "</p>";
  }
  const answering = view.phase === "answering";
  const action = '<button class="button button-primary question-action" type="button"'
    + (answering && !view.selected ? " disabled" : "")
    + ' data-action="' + (answering ? "submit" : "next") + '" data-primary>'
    + (answering ? "提交答案" : view.expired && !view.retryAvailable ? "结束练习" : "下一题")
    + "</button>";
  return '<section class="task-panel" aria-label="答题与反馈">'
    + '<div class="task-content task-content--' + question.direction + '">' + task + response
    + '<div class="task-status-slot" aria-label="作答提示与结果">' + status + "</div>"
    + '<div class="task-actions">' + action + "</div></div></section>";
}

function renderToolbar(view) {
  return '<header class="live-toolbar"><div class="live-brand"><button type="button" class="text-button"'
    + ' data-action="back">返回设置</button><span class="toolbar-divider"></span>'
    + '<span class="toolbar-title">' + layoutNames[layout] + "</span></div>"
    + '<div class="live-status"><div class="round-stats" aria-label="本轮答题统计" aria-live="polite">'
    + '<span>答对 <strong data-correct-count>' + view.correctSubmissions + '</strong> 次</span>'
    + '<span>答错 <strong data-wrong-count>' + view.wrongSubmissions + '</strong> 次</span></div>'
    + '<div class="timer-badge' + (view.expired ? " is-expired" : "") + '" aria-live="polite">'
    + '<span class="timer-label">' + (view.expired ? "时间已到" : "剩余时间") + "</span>"
    + '<strong data-timer>' + formatDuration(view.remainingSeconds) + "</strong></div></div></header>";
}

function renderLive() {
  const view = session.view();
  if (view.phase === "ended") {
    stopTimer();
    renderEnd(view);
    return;
  }
  const toolbar = renderToolbar(view);
  const score = renderScorePanel(view);
  const task = renderTaskPanel(view);
  let body;
  if (layout === "card") {
    body = '<div class="session-body session-body--card"><div class="card-session-meta">'
      + '<span>本题 / 随机双向练习</span><span>' + escapeHtml(CLEF_LABELS[view.question.clef])
      + "</span></div>" + score + task + "</div>";
  } else if (layout === "workbench") {
    body = '<div class="session-body session-body--workbench">' + score + task + "</div>";
  } else {
    body = '<div class="session-body session-body--stage"><div class="stage-score">' + score
      + '</div><div class="stage-task-dock">' + task + "</div></div>";
  }
  renderFrame(toolbar + body, "live");
  attachScoreHandlers(view);
}

function renderEnd(view) {
  const home = "../../";
  renderFrame(
    '<header class="live-toolbar"><div class="live-brand"><a class="text-button" href="' + home
      + '">音乐学习首页</a></div><span class="end-stamp">SESSION / COMPLETE</span></header>'
      + '<section class="end-screen"><p class="eyebrow">练习时段结束</p>'
      + "<h1>到这里，刚刚好。</h1><p>这一轮已结束。答对和答错按每次提交计数；统计不会保存到下一轮。</p>"
      + '<div class="end-stats" aria-label="本轮答题统计">'
      + '<div class="end-stat end-stat--correct"><strong>' + view.correctSubmissions + '</strong><span>答对次数</span></div>'
      + '<div class="end-stat end-stat--wrong"><strong>' + view.wrongSubmissions + '</strong><span>答错次数</span></div></div>'
      + '<button type="button" class="button button-primary" data-action="back">返回设置</button>'
      + "</section>",
    "ended",
  );
  window.scrollTo(0, 0);
}

function attachScoreHandlers(view) {
  const svg = app.querySelector("[data-score-svg]");
  if (!svg) return;
  if (view.phase !== "answering" || view.question.direction !== "name-to-staff") return;
  svg.addEventListener("pointermove", function (event) {
    const step = snapStaffPoint(event.clientX, event.clientY, svg.getBoundingClientRect());
    if (step === previewStep) return;
    previewStep = step;
    const preview = svg.querySelector("[data-preview]");
    if (preview) preview.innerHTML = scorePreviewMarkup(step);
  });
  svg.addEventListener("pointerleave", function () {
    previewStep = null;
    const preview = svg.querySelector("[data-preview]");
    if (preview) preview.innerHTML = "";
  });
  svg.addEventListener("click", function (event) {
    const step = snapStaffPoint(event.clientX, event.clientY, svg.getBoundingClientRect());
    if (step === null) return;
    const row = noteNameForStep(view.question.clef, step);
    if (!row || !session.choose(row.note)) return;
    previewStep = null;
    renderLive();
  });
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function beginSession(durationSeconds) {
  primaryClickLockedUntil = 0;
  const selectedScope = app.querySelector('input[name="scope"]:checked');
  const enabledClefs = clefsForScope(selectedScope ? selectedScope.value : "all");
  stopTimer();
  session = new PracticeSession({ notesByClef: notesByClef });
  renderedExpired = false;
  previewStep = null;
  session.start(durationSeconds, enabledClefs);
  renderLive();
  window.scrollTo(0, 0);
  timerId = setInterval(function () {
    const view = session.view();
    if (view.phase === "ended") {
      stopTimer();
      renderEnd(view);
    } else if (view.expired !== renderedExpired) {
      renderedExpired = view.expired;
      renderLive();
    } else {
      const timer = app.querySelector("[data-timer]");
      if (timer) timer.textContent = formatDuration(view.remainingSeconds);
      const badge = app.querySelector(".timer-badge");
      if (badge) {
        badge.classList.toggle("is-expired", view.expired);
        const label = badge.querySelector(".timer-label");
        if (label) label.textContent = view.expired ? "时间已到" : "剩余时间";
      }
    }
  }, 1000);
}

function returnToSettings() {
  stopTimer();
  session = null;
  renderedExpired = false;
  previewStep = null;
  primaryClickLockedUntil = 0;
  renderSettings();
}

function clickPrimary(action, event) {
  const now = performance.now();
  if (event.detail > 1) return false;
  if (now < primaryClickLockedUntil) return false;
  primaryClickLockedUntil = now + 700;
  if (action === "submit") session.submit();
  if (action === "next") {
    session.next();
    if (session.view().phase === "answering") primaryClickLockedUntil = 0;
  }
  if (session.view().phase === "ended") stopTimer();
  renderLive();
  return true;
}

function installEvents() {
  app.addEventListener("change", function (event) {
    if (event.target.matches('input[name="scope"]')) {
      for (const label of app.querySelectorAll(".scope-option")) {
        label.classList.toggle("is-selected", label.querySelector("input").checked);
      }
    }
  });

  app.addEventListener("click", function (event) {
    const target = event.target.closest("[data-action], [data-duration], [data-answer]");
    if (!target || !app.contains(target)) return;
    if (target.matches("[data-action='retry']")) {
      loadError = null;
      renderLoading();
      loadData();
    } else if (target.matches("[data-action='back']")) {
      event.preventDefault();
      returnToSettings();
    } else if (target.matches("[data-duration]")) {
      beginSession(Number(target.dataset.duration));
    } else if (target.matches("[data-answer]")) {
      if (session && session.choose(target.dataset.answer)) renderLive();
    } else if (target.matches("[data-action='submit']")) {
      event.preventDefault();
      if (session) clickPrimary("submit", event);
    } else if (target.matches("[data-action='next']")) {
      event.preventDefault();
      if (session) clickPrimary("next", event);
    }
  });

  window.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" || event.isComposing || !session) return;
    const view = session.view();
    if (view.phase !== "answering" && view.phase !== "feedback") return;
    event.preventDefault();
    if (!enterGate.keydown(event)) return;
    if (view.phase === "answering") {
      primaryClickLockedUntil = 0;
      session.submit();
      renderLive();
    } else if (view.phase === "feedback") {
      primaryClickLockedUntil = 0;
      session.next();
      if (session.view().phase === "ended") stopTimer();
      renderLive();
    }
  });
  window.addEventListener("keyup", function (event) {
    enterGate.keyup(event);
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && session && session.view().phase !== "ended") {
      renderedExpired = session.view().expired;
      renderLive();
    }
  });
  window.addEventListener("pagehide", stopTimer, { once: true });
}

async function loadData() {
  try {
    notesByClef = await loadStaffData(window.fetch.bind(window), import.meta.url);
    loadError = null;
    renderSettings();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "识谱数据加载或校验失败。";
    renderError();
  }
}

installEvents();
renderLoading();
loadData();
