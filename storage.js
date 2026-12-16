/**
 * QuizMaster — LocalStorage Manager (storage.js)
 * Handles user login (Email & Google local profile), per-user quiz history,
 * early-exit attempt saving, all-time best scores, dynamic custom domains,
 * bulk question-set upload (JSON/CSV), theme preference, and custom questions.
 */

(function (global) {
  "use strict";

  const KEYS = {
    USERS: "quizmaster_users_v1",
    CURRENT_USER: "quizmaster_current_user_v1",
    USER_DATA: "quizmaster_user_data_v1",
    CUSTOM_QUESTIONS: "quizmaster_custom_questions_v1",
    CUSTOM_DOMAINS: "quizmaster_custom_domains_v1",
    THEME: "quizmaster_theme_v1"
  };

  function safeRead(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw === null) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch (err) {
      console.warn(`[QuizStorage] Failed reading key "${key}":`, err);
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error(`[QuizStorage] Failed writing key "${key}":`, err);
      return false;
    }
  }

  function generateId(prefix = "id") {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
  }

  function slugifyDomain(nameOrId) {
    return String(nameOrId || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function formatDomainTitle(slugOrName) {
    const raw = String(slugOrName || "").trim();
    if (!raw) return "Custom Domain";
    if (!/^[a-z0-9-]+$/.test(raw)) return raw;
    return raw
      .split("-")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  /* ========================================================================
     User Authentication & Profile Persistence
     ======================================================================== */

  function getUsersMap() {
    const map = safeRead(KEYS.USERS, {});
    return map && typeof map === "object" && !Array.isArray(map) ? map : {};
  }

  function getSavedUsers() {
    const map = getUsersMap();
    return Object.values(map).sort(
      (a, b) => new Date(b.lastLoginAt || 0) - new Date(a.lastLoginAt || 0)
    );
  }

  function getCurrentUser() {
    const email = normalizeEmail(safeRead(KEYS.CURRENT_USER, ""));
    if (!email) return null;
    const users = getUsersMap();
    return users[email] || null;
  }

  function loginUser({ email, name, provider = "email" }) {
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      throw new Error("Please enter a valid email address.");
    }

    const users = getUsersMap();
    const existing = users[cleanEmail];
    const defaultName = cleanEmail.split("@")[0].replace(/[._-]+/g, " ");
    const cleanName = String(name || "").trim() || (existing ? existing.name : defaultName);

    if (cleanName.length < 2) {
      throw new Error("Please enter your name (at least 2 characters).");
    }

    const now = new Date().toISOString();
    const userRecord = {
      email: cleanEmail,
      name: cleanName,
      provider: provider === "google" ? "google" : existing ? existing.provider : "email",
      createdAt: existing ? existing.createdAt : now,
      lastLoginAt: now,
      lastLogoutAt: existing ? existing.lastLogoutAt || null : null
    };

    users[cleanEmail] = userRecord;
    safeWrite(KEYS.USERS, users);
    safeWrite(KEYS.CURRENT_USER, cleanEmail);
    ensureUserBucket(cleanEmail);

    return userRecord;
  }

  function loginWithEmail({ email, name }) {
    return loginUser({ email, name, provider: "email" });
  }

  function loginWithGoogle({ email, name }) {
    return loginUser({ email, name, provider: "google" });
  }

  function logoutUser() {
    const current = getCurrentUser();
    if (current) {
      const users = getUsersMap();
      if (users[current.email]) {
        users[current.email].lastLogoutAt = new Date().toISOString();
        safeWrite(KEYS.USERS, users);
      }
    }
    try {
      global.localStorage.removeItem(KEYS.CURRENT_USER);
    } catch (_) {
      // ignore
    }
  }

  /* ========================================================================
     Per-User Quiz History & Best Scores
     ======================================================================== */

  function getAllUserDataMap() {
    const map = safeRead(KEYS.USER_DATA, {});
    return map && typeof map === "object" && !Array.isArray(map) ? map : {};
  }

  function getActiveBucketKey() {
    const user = getCurrentUser();
    return user ? user.email : "__guest__";
  }

  function ensureUserBucket(bucketKey) {
    const all = getAllUserDataMap();
    if (!all[bucketKey] || typeof all[bucketKey] !== "object") {
      all[bucketKey] = {
        history: [],
        bestScores: {},
        lastResult: null
      };
      safeWrite(KEYS.USER_DATA, all);
    }
    return all[bucketKey];
  }

  function readBucket(bucketKey = getActiveBucketKey()) {
    const all = getAllUserDataMap();
    return (
      all[bucketKey] || {
        history: [],
        bestScores: {},
        lastResult: null
      }
    );
  }

  function writeBucket(bucketData, bucketKey = getActiveBucketKey()) {
    const all = getAllUserDataMap();
    all[bucketKey] = bucketData;
    safeWrite(KEYS.USER_DATA, all);
  }

  function getHistory(emailKey) {
    const bucket = readBucket(emailKey || getActiveBucketKey());
    return Array.isArray(bucket.history) ? bucket.history : [];
  }

  function getAttemptById(attemptId) {
    if (!attemptId) return null;
    return getHistory().find((item) => item.id === attemptId) || null;
  }

  function getBestScores(emailKey) {
    const bucket = readBucket(emailKey || getActiveBucketKey());
    const map = bucket.bestScores;
    return map && typeof map === "object" && !Array.isArray(map) ? map : {};
  }

  function getBestScore(categoryId) {
    const all = getBestScores();
    return all[categoryId] || null;
  }

  function getUserStats(emailKey) {
    const history = getHistory(emailKey);
    const totalAttempts = history.length;
    const completedCount = history.filter((h) => h.status !== "exited").length;
    const exitedCount = history.filter((h) => h.status === "exited").length;
    const totalQuestionsAttempted = history.reduce(
      (sum, h) => sum + (Number(h.attemptedCount) || 0),
      0
    );
    const avgPercentage =
      totalAttempts > 0
        ? Math.round(
            history.reduce((sum, h) => sum + (Number(h.percentage) || 0), 0) / totalAttempts
          )
        : 0;
    const bestOverall =
      totalAttempts > 0
        ? Math.max(...history.map((h) => Number(h.percentage) || 0))
        : 0;

    return {
      totalAttempts,
      completedCount,
      exitedCount,
      totalQuestionsAttempted,
      avgPercentage,
      bestOverall
    };
  }

  function recalculateBestScores(historyList) {
    const bestMap = {};
    for (const attempt of historyList) {
      const cat = attempt.categoryId;
      const existing = bestMap[cat];
      if (
        !existing ||
        attempt.percentage > existing.percentage ||
        (attempt.percentage === existing.percentage && attempt.score > existing.score)
      ) {
        bestMap[cat] = {
          categoryId: cat,
          categoryName: attempt.categoryName,
          score: attempt.score,
          total: attempt.total,
          percentage: attempt.percentage,
          achievedAt: attempt.completedAt
        };
      }
    }
    return bestMap;
  }

  function saveAttempt(attemptPayload) {
    const user = getCurrentUser();
    const bucketKey = user ? user.email : "__guest__";
    const bucket = readBucket(bucketKey);
    const history = Array.isArray(bucket.history) ? bucket.history.slice() : [];

    const total = Number(attemptPayload.total) || 0;
    const attemptedCount =
      attemptPayload.attemptedCount !== undefined
        ? Number(attemptPayload.attemptedCount)
        : total;

    const attempt = {
      id: attemptPayload.id || generateId("att"),
      userEmail: user ? user.email : null,
      userName: user ? user.name : "Guest",
      status: attemptPayload.status === "exited" ? "exited" : "completed",
      categoryId: attemptPayload.categoryId,
      categoryName: attemptPayload.categoryName,
      score: Number(attemptPayload.score) || 0,
      total,
      attemptedCount,
      correctCount: Number(attemptPayload.correctCount) || 0,
      incorrectCount: Number(attemptPayload.incorrectCount) || 0,
      timedOutCount: Number(attemptPayload.timedOutCount) || 0,
      percentage: Number(attemptPayload.percentage) || 0,
      durationSeconds: Number(attemptPayload.durationSeconds) || 0,
      completedAt: attemptPayload.completedAt || new Date().toISOString(),
      review: Array.isArray(attemptPayload.review) ? attemptPayload.review : []
    };

    const bestScores =
      bucket.bestScores && typeof bucket.bestScores === "object" ? { ...bucket.bestScores } : {};
    const prevBest = bestScores[attempt.categoryId];
    const isNewBest =
      attempt.score > 0 &&
      (!prevBest ||
        attempt.percentage > prevBest.percentage ||
        (attempt.percentage === prevBest.percentage && attempt.score > prevBest.score));

    history.unshift(attempt);
    const trimmed = history.slice(0, 100);

    if (isNewBest || !prevBest) {
      bestScores[attempt.categoryId] = {
        categoryId: attempt.categoryId,
        categoryName: attempt.categoryName,
        score: attempt.score,
        total: attempt.total,
        percentage: attempt.percentage,
        achievedAt: attempt.completedAt
      };
    }

    const lastResult = { attempt, isNewBest };
    writeBucket(
      {
        history: trimmed,
        bestScores,
        lastResult
      },
      bucketKey
    );

    return lastResult;
  }

  function deleteAttempt(attemptId) {
    const bucketKey = getActiveBucketKey();
    const bucket = readBucket(bucketKey);
    const updated = (bucket.history || []).filter((item) => item.id !== attemptId);
    const bestScores = recalculateBestScores(updated);
    const lastResult =
      bucket.lastResult && bucket.lastResult.attempt && bucket.lastResult.attempt.id === attemptId
        ? updated[0]
          ? { attempt: updated[0], isNewBest: false }
          : null
        : bucket.lastResult;

    writeBucket({ history: updated, bestScores, lastResult }, bucketKey);
    return updated;
  }

  function clearHistory() {
    const bucketKey = getActiveBucketKey();
    writeBucket({ history: [], bestScores: {}, lastResult: null }, bucketKey);
  }

  function getLastResult() {
    const bucket = readBucket();
    return bucket.lastResult || null;
  }

  /* ========================================================================
     Dynamic Custom Domains
     ======================================================================== */

  function getCustomDomains() {
    const list = safeRead(KEYS.CUSTOM_DOMAINS, []);
    return Array.isArray(list) ? list : [];
  }

  function registerCustomDomain(domainNameOrId, description = "") {
    const id = slugifyDomain(domainNameOrId);
    if (!id) throw new Error("Domain name must contain letters or numbers.");

    const builtInIds = [
      "python",
      "dsa",
      "html-css",
      "javascript",
      "java",
      "software-eng",
      "cs-core"
    ];
    if (builtInIds.includes(id)) {
      return { id, isBuiltIn: true };
    }

    const existing = getCustomDomains();
    const found = existing.find((d) => d.id === id);
    if (found) return found;

    const cleanName = formatDomainTitle(domainNameOrId);
    const iconText = cleanName
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 3)
      .toUpperCase() || "CS";

    const record = {
      id,
      name: cleanName,
      shortName: cleanName.slice(0, 14),
      icon: iconText,
      description:
        String(description || "").trim() ||
        `Custom uploaded question set for ${cleanName}.`,
      topics: [cleanName, "Uploaded Set"],
      isCustomDomain: true,
      createdAt: new Date().toISOString()
    };

    existing.push(record);
    safeWrite(KEYS.CUSTOM_DOMAINS, existing);
    return record;
  }

  /* ========================================================================
     Custom Questions CRUD + Flexible Bulk Importer (JSON & CSV)
     ======================================================================== */

  function getCustomQuestions() {
    const list = safeRead(KEYS.CUSTOM_QUESTIONS, []);
    return Array.isArray(list) ? list : [];
  }

  /**
   * Resolves flexible correctIndex / correctAnswer values:
   * 0-3, 1-4, "A"-"D", "(B)", "Option C", "Ans: D", or matching option text.
   */
  function resolveCorrectIndex(raw, options) {
    if (raw.correctIndex !== undefined && raw.correctIndex !== null && raw.correctIndex !== "") {
      const idx = Number(raw.correctIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx <= 3) return idx;
    }

    const ans = raw.correctAnswer ?? raw.answer ?? raw.correct ?? raw.correctOption ?? raw.key;
    if (ans === undefined || ans === null) return -1;

    const str = String(ans).trim();
    if (!str) return -1;

    if (/^[0-3]$/.test(str)) return Number(str);
    if (/^[1-4]$/.test(str)) return Number(str) - 1;

    // Match patterns like "A", "a)", "(B)", "Option C", "Choice 2", "Ans: D"
    const cleanMarker = str
      .replace(/^(option|choice|ans(?:wer)?|key|correct)\s*[:.-]?\s*/i, "")
      .replace(/^[(\[]\s*([A-Da-d1-4])\s*[)\].:]?$/, "$1")
      .replace(/^([A-Da-d1-4])\s*[).:\]-]\s*$/, "$1")
      .trim();

    if (/^[1-4]$/.test(cleanMarker)) return Number(cleanMarker) - 1;
    const upper = cleanMarker.toUpperCase();
    const letterMap = { A: 0, B: 1, C: 2, D: 3 };
    if (upper in letterMap) return letterMap[upper];

    // Check prefix letter like "B. Stack" or "B) Stack"
    const prefixMatch = str.match(/^[(\[]?([A-Da-d])[)\].:\-]\s+(.+)$/);
    if (prefixMatch) {
      return letterMap[prefixMatch[1].toUpperCase()];
    }

    const lower = str.toLowerCase();
    const exactIdx = options.findIndex((o) => o.trim().toLowerCase() === lower);
    if (exactIdx !== -1) return exactIdx;

    const partialIdx = options.findIndex(
      (o) => lower.length >= 2 && o.trim().toLowerCase().includes(lower)
    );
    return partialIdx;
  }

  function normalizeQuestionInput(raw, fallbackCategory = "", opts = {}) {
    if (!raw || typeof raw !== "object") {
      throw new Error("Invalid question object.");
    }

    const allowLenient = Boolean(opts.lenient);
    const rawDomain = raw.category || raw.domain || raw.subject || fallbackCategory;
    const categoryId = slugifyDomain(rawDomain);
    if (!categoryId) {
      throw new Error("Domain / category is required.");
    }

    const question = String(raw.question || raw.prompt || raw.q || "").trim();
    const minLen = allowLenient ? 2 : 5;
    if (question.length < minLen) {
      throw new Error(`Question prompt must be at least ${minLen} characters.`);
    }

    let rawOptions = raw.options;
    if (!Array.isArray(rawOptions)) {
      rawOptions = [
        raw.optionA ?? raw.option1 ?? raw.a ?? "",
        raw.optionB ?? raw.option2 ?? raw.b ?? "",
        raw.optionC ?? raw.option3 ?? raw.c ?? "",
        raw.optionD ?? raw.option4 ?? raw.d ?? ""
      ];
    }

    if (rawOptions.length !== 4) {
      throw new Error("Exactly 4 options are required.");
    }

    const options = rawOptions.map((o) => String(o ?? "").trim());
    if (options.some((o) => o.length === 0)) {
      throw new Error("All 4 options must be non-empty.");
    }

    if (!allowLenient && new Set(options.map((o) => o.toLowerCase())).size < 4) {
      throw new Error("All 4 options must be distinct.");
    }

    let correctIndex = resolveCorrectIndex(raw, options);
    let answerAutoDefaulted = false;
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      if (allowLenient) {
        correctIndex = 0;
        answerAutoDefaulted = true;
      } else {
        throw new Error("Correct option must be 0-3, A-D, or match one of the 4 options.");
      }
    }

    return {
      category: categoryId,
      rawDomainName: String(rawDomain).trim(),
      question,
      options,
      correctIndex,
      explanation: String(raw.explanation || raw.reason || "").trim(),
      answerAutoDefaulted
    };
  }

  function validateQuestionPayload(q) {
    try {
      normalizeQuestionInput(q);
      return null;
    } catch (err) {
      return err.message;
    }
  }

  function addCustomQuestion(payload) {
    const normalized = normalizeQuestionInput(payload);
    registerCustomDomain(normalized.rawDomainName || normalized.category);

    const existing = getCustomQuestions();
    const record = {
      id: generateId("custom"),
      category: normalized.category,
      question: normalized.question,
      options: normalized.options,
      correctIndex: normalized.correctIndex,
      explanation: normalized.explanation,
      isCustom: true,
      createdAt: new Date().toISOString()
    };

    existing.unshift(record);
    safeWrite(KEYS.CUSTOM_QUESTIONS, existing);
    return record;
  }

  function updateCustomQuestion(id, payload) {
    const normalized = normalizeQuestionInput(payload);
    registerCustomDomain(normalized.rawDomainName || normalized.category);

    const existing = getCustomQuestions();
    const index = existing.findIndex((item) => item.id === id);
    if (index === -1) throw new Error("Custom question not found.");

    const updated = {
      ...existing[index],
      category: normalized.category,
      question: normalized.question,
      options: normalized.options,
      correctIndex: normalized.correctIndex,
      explanation: normalized.explanation,
      updatedAt: new Date().toISOString()
    };

    existing[index] = updated;
    safeWrite(KEYS.CUSTOM_QUESTIONS, existing);
    return updated;
  }

  function deleteCustomQuestion(id) {
    const existing = getCustomQuestions();
    const filtered = existing.filter((item) => item.id !== id);
    safeWrite(KEYS.CUSTOM_QUESTIONS, filtered);
    return filtered;
  }

  function deleteCustomQuestionsByCategory(categoryId) {
    const existing = getCustomQuestions();
    const filtered = existing.filter((item) => item.category !== categoryId);
    safeWrite(KEYS.CUSTOM_QUESTIONS, filtered);
    return existing.length - filtered.length;
  }

  function exportCustomQuestions(categoryFilter = "all") {
    const all = getCustomQuestions();
    const subset =
      categoryFilter && categoryFilter !== "all"
        ? all.filter((q) => q.category === categoryFilter)
        : all;
    return JSON.stringify(subset, null, 2);
  }

  function detectCsvDelimiter(firstLine) {
    const counts = { ",": 0, ";": 0, "\t": 0 };
    let inQuotes = false;
    for (let i = 0; i < firstLine.length; i++) {
      const ch = firstLine[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes && ch in counts) counts[ch]++;
    }
    if (counts["\t"] > counts[","] && counts["\t"] >= counts[";"]) return "\t";
    if (counts[";"] > counts[","]) return ";";
    return ",";
  }

  /**
   * Auto-detecting RFC-4180 CSV/TSV parser supporting flexible headers and headerless sheets.
   */
  function parseCsvQuestions(csvText) {
    const cleanText = String(csvText || "")
      .replace(/^\uFEFF/, "")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .trim();

    if (!cleanText) {
      throw new Error("CSV file is empty.");
    }

    const firstLine = cleanText.split("\n")[0] || "";
    const delimiter = detectCsvDelimiter(firstLine);

    const rows = [];
    let currentRow = [];
    let currentField = "";
    let inQuotes = false;

    for (let i = 0; i < cleanText.length; i++) {
      const ch = cleanText[i];
      if (inQuotes) {
        if (ch === '"' && cleanText[i + 1] === '"') {
          currentField += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          currentField += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField);
        currentField = "";
      } else if (ch === "\n") {
        currentRow.push(currentField);
        if (currentRow.some((cell) => cell.trim() !== "")) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = "";
      } else {
        currentField += ch;
      }
    }
    if (currentField.length > 0 || currentRow.length > 0) {
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim() !== "")) {
        rows.push(currentRow);
      }
    }

    if (rows.length === 0) {
      throw new Error("No rows found in CSV file.");
    }

    const normalizeHeader = (h) => String(h || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    const headers = rows[0].map(normalizeHeader);
    const findCol = (aliases) => headers.findIndex((h) => aliases.includes(h));

    let qIdx = findCol(["question", "questions", "questiontext", "prompt", "q", "statement", "ques", "problem"]);
    let aIdx = findCol(["optiona", "option1", "opta", "opt1", "choicea", "choice1", "a", "ans1", "answer1"]);
    let bIdx = findCol(["optionb", "option2", "optb", "opt2", "choiceb", "choice2", "b", "ans2", "answer2"]);
    let cIdx = findCol(["optionc", "option3", "optc", "opt3", "choicec", "choice3", "c", "ans3", "answer3"]);
    let dIdx = findCol(["optiond", "option4", "optd", "opt4", "choiced", "choice4", "d", "ans4", "answer4"]);
    let ansIdx = findCol(["correct", "correctanswer", "correctoption", "correctindex", "answer", "ans", "key", "rightanswer"]);
    let expIdx = findCol(["explanation", "reason", "notes", "hint", "description"]);
    let domIdx = findCol(["domain", "category", "subject", "topic", "track"]);

    let dataRows = rows.slice(1);

    // Headerless fallback: if standard headers weren't detected, infer positional columns
    if (qIdx === -1 || aIdx === -1 || bIdx === -1 || cIdx === -1 || dIdx === -1) {
      const looksLikeHeader =
        headers.includes("question") || headers.includes("answer") || headers.includes("optiona");
      dataRows = looksLikeHeader ? rows.slice(1) : rows;
      const sample = dataRows[0] || [];
      if (sample.length < 5) {
        throw new Error(
          "CSV needs at least 5-6 columns: question, optionA, optionB, optionC, optionD, correct."
        );
      }
      // If first column looks like a serial number ("1", "2", "Q1"), offset by 1
      const hasSerialCol = sample.length >= 7 && /^(?:q?\d+|id|sr\.?no)$/i.test(sample[0].trim());
      const off = hasSerialCol ? 1 : 0;
      qIdx = off;
      aIdx = off + 1;
      bIdx = off + 2;
      cIdx = off + 3;
      dIdx = off + 4;
      ansIdx = sample.length > off + 5 ? off + 5 : -1;
      expIdx = sample.length > off + 6 ? off + 6 : -1;
      domIdx = sample.length > off + 7 ? off + 7 : -1;
    }

    return dataRows.map((cols) => ({
      question: cols[qIdx] || "",
      options: [cols[aIdx] || "", cols[bIdx] || "", cols[cIdx] || "", cols[dIdx] || ""],
      correctAnswer: ansIdx !== -1 ? cols[ansIdx] || "" : "",
      explanation: expIdx !== -1 ? cols[expIdx] || "" : "",
      category: domIdx !== -1 ? cols[domIdx] || "" : ""
    }));
  }

  /**
   * Parses plain-text or PDF-extracted MCQ banks into structured question objects.
   * Supports inline options, A)/A./(A) prefixes, inline Answer: lines, and trailing Answer Key blocks.
   */
  function parseTextQuestions(rawText) {
    const normalizedText = String(rawText || "")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n");

    // Split optional trailing Answer Key section (with or without colon)
    const keySplit = normalizedText.split(/\n\s*(?:answer\s*key|answers)\s*:?\s*\n/i);
    const bodyText = keySplit[0] || normalizedText;
    const keySection = keySplit[1] || "";

    const answerKeyMap = {};
    if (keySection) {
      const keyMatches = keySection.matchAll(/(?:^|[\s,;])(?:q\s*)?(\d+)\s*[.):\-–]\s*\(?([A-Da-d1-4])\)?/gi);
      for (const m of keyMatches) {
        answerKeyMap[Number(m[1])] = m[2].toUpperCase();
      }
    }

    // Expand inline options like "A) foo B) bar C) baz D) qux" onto separate lines
    const expanded = bodyText.replace(
      /\s+(?=\(?[B-Db-d][).:]\s+)/g,
      "\n"
    );

    const lines = expanded.split("\n").map((l) => l.trim()).filter(Boolean);
    const parsed = [];
    let current = null;
    let qCounter = 0;

    const flushCurrent = () => {
      if (!current) return;
      if (current.options.length === 4 && current.question) {
        if (!current.correctAnswer && current.qNum && answerKeyMap[current.qNum]) {
          current.correctAnswer = answerKeyMap[current.qNum];
        }
        parsed.push({
          question: current.question.trim(),
          options: current.options,
          correctAnswer: current.correctAnswer,
          explanation: current.explanation.trim()
        });
      }
      current = null;
    };

    for (const line of lines) {
      // Option line: A) ..., (A) ..., A. ..., 1) ... (only if inside a question)
      const optMatch = line.match(/^(?:\(([A-Da-d])\)|([A-Da-d])[).:\-])\s+(.+)$/);
      if (optMatch && current) {
        const letter = (optMatch[1] || optMatch[2]).toUpperCase();
        let optText = optMatch[3].trim();
        // Check if option is marked with trailing * or [correct] or (correct)
        if (/(\*|\[\s*correct\s*\]|\(\s*correct\s*\))$/i.test(optText)) {
          optText = optText.replace(/(\*|\[\s*correct\s*\]|\(\s*correct\s*\))$/i, "").trim();
          current.correctAnswer = letter;
        }
        const idxMap = { A: 0, B: 1, C: 2, D: 3 };
        const slot = idxMap[letter];
        if (slot !== undefined) {
          current.options[slot] = optText;
          continue;
        }
      }

      // Answer line: Answer: B / Ans: Option B / Correct Answer: ...
      const ansMatch = line.match(/^(?:correct\s*answer|correct\s*option|answer|ans|correct|key)\s*[:.\-]\s*(.+)$/i);
      if (ansMatch && current) {
        current.correctAnswer = ansMatch[1].trim();
        continue;
      }

      // Explanation line
      const expMatch = line.match(/^(?:explanation|reason|note|solution)\s*[:.\-]\s*(.+)$/i);
      if (expMatch && current) {
        current.explanation = `${current.explanation} ${expMatch[1].trim()}`.trim();
        continue;
      }

      // New numbered question line: "1. ...", "Q1) ...", "Question 1: ..."
      const qNumMatch = line.match(/^(?:question\s*|q\.?\s*)?(\d+)\s*[.):\-]\s+(.+)$/i);
      if (qNumMatch) {
        flushCurrent();
        qCounter = Number(qNumMatch[1]);
        current = {
          qNum: qCounter,
          question: qNumMatch[2].trim(),
          options: [],
          correctAnswer: "",
          explanation: ""
        };
        continue;
      }

      // Unnumbered question line ending in '?' or ':' when previous question already has 4 options (or none started)
      if (!current || current.options.length === 4) {
        if (current && current.options.length === 4) flushCurrent();
        qCounter += 1;
        current = {
          qNum: qCounter,
          question: line.replace(/^Q\s*[:.\-]\s*/i, "").trim(),
          options: [],
          correctAnswer: "",
          explanation: ""
        };
      } else if (current.options.length === 0) {
        // Multi-line question continuation before options start
        current.question = `${current.question} ${line}`.trim();
      }
    }

    flushCurrent();
    if (parsed.length === 0) {
      throw new Error(
        "Could not detect MCQ questions with 4 options (A-D) in the text/PDF."
      );
    }
    return parsed;
  }

  /**
   * Validates and prepares a parsed batch for preview & confirmation before publishing.
   */
  function stageBulkQuestions(items, options = {}) {
    if (!Array.isArray(items)) {
      throw new Error("Question set must be an array of question objects.");
    }

    const fallbackCategory = options.fallbackCategory || "";
    const forceCategory = Boolean(options.forceCategory);
    const existing = getCustomQuestions();
    const seenPrompts = new Set(
      existing.map((q) => `${q.category}::${q.question.trim().toLowerCase()}`)
    );

    const ready = [];
    const skippedDetails = [];
    let autoDefaultedCount = 0;

    items.forEach((raw, idx) => {
      try {
        const preparedRaw =
          forceCategory && fallbackCategory
            ? { ...raw, category: fallbackCategory, domain: fallbackCategory }
            : raw;
        const normalized = normalizeQuestionInput(preparedRaw, fallbackCategory, { lenient: true });
        const fingerprint = `${normalized.category}::${normalized.question.toLowerCase()}`;
        if (seenPrompts.has(fingerprint)) {
          skippedDetails.push(`Row ${idx + 1}: duplicate question skipped`);
          return;
        }
        seenPrompts.add(fingerprint);
        if (normalized.answerAutoDefaulted) autoDefaultedCount++;
        ready.push(normalized);
      } catch (err) {
        skippedDetails.push(`Row ${idx + 1}: ${err.message}`);
      }
    });

    return { ready, skippedDetails, autoDefaultedCount };
  }

  /**
   * Imports an array of question objects into custom storage.
   * @param {Array} items
   * @param {{ fallbackCategory?: string, forceCategory?: boolean }} options
   * @returns {{ added: number, skipped: number, domains: string[], skippedDetails: string[] }}
   */
  function importCustomQuestions(items, options = {}) {
    const { ready, skippedDetails } = stageBulkQuestions(items, options);
    const existing = getCustomQuestions();
    const touchedDomains = new Set();

    for (const normalized of ready) {
      registerCustomDomain(normalized.rawDomainName || normalized.category);
      touchedDomains.add(normalized.category);
      existing.unshift({
        id: generateId("custom"),
        category: normalized.category,
        question: normalized.question,
        options: normalized.options,
        correctIndex: normalized.correctIndex,
        explanation: normalized.explanation,
        isCustom: true,
        createdAt: new Date().toISOString()
      });
    }

    safeWrite(KEYS.CUSTOM_QUESTIONS, existing);
    return {
      added: ready.length,
      skipped: skippedDetails.length,
      domains: [...touchedDomains],
      skippedDetails
    };
  }

  /* ========================================================================
     Theme Manager (Light Mode Default)
     ======================================================================== */

  function getTheme() {
    try {
      const saved = global.localStorage.getItem(KEYS.THEME);
      return saved === "dark" ? "dark" : "light";
    } catch (_) {
      return "light";
    }
  }

  function applyTheme(theme) {
    const resolved = theme === "dark" ? "dark" : "light";
    try {
      global.localStorage.setItem(KEYS.THEME, resolved);
    } catch (_) {
      // ignore
    }
    if (global.document && global.document.documentElement) {
      if (resolved === "dark") {
        global.document.documentElement.setAttribute("data-theme", "dark");
      } else {
        global.document.documentElement.removeAttribute("data-theme");
      }
      const btn = global.document.getElementById("themeToggle");
      if (btn) {
        btn.setAttribute("aria-pressed", String(resolved === "dark"));
        btn.textContent = resolved === "dark" ? "☀ Light" : "☾ Dark";
        btn.title = resolved === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
      }
    }
    return resolved;
  }

  function initTheme() {
    const current = applyTheme(getTheme());
    if (global.document) {
      const btn = global.document.getElementById("themeToggle");
      if (btn && !btn.dataset.themeBound) {
        btn.dataset.themeBound = "1";
        btn.addEventListener("click", () => {
          const next = getTheme() === "dark" ? "light" : "dark";
          applyTheme(next);
        });
      }
    }
    return current;
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderNavbarUser(onLogoutCallback) {
    if (!global.document) return;
    const slot = global.document.getElementById("navUserSlot");
    if (!slot) return;

    const user = getCurrentUser();
    if (!user) {
      slot.innerHTML = `<a href="index.html" class="btn btn-primary btn-sm">Sign In</a>`;
      return;
    }

    const initial = escHtml((user.name || user.email || "U").trim().charAt(0).toUpperCase());
    slot.innerHTML = `
      <div class="user-pill" title="${escHtml(user.email)}">
        <span class="user-avatar" aria-hidden="true">${initial}</span>
        <span class="user-pill-name">${escHtml(user.name)}</span>
        <button type="button" class="user-logout-btn" id="navLogoutBtn" title="Exit &amp; Sign Out">
          Logout
        </button>
      </div>
    `;

    const logoutBtn = global.document.getElementById("navLogoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        logoutUser();
        if (typeof onLogoutCallback === "function") {
          onLogoutCallback();
        } else {
          global.location.href = "index.html";
        }
      });
    }
  }

  if (global.document) {
    if (global.document.readyState === "loading") {
      global.document.addEventListener("DOMContentLoaded", () => {
        initTheme();
        renderNavbarUser();
      });
    } else {
      initTheme();
      renderNavbarUser();
    }
  }

  global.QuizStorage = {
    KEYS,
    isValidEmail,
    slugifyDomain,
    formatDomainTitle,
    getSavedUsers,
    getCurrentUser,
    loginUser,
    loginWithEmail,
    loginWithGoogle,
    logoutUser,
    getUserStats,
    getHistory,
    getAttemptById,
    getBestScores,
    getBestScore,
    saveAttempt,
    deleteAttempt,
    clearHistory,
    getLastResult,
    getCustomDomains,
    registerCustomDomain,
    getCustomQuestions,
    normalizeQuestionInput,
    validateQuestionPayload,
    addCustomQuestion,
    updateCustomQuestion,
    deleteCustomQuestion,
    deleteCustomQuestionsByCategory,
    exportCustomQuestions,
    parseCsvQuestions,
    parseTextQuestions,
    stageBulkQuestions,
    importCustomQuestions,
    getTheme,
    applyTheme,
    initTheme,
    renderNavbarUser
  };
})(window);
