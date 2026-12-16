/**
 * QuizMaster — Interactive Quiz Engine (script.js)
 * Handles question & option Fisher-Yates randomization, 15s countdown timer,
 * answer locking, Previous/Next state persistence, keyboard navigation, and scoring.
 */

(function () {
  "use strict";

  const QUESTION_TIME_SEC = 15;
  const TIMER_RADIUS = 21;
  const TIMER_CIRCUMFERENCE = 2 * Math.PI * TIMER_RADIUS;
  const OPTION_LETTERS = ["A", "B", "C", "D"];

  // DOM References
  const navToggle = document.getElementById("navToggle");
  const navLinks = document.getElementById("navLinks");
  const categoryPickerSection = document.getElementById("categoryPickerSection");
  const quickPickerGrid = document.getElementById("quickPickerGrid");
  const pickerCountSelect = document.getElementById("pickerCountSelect");
  const quizInterface = document.getElementById("quizInterface");

  const quizCategoryLabel = document.getElementById("quizCategoryLabel");
  const quizProgressText = document.getElementById("quizProgressText");
  const answeredCounterPill = document.getElementById("answeredCounterPill");
  const timerRing = document.getElementById("timerRing");
  const timerValue = document.getElementById("timerValue");
  const progressBarTrack = document.getElementById("progressBarTrack");
  const progressBarFill = document.getElementById("progressBarFill");

  const questionBadge = document.getElementById("questionBadge");
  const questionSourceBadge = document.getElementById("questionSourceBadge");
  const questionText = document.getElementById("questionText");
  const optionsList = document.getElementById("optionsList");
  const feedbackBox = document.getElementById("feedbackBox");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");

  const exitQuizBtn = document.getElementById("exitQuizBtn");
  const exitModal = document.getElementById("exitModal");
  const stayQuizBtn = document.getElementById("stayQuizBtn");
  const saveAndExitBtn = document.getElementById("saveAndExitBtn");

  // Session State
  const state = {
    categoryId: null,
    categoryName: "",
    questions: [],
    currentIndex: 0,
    timerInterval: null,
    autoAdvanceTimeout: null,
    startedAtMs: 0,
    isFinished: false
  };

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  /**
   * Unbiased in-place Fisher-Yates shuffle returning a shallow copy.
   */
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /**
   * Shuffles a question's 4 options while tracking the updated correctIndex.
   */
  function prepareQuestionState(rawQuestion) {
    const indexedOptions = rawQuestion.options.map((text, idx) => ({
      text,
      isCorrect: idx === Number(rawQuestion.correctIndex)
    }));
    const shuffledOptions = shuffleArray(indexedOptions);
    const newCorrectIndex = shuffledOptions.findIndex((o) => o.isCorrect);

    return {
      id: rawQuestion.id,
      category: rawQuestion.category,
      question: rawQuestion.question,
      options: shuffledOptions.map((o) => o.text),
      correctIndex: newCorrectIndex,
      explanation: rawQuestion.explanation || "",
      isCustom: Boolean(rawQuestion.isCustom),
      selectedIndex: null,
      isLocked: false,
      timedOut: false,
      timeLeft: QUESTION_TIME_SEC
    };
  }

  function clearTimers() {
    if (state.timerInterval !== null) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    if (state.autoAdvanceTimeout !== null) {
      clearTimeout(state.autoAdvanceTimeout);
      state.autoAdvanceTimeout = null;
    }
  }

  function updateTimerDisplay(secondsLeft, isLocked) {
    const clamped = Math.max(0, Math.min(QUESTION_TIME_SEC, secondsLeft));
    timerValue.textContent = String(clamped);

    const fraction = clamped / QUESTION_TIME_SEC;
    const offset = TIMER_CIRCUMFERENCE * (1 - fraction);
    timerRing.style.strokeDasharray = String(TIMER_CIRCUMFERENCE);
    timerRing.style.strokeDashoffset = String(offset);

    timerRing.classList.remove("warning", "danger");
    timerValue.classList.remove("danger");

    if (!isLocked) {
      if (clamped <= 3) {
        timerRing.classList.add("danger");
        timerValue.classList.add("danger");
      } else if (clamped <= 6) {
        timerRing.classList.add("warning");
      }
    }
  }

  function startQuestionTimer() {
    clearTimers();
    const currentQ = state.questions[state.currentIndex];
    if (!currentQ || currentQ.isLocked) {
      updateTimerDisplay(currentQ ? currentQ.timeLeft : 0, true);
      return;
    }

    updateTimerDisplay(currentQ.timeLeft, false);

    state.timerInterval = setInterval(() => {
      const q = state.questions[state.currentIndex];
      if (!q || q.isLocked || state.isFinished) {
        clearTimers();
        return;
      }

      q.timeLeft -= 1;
      updateTimerDisplay(q.timeLeft, false);

      if (q.timeLeft <= 0) {
        handleTimeExpired();
      }
    }, 1000);
  }

  function handleTimeExpired() {
    clearTimers();
    const q = state.questions[state.currentIndex];
    if (!q || q.isLocked) return;

    q.timeLeft = 0;
    q.timedOut = true;
    q.isLocked = true;

    renderCurrentQuestion();

    const isLast = state.currentIndex === state.questions.length - 1;
    state.autoAdvanceTimeout = setTimeout(() => {
      if (state.isFinished) return;
      if (isLast) {
        finishQuiz();
      } else {
        goToQuestion(state.currentIndex + 1);
      }
    }, 900);
  }

  function selectOption(optionIdx) {
    const q = state.questions[state.currentIndex];
    if (!q || q.isLocked || state.isFinished) return;

    clearTimers();
    q.selectedIndex = optionIdx;
    q.isLocked = true;

    renderCurrentQuestion();
  }

  function updateAnsweredCounter() {
    const answered = state.questions.filter((q) => q.selectedIndex !== null || q.timedOut).length;
    answeredCounterPill.textContent = `${answered} / ${state.questions.length} Completed`;
  }

  function renderFeedback(q) {
    if (!q.isLocked) {
      feedbackBox.hidden = true;
      feedbackBox.className = "feedback-box";
      feedbackBox.innerHTML = "";
      return;
    }

    const isCorrect = q.selectedIndex === q.correctIndex;
    let statusClass = "wrong";
    let heading = "Incorrect Answer";

    if (q.timedOut) {
      statusClass = "timeout";
      heading = "Time Expired (0 Marks)";
    } else if (isCorrect) {
      statusClass = "correct";
      heading = "Correct! (+1 Mark)";
    }

    const explanationHtml = q.explanation
      ? `<div>${QuizBank.formatText(q.explanation)}</div>`
      : `<div>Correct option: ${QuizBank.formatText(q.options[q.correctIndex])}</div>`;

    feedbackBox.className = `feedback-box ${statusClass}`;
    feedbackBox.innerHTML = `
      <div class="feedback-title">${heading}</div>
      ${explanationHtml}
    `;
    feedbackBox.hidden = false;
  }

  function renderCurrentQuestion() {
    const total = state.questions.length;
    const q = state.questions[state.currentIndex];
    if (!q) return;

    const currentNumber = state.currentIndex + 1;
    const pct = Math.round((currentNumber / total) * 100);

    quizProgressText.textContent = `Question ${currentNumber} of ${total}`;
    progressBarFill.style.width = `${pct}%`;
    progressBarTrack.setAttribute("aria-valuenow", String(pct));

    questionBadge.textContent = `Question #${currentNumber}`;
    if (q.isCustom) {
      questionSourceBadge.textContent = "Custom Question";
      questionSourceBadge.className = "pill pill-accent";
    } else {
      const catMeta = QuizBank.getCategoryMeta(q.category);
      questionSourceBadge.textContent = catMeta ? catMeta.shortName : "Built-in";
      questionSourceBadge.className = "pill";
    }

    questionText.innerHTML = QuizBank.formatText(q.question);

    optionsList.innerHTML = "";
    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(q.selectedIndex === idx));

      let statusIcon = "";
      if (q.isLocked) {
        btn.disabled = true;
        if (idx === q.correctIndex) {
          btn.classList.add("correct");
          statusIcon = "✓";
        } else if (idx === q.selectedIndex) {
          btn.classList.add("wrong");
          statusIcon = "✕";
        }
      } else if (q.selectedIndex === idx) {
        btn.classList.add("selected");
      }

      btn.innerHTML = `
        <span class="option-key" aria-hidden="true">${idx + 1}</span>
        <span class="option-text"><strong>${OPTION_LETTERS[idx]}.</strong> ${QuizBank.formatText(optText)}</span>
        <span class="option-status-icon" aria-hidden="true">${statusIcon}</span>
      `;

      btn.addEventListener("click", () => selectOption(idx));
      optionsList.appendChild(btn);
    });

    renderFeedback(q);
    updateAnsweredCounter();
    updateTimerDisplay(q.timeLeft, q.isLocked);

    prevBtn.disabled = state.currentIndex === 0;
    const isLast = state.currentIndex === total - 1;
    nextBtn.textContent = isLast ? "Submit Quiz ✓" : "Next →";
  }

  function goToQuestion(targetIndex) {
    if (targetIndex < 0 || targetIndex >= state.questions.length || state.isFinished) return;
    clearTimers();
    state.currentIndex = targetIndex;
    renderCurrentQuestion();
    startQuestionTimer();
  }

  function finishQuiz(status = "completed") {
    if (state.isFinished) return;
    state.isFinished = true;
    clearTimers();

    const total = state.questions.length;
    let correctCount = 0;
    let timedOutCount = 0;
    let attemptedCount = 0;

    const review = state.questions.map((q) => {
      const wasAttempted = q.selectedIndex !== null || q.timedOut;
      if (wasAttempted) attemptedCount += 1;
      const isCorrect = q.selectedIndex !== null && q.selectedIndex === q.correctIndex;
      if (isCorrect) correctCount += 1;
      if (q.timedOut) timedOutCount += 1;

      return {
        questionId: q.id,
        question: q.question,
        selectedText: q.selectedIndex !== null ? q.options[q.selectedIndex] : null,
        correctText: q.options[q.correctIndex],
        isCorrect,
        timedOut: q.timedOut,
        explanation: q.explanation
      };
    });

    const score = correctCount; // +1 per correct answer, 0 negative marking
    const incorrectCount = total - correctCount;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    const durationSeconds = Math.max(1, Math.round((Date.now() - state.startedAtMs) / 1000));

    QuizStorage.saveAttempt({
      status: status === "exited" ? "exited" : "completed",
      categoryId: state.categoryId,
      categoryName: state.categoryName,
      score,
      total,
      attemptedCount,
      correctCount,
      incorrectCount,
      timedOutCount,
      percentage,
      durationSeconds,
      review
    });

    window.location.href = "result.html";
  }

  function bindControls() {
    prevBtn.addEventListener("click", () => {
      if (state.currentIndex > 0) {
        goToQuestion(state.currentIndex - 1);
      }
    });

    nextBtn.addEventListener("click", () => {
      if (state.currentIndex === state.questions.length - 1) {
        finishQuiz();
      } else {
        goToQuestion(state.currentIndex + 1);
      }
    });

    exitQuizBtn.addEventListener("click", () => {
      exitModal.classList.add("open");
      stayQuizBtn.focus();
    });

    stayQuizBtn.addEventListener("click", () => {
      exitModal.classList.remove("open");
    });

    if (saveAndExitBtn) {
      saveAndExitBtn.addEventListener("click", () => {
        finishQuiz("exited");
      });
    }

    exitModal.addEventListener("click", (e) => {
      if (e.target === exitModal) exitModal.classList.remove("open");
    });

    // Keyboard Accessibility: 1-4 options, Enter/ArrowRight for Next, ArrowLeft for Previous
    document.addEventListener("keydown", (e) => {
      if (state.isFinished || quizInterface.hidden) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      if (exitModal.classList.contains("open")) {
        if (e.key === "Escape") {
          exitModal.classList.remove("open");
        }
        return;
      }

      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        selectOption(Number(e.key) - 1);
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (state.currentIndex > 0) goToQuestion(state.currentIndex - 1);
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (state.currentIndex === state.questions.length - 1) finishQuiz();
        else goToQuestion(state.currentIndex + 1);
        return;
      }

      if (e.key === "Enter") {
        const active = document.activeElement;
        const isOtherInteractive =
          active === prevBtn ||
          active === exitQuizBtn ||
          active === nextBtn ||
          active === navToggle ||
          (active && active.tagName === "A") ||
          (active && active.classList.contains("option-btn") && !active.disabled);

        if (!isOtherInteractive) {
          e.preventDefault();
          if (state.currentIndex === state.questions.length - 1) finishQuiz();
          else goToQuestion(state.currentIndex + 1);
        }
      }
    });

    // Clean up intervals safely on page unload
    window.addEventListener("beforeunload", clearTimers);
    window.addEventListener("pagehide", clearTimers);
  }

  function renderCategoryPicker() {
    categoryPickerSection.hidden = false;
    quizInterface.hidden = true;

    const selectedCount = pickerCountSelect ? pickerCountSelect.value : "10";
    const categories = QuizBank.getCategories();
    const cards = categories
      .map((cat) => {
        const counts = QuizBank.getCategoryCounts(cat.id);
        const targetNum =
          selectedCount === "all" ? counts.total : Math.min(Number(selectedCount) || 10, counts.total);
        return `
          <article class="glass-card category-card">
            <div>
              <div class="category-top">
                <div class="category-icon" aria-hidden="true">${QuizBank.escapeHtml(cat.icon)}</div>
                <span class="pill">${counts.total} Questions</span>
              </div>
              <h2 class="category-title" style="margin-top:0.9rem;">${QuizBank.escapeHtml(cat.name)}</h2>
              <p class="category-desc">${QuizBank.escapeHtml(cat.description)}</p>
            </div>
            <div class="category-footer">
              <span style="font-size:0.82rem; color:var(--text-muted);">15s per question</span>
              <a href="quiz.html?category=${encodeURIComponent(cat.id)}&count=${encodeURIComponent(selectedCount)}" class="btn btn-primary btn-sm">
                Start (${targetNum} Qs) →
              </a>
            </div>
          </article>
        `;
      })
      .join("");

    quickPickerGrid.innerHTML = cards;
  }

  if (pickerCountSelect) {
    pickerCountSelect.addEventListener("change", renderCategoryPicker);
  }

  function init() {
    if (!QuizStorage.getCurrentUser()) {
      const target = `quiz.html${window.location.search || ""}`;
      window.location.href = `index.html?redirect=${encodeURIComponent(target)}`;
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const categoryId = params.get("category");
    const countParam = params.get("count") || "10";

    const categoryMeta = categoryId ? QuizBank.getCategoryMeta(categoryId) : null;
    if (!categoryMeta) {
      renderCategoryPicker();
      return;
    }

    const pool = QuizBank.getQuestionsByCategory(categoryMeta.id);
    if (pool.length === 0) {
      renderCategoryPicker();
      return;
    }

    const shuffledPool = shuffleArray(pool);
    const requestedCount =
      countParam === "all" ? shuffledPool.length : Math.max(1, parseInt(countParam, 10) || 10);
    const selectedPool = shuffledPool.slice(0, Math.min(requestedCount, shuffledPool.length));

    state.categoryId = categoryMeta.id;
    state.categoryName = categoryMeta.name;
    state.questions = selectedPool.map(prepareQuestionState);
    state.currentIndex = 0;
    state.startedAtMs = Date.now();

    quizCategoryLabel.textContent = categoryMeta.name;
    categoryPickerSection.hidden = true;
    quizInterface.hidden = false;

    bindControls();
    renderCurrentQuestion();
    startQuestionTimer();
  }

  init();
})();
