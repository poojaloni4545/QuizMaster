/**
 * QuizMaster — Auto-Extracting Question Uploader & CRUD Manager (admin.js)
 * Automatically extracts all questions from CSV, PDF, JSON, and TXT files,
 * previews them, and prompts the user before publishing to the live quiz bank.
 */

(function () {
  "use strict";

  const NEW_DOMAIN_VALUE = "__new__";

  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  const navToggle = document.getElementById("navToggle");
  const navLinks = document.getElementById("navLinks");

  // Bulk Upload Elements
  const bulkDomainSelect = document.getElementById("bulkDomainSelect");
  const bulkNewDomainGroup = document.getElementById("bulkNewDomainGroup");
  const bulkNewDomainInput = document.getElementById("bulkNewDomainInput");
  const bulkForceDomainCheck = document.getElementById("bulkForceDomainCheck");
  const dropZone = document.getElementById("dropZone");
  const bulkFileInput = document.getElementById("bulkFileInput");
  const bulkPasteInput = document.getElementById("bulkPasteInput");
  const clearBulkBtn = document.getElementById("clearBulkBtn");
  const errBulkUpload = document.getElementById("errBulkUpload");
  const bulkPreviewPill = document.getElementById("bulkPreviewPill");
  const bulkParseSummary = document.getElementById("bulkParseSummary");
  const uploadSetBtn = document.getElementById("uploadSetBtn");
  const downloadSampleCsvBtn = document.getElementById("downloadSampleCsvBtn");
  const downloadSampleJsonBtn = document.getElementById("downloadSampleJsonBtn");
  const exportJsonBtn = document.getElementById("exportJsonBtn");

  // Staged Preview & Publish Modal Elements
  const stagedPreviewBox = document.getElementById("stagedPreviewBox");
  const stagedTitle = document.getElementById("stagedTitle");
  const stagedSubtitle = document.getElementById("stagedSubtitle");
  const stagedPreviewList = document.getElementById("stagedPreviewList");
  const discardStagedBtn = document.getElementById("discardStagedBtn");
  const publishStagedBtn = document.getElementById("publishStagedBtn");

  const publishModal = document.getElementById("publishModal");
  const publishModalTitle = document.getElementById("publishModalTitle");
  const publishModalBody = document.getElementById("publishModalBody");
  const publishModalSample = document.getElementById("publishModalSample");
  const reviewBeforePublishBtn = document.getElementById("reviewBeforePublishBtn");
  const confirmPublishBtn = document.getElementById("confirmPublishBtn");

  // Single Question Form Elements
  const questionForm = document.getElementById("questionForm");
  const editingQuestionId = document.getElementById("editingQuestionId");
  const formHeading = document.getElementById("formHeading");
  const formModePill = document.getElementById("formModePill");
  const categorySelect = document.getElementById("categorySelect");
  const singleNewDomainGroup = document.getElementById("singleNewDomainGroup");
  const singleNewDomainInput = document.getElementById("singleNewDomainInput");
  const questionInput = document.getElementById("questionInput");
  const questionPreview = document.getElementById("questionPreview");
  const insertCodeSnippetBtn = document.getElementById("insertCodeSnippetBtn");
  const optionInputs = [
    document.getElementById("opt0"),
    document.getElementById("opt1"),
    document.getElementById("opt2"),
    document.getElementById("opt3")
  ];
  const explanationInput = document.getElementById("explanationInput");
  const saveQuestionBtn = document.getElementById("saveQuestionBtn");
  const resetFormBtn = document.getElementById("resetFormBtn");

  const errCategory = document.getElementById("errCategory");
  const errQuestion = document.getElementById("errQuestion");
  const errOptions = document.getElementById("errOptions");

  // Bank Explorer Elements
  const bankStatsPill = document.getElementById("bankStatsPill");
  const filterCategorySelect = document.getElementById("filterCategorySelect");
  const filterSourceSelect = document.getElementById("filterSourceSelect");
  const searchQuestionsInput = document.getElementById("searchQuestionsInput");
  const clearDomainSetWrap = document.getElementById("clearDomainSetWrap");
  const clearDomainSetBtn = document.getElementById("clearDomainSetBtn");
  const bankList = document.getElementById("bankList");

  // Delete Confirmation Modal
  const deleteModal = document.getElementById("deleteModal");
  const deleteModalTitle = document.getElementById("deleteModalTitle");
  const deleteModalBody = document.getElementById("deleteModalBody");
  const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

  let pendingDeleteAction = null;
  let stagedUpload = null; // { rawItems, targetDomain, sourceLabel, stagedResult }

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3800);
  }

  function clearErrors() {
    [errCategory, errQuestion, errOptions].forEach((el) => {
      el.textContent = "";
      el.classList.remove("visible");
    });
  }

  function showError(el, message) {
    el.textContent = message;
    el.classList.add("visible");
  }

  function populateDomainDropdowns() {
    const categories = QuizBank.getCategories();

    const prevBulk = bulkDomainSelect.value;
    const prevSingle = categorySelect.value;
    const prevFilter = filterCategorySelect.value;

    const domainOptionsHtml = categories
      .map((c) => {
        const counts = QuizBank.getCategoryCounts(c.id);
        return `<option value="${QuizBank.escapeHtml(c.id)}">${QuizBank.escapeHtml(c.name)} (${counts.total})</option>`;
      })
      .join("");

    bulkDomainSelect.innerHTML =
      domainOptionsHtml + `<option value="${NEW_DOMAIN_VALUE}">+ Create New Custom Domain...</option>`;
    categorySelect.innerHTML =
      domainOptionsHtml + `<option value="${NEW_DOMAIN_VALUE}">+ Create New Custom Domain...</option>`;
    filterCategorySelect.innerHTML = `<option value="all">All Domains</option>${domainOptionsHtml}`;

    if (prevBulk && [...bulkDomainSelect.options].some((o) => o.value === prevBulk)) {
      bulkDomainSelect.value = prevBulk;
    }
    if (prevSingle && [...categorySelect.options].some((o) => o.value === prevSingle)) {
      categorySelect.value = prevSingle;
    }
    if (prevFilter && [...filterCategorySelect.options].some((o) => o.value === prevFilter)) {
      filterCategorySelect.value = prevFilter;
    }

    toggleNewDomainInputs();
  }

  function toggleNewDomainInputs() {
    bulkNewDomainGroup.hidden = bulkDomainSelect.value !== NEW_DOMAIN_VALUE;
    singleNewDomainGroup.hidden = categorySelect.value !== NEW_DOMAIN_VALUE;
  }

  /* ========================================================================
     Smart Auto-Parsers for CSV, PDF, JSON & Plain Text
     ======================================================================== */

  async function extractPdfText(file) {
    if (!window.pdfjsLib) {
      throw new Error(
        "PDF reader library could not load (check internet connection) — or copy-paste your PDF text into the box."
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pageTexts = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      // Group text items by Y coordinate to preserve line breaks accurately
      const lines = [];
      let currentLine = [];
      let lastY = null;

      for (const item of content.items) {
        const str = item.str;
        const y = item.transform ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.length) lines.push(currentLine.join(" ").trim());
          currentLine = [];
        }
        if (str.trim() !== "") currentLine.push(str);
        if (y !== null) lastY = y;
      }
      if (currentLine.length) lines.push(currentLine.join(" ").trim());
      pageTexts.push(lines.join("\n"));
    }

    const combined = pageTexts.join("\n").trim();
    if (!combined) {
      throw new Error("This PDF appears to be scanned images with no selectable text.");
    }
    return combined;
  }

  function parseAnyTextFormat(rawText, fileExt = "") {
    const trimmed = String(rawText || "").trim();
    if (!trimmed) throw new Error("The uploaded content is empty.");

    // 1. JSON
    if (fileExt === "json" || trimmed.startsWith("[") || trimmed.startsWith("{")) {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && Array.isArray(parsed.questions)) return parsed.questions;
      throw new Error("JSON must be an array of questions or { questions: [...] }.");
    }

    // 2. Explicit CSV or auto-detected delimited CSV/TSV
    if (fileExt === "csv") {
      return QuizStorage.parseCsvQuestions(trimmed);
    }

    const firstLine = trimmed.split("\n")[0] || "";
    const looksCsv =
      (firstLine.includes(",") && firstLine.split(",").length >= 5) ||
      (firstLine.includes(";") && firstLine.split(";").length >= 5) ||
      (firstLine.includes("\t") && firstLine.split("\t").length >= 5);

    if (looksCsv) {
      try {
        return QuizStorage.parseCsvQuestions(trimmed);
      } catch (_) {
        // Fall back to MCQ text parser if comma-heavy prose
      }
    }

    // 3. PDF / TXT MCQ format
    return QuizStorage.parseTextQuestions(trimmed);
  }

  function resolveBulkTargetDomain() {
    let targetDomain = bulkDomainSelect.value;
    if (targetDomain === NEW_DOMAIN_VALUE) {
      const newName = bulkNewDomainInput.value.trim();
      if (newName.length < 2) {
        throw new Error("Please enter a name for your new custom domain.");
      }
      return newName;
    }
    return targetDomain;
  }

  function renderMiniQuestionCards(container, normalizedQuestions, limit = 50) {
    const letters = ["A", "B", "C", "D"];
    container.innerHTML = normalizedQuestions
      .slice(0, limit)
      .map(
        (q, idx) => `
        <div class="bank-item" style="padding:0.75rem 0.9rem;">
          <div style="font-weight:600; font-size:0.88rem; margin-bottom:0.35rem;">
            ${idx + 1}. ${QuizBank.formatText(q.question)}
          </div>
          <div style="font-size:0.78rem; color:var(--text-success);">
            Answer: <strong>${letters[q.correctIndex]}</strong> — ${QuizBank.formatText(q.options[q.correctIndex])}
            ${q.answerAutoDefaulted ? `<span class="pill pill-warning" style="margin-left:0.35rem;">Defaulted to A</span>` : ""}
          </div>
        </div>
      `
      )
      .join("");
  }

  function stageAndPromptPublish(rawItems, sourceLabel) {
    let targetDomain;
    try {
      targetDomain = resolveBulkTargetDomain();
    } catch (err) {
      showError(errBulkUpload, err.message);
      return;
    }

    const staged = QuizStorage.stageBulkQuestions(rawItems, {
      fallbackCategory: targetDomain,
      forceCategory: bulkForceDomainCheck.checked
    });

    if (staged.ready.length === 0) {
      const firstErr = staged.skippedDetails[0] || "No valid new questions were found.";
      showError(errBulkUpload, `0 new questions accepted (${firstErr}).`);
      bulkPreviewPill.textContent = "0 accepted";
      bulkPreviewPill.className = "pill pill-danger";
      return;
    }

    stagedUpload = {
      rawItems,
      targetDomain,
      sourceLabel,
      stagedResult: staged
    };

    const domMeta = QuizBank.getCategoryMeta(QuizStorage.slugifyDomain(targetDomain));
    const domainDisplay = domMeta ? domMeta.name : targetDomain;

    bulkPreviewPill.textContent = `${staged.ready.length} questions extracted`;
    bulkPreviewPill.className = "pill pill-success";
    bulkParseSummary.textContent = `Extracted ${staged.ready.length} question(s) from ${sourceLabel}.`;

    // Populate Staged Banner
    stagedTitle.textContent = `${staged.ready.length} Question(s) Extracted from "${sourceLabel}"`;
    stagedSubtitle.textContent =
      `Target Domain: ${domainDisplay}` +
      (staged.skippedDetails.length > 0 ? ` • ${staged.skippedDetails.length} skipped` : "") +
      (staged.autoDefaultedCount > 0
        ? ` • ${staged.autoDefaultedCount} had no answer marker (defaulted to A)`
        : "");
    renderMiniQuestionCards(stagedPreviewList, staged.ready, 100);
    stagedPreviewBox.hidden = false;

    // Ask User Immediately When to Publish
    publishModalTitle.textContent = `Publish ${staged.ready.length} Questions?`;
    publishModalBody.innerHTML = `
      Extracted <strong>${staged.ready.length}</strong> question(s) from
      <code>${QuizBank.escapeHtml(sourceLabel)}</code> into domain
      <strong>${QuizBank.escapeHtml(domainDisplay)}</strong>.
      ${
        staged.skippedDetails.length > 0
          ? `<br><span style="color:var(--text-warning); font-size:0.84rem;">Skipped ${staged.skippedDetails.length} duplicate/invalid row(s).</span>`
          : ""
      }
      <br><br>Do you want to publish them to the live quiz now?
    `;

    renderMiniQuestionCards(publishModalSample, staged.ready, 5);
    confirmPublishBtn.textContent = `Yes, Publish ${staged.ready.length} Questions`;
    publishModal.classList.add("open");
    confirmPublishBtn.focus();
  }

  function commitStagedPublish() {
    if (!stagedUpload) return;

    const { rawItems, targetDomain, sourceLabel } = stagedUpload;
    const { added, skipped } = QuizStorage.importCustomQuestions(rawItems, {
      fallbackCategory: targetDomain,
      forceCategory: bulkForceDomainCheck.checked
    });

    const slug = QuizStorage.slugifyDomain(targetDomain);
    stagedUpload = null;
    publishModal.classList.remove("open");
    stagedPreviewBox.hidden = true;
    bulkPasteInput.value = "";
    bulkFileInput.value = "";
    bulkNewDomainInput.value = "";
    bulkPreviewPill.textContent = "Published!";
    bulkPreviewPill.className = "pill pill-success";
    bulkParseSummary.textContent = `Published ${added} question(s) from ${sourceLabel}.`;

    populateDomainDropdowns();
    if (bulkDomainSelect.querySelector(`option[value="${slug}"]`)) {
      bulkDomainSelect.value = slug;
    }
    toggleNewDomainInputs();
    renderBankList();

    showToast(
      `Published ${added} question(s) to live quizzes!${skipped > 0 ? ` (${skipped} skipped)` : ""}`,
      "success"
    );
  }

  async function processUploadedFile(file) {
    if (!file) return;
    errBulkUpload.classList.remove("visible");

    const ext = (file.name.split(".").pop() || "").toLowerCase();
    bulkPreviewPill.textContent = `Reading ${file.name}...`;
    bulkPreviewPill.className = "pill pill-accent";

    try {
      let textContent = "";
      if (ext === "pdf") {
        bulkParseSummary.textContent = "Extracting questions from PDF pages...";
        textContent = await extractPdfText(file);
      } else {
        textContent = await file.text();
      }

      bulkPasteInput.value = textContent;
      const items = parseAnyTextFormat(textContent, ext);
      stageAndPromptPublish(items, file.name);
    } catch (err) {
      bulkPreviewPill.textContent = "Read error";
      bulkPreviewPill.className = "pill pill-danger";
      showError(errBulkUpload, err.message || "Could not read this file.");
    }
  }

  function handlePasteExtractClick() {
    errBulkUpload.classList.remove("visible");
    const raw = bulkPasteInput.value.trim();
    if (!raw) {
      showError(errBulkUpload, "Upload a CSV/PDF/JSON file or paste questions first.");
      return;
    }

    try {
      const items = parseAnyTextFormat(raw);
      stageAndPromptPublish(items, "Pasted Question Set");
    } catch (err) {
      showError(errBulkUpload, err.message);
    }
  }

  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  /* ========================================================================
     Single Question Create / Edit
     ======================================================================== */

  function updatePreview() {
    const raw = questionInput.value.trim();
    if (!raw) {
      questionPreview.textContent = "Start typing to preview formatted code...";
      return;
    }
    questionPreview.innerHTML = QuizBank.formatText(raw);
  }

  function wrapSelectionWithBackticks() {
    const start = questionInput.selectionStart;
    const end = questionInput.selectionEnd;
    const value = questionInput.value;
    const selected = value.slice(start, end) || "code_here";
    const wrapped = `\`${selected}\``;

    questionInput.value = value.slice(0, start) + wrapped + value.slice(end);
    questionInput.focus();
    const cursorPos = start + wrapped.length;
    questionInput.setSelectionRange(cursorPos, cursorPos);
    updatePreview();
  }

  function getSelectedCorrectIndex() {
    const checked = document.querySelector('input[name="correctOption"]:checked');
    return checked ? Number(checked.value) : 0;
  }

  function setSelectedCorrectIndex(idx) {
    const radios = document.querySelectorAll('input[name="correctOption"]');
    radios.forEach((r) => {
      r.checked = Number(r.value) === Number(idx);
    });
  }

  function resetForm() {
    questionForm.reset();
    editingQuestionId.value = "";
    formHeading.textContent = "Add / Edit Single Question";
    formModePill.textContent = "Create Mode";
    saveQuestionBtn.textContent = "Save Question";
    setSelectedCorrectIndex(0);
    toggleNewDomainInputs();
    clearErrors();
    updatePreview();
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    clearErrors();

    let domainValue = categorySelect.value;
    if (domainValue === NEW_DOMAIN_VALUE) {
      const customName = singleNewDomainInput.value.trim();
      if (customName.length < 2) {
        showError(errCategory, "Please enter a name for the new custom domain.");
        singleNewDomainInput.focus();
        return;
      }
      domainValue = customName;
    }

    const question = questionInput.value.trim();
    const options = optionInputs.map((inp) => inp.value.trim());

    let valid = true;
    if (question.length < 5) {
      showError(errQuestion, "Question prompt must be at least 5 characters long.");
      valid = false;
    }
    if (options.some((o) => o.length === 0)) {
      showError(errOptions, "All 4 answer options are required.");
      valid = false;
    } else if (new Set(options.map((o) => o.toLowerCase())).size < 4) {
      showError(errOptions, "All 4 options must be distinct.");
      valid = false;
    }
    if (!valid) return;

    const payload = {
      category: domainValue,
      question,
      options,
      correctIndex: getSelectedCorrectIndex(),
      explanation: explanationInput.value.trim()
    };

    try {
      const editId = editingQuestionId.value;
      if (editId) {
        QuizStorage.updateCustomQuestion(editId, payload);
        showToast("Question updated successfully.", "success");
      } else {
        QuizStorage.addCustomQuestion(payload);
        showToast("Question added to bank.", "success");
      }
      populateDomainDropdowns();
      resetForm();
      renderBankList();
    } catch (err) {
      showError(errOptions, err.message || "Failed to save question.");
    }
  }

  function startEditQuestion(questionObj) {
    editingQuestionId.value = questionObj.id;
    populateDomainDropdowns();
    categorySelect.value = questionObj.category;
    toggleNewDomainInputs();
    questionInput.value = questionObj.question;
    questionObj.options.forEach((opt, i) => {
      if (optionInputs[i]) optionInputs[i].value = opt;
    });
    setSelectedCorrectIndex(questionObj.correctIndex);
    explanationInput.value = questionObj.explanation || "";

    formHeading.textContent = "Edit Uploaded Question";
    formModePill.textContent = "Editing";
    saveQuestionBtn.textContent = "Update Question";
    clearErrors();
    updatePreview();

    questionForm.scrollIntoView({ behavior: "smooth", block: "start" });
    questionInput.focus();
  }

  /* ========================================================================
     Question Bank Explorer
     ======================================================================== */

  function renderBankList() {
    const catFilter = filterCategorySelect.value;
    const sourceFilter = filterSourceSelect.value;
    const query = searchQuestionsInput.value.trim().toLowerCase();

    const allQuestions = QuizBank.getAllQuestions();
    const customCount = QuizStorage.getCustomQuestions().length;
    bankStatsPill.textContent = `${customCount} Uploaded • ${allQuestions.length} Total`;

    const customInSelectedCat =
      catFilter !== "all"
        ? QuizStorage.getCustomQuestions().filter((q) => q.category === catFilter).length
        : 0;
    clearDomainSetWrap.hidden = customInSelectedCat === 0;

    const filtered = allQuestions.filter((q) => {
      if (catFilter !== "all" && q.category !== catFilter) return false;
      if (sourceFilter === "custom" && !q.isCustom) return false;
      if (query) {
        const haystack = `${q.question} ${q.options.join(" ")} ${q.explanation || ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      const emptyMsg =
        sourceFilter === "custom" && customCount === 0
          ? "No uploaded questions yet. Drop a CSV or PDF above or switch the filter to view Built-in questions."
          : "No questions match your current filters.";
      bankList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">[ 0 MATCHES ]</div>
          <h3>Nothing to Display</h3>
          <p>${emptyMsg}</p>
        </div>
      `;
      return;
    }

    bankList.innerHTML = "";
    const letters = ["A", "B", "C", "D"];

    filtered.forEach((q) => {
      const catMeta = QuizBank.getCategoryMeta(q.category);
      const card = document.createElement("article");
      card.className = "bank-item";

      const actionsHtml = q.isCustom
        ? `
          <div class="bank-item-actions">
            <button type="button" class="btn btn-secondary btn-sm edit-btn">Edit</button>
            <button type="button" class="btn btn-danger btn-sm delete-btn">Delete</button>
          </div>
        `
        : `<span class="pill">Built-in</span>`;

      card.innerHTML = `
        <div class="bank-item-top">
          <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
            <span class="pill pill-accent">${QuizBank.escapeHtml(catMeta ? catMeta.name : q.category)}</span>
            ${q.isCustom ? `<span class="pill pill-success">Uploaded</span>` : ""}
          </div>
          ${actionsHtml}
        </div>
        <div style="font-weight:600; font-size:0.94rem;">${QuizBank.formatText(q.question)}</div>
        <div class="bank-options-mini">
          ${q.options
            .map(
              (opt, idx) => `
              <div class="bank-opt ${idx === q.correctIndex ? "is-correct" : ""}">
                <strong>${letters[idx]}.</strong> ${QuizBank.formatText(opt)}
              </div>
            `
            )
            .join("")}
        </div>
      `;

      if (q.isCustom) {
        card.querySelector(".edit-btn").addEventListener("click", () => startEditQuestion(q));
        card.querySelector(".delete-btn").addEventListener("click", () => {
          deleteModalTitle.textContent = "Delete Uploaded Question?";
          deleteModalBody.textContent = "Are you sure you want to permanently remove this question?";
          pendingDeleteAction = () => {
            QuizStorage.deleteCustomQuestion(q.id);
            if (editingQuestionId.value === q.id) resetForm();
            showToast("Question deleted.", "success");
          };
          deleteModal.classList.add("open");
          confirmDeleteBtn.focus();
        });
      }

      bankList.appendChild(card);
    });
  }

  // Event Wiring
  bulkDomainSelect.addEventListener("change", toggleNewDomainInputs);
  categorySelect.addEventListener("change", toggleNewDomainInputs);

  bulkFileInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) processUploadedFile(file);
  });

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.style.background = "var(--accent-soft-bg)";
  });
  dropZone.addEventListener("dragleave", () => {
    dropZone.style.background = "var(--bg-surface)";
  });
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.style.background = "var(--bg-surface)";
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) processUploadedFile(file);
  });

  clearBulkBtn.addEventListener("click", () => {
    bulkPasteInput.value = "";
    bulkFileInput.value = "";
    stagedUpload = null;
    stagedPreviewBox.hidden = true;
    errBulkUpload.classList.remove("visible");
    bulkPreviewPill.textContent = "Ready for file upload";
    bulkPreviewPill.className = "pill pill-accent";
  });

  uploadSetBtn.addEventListener("click", handlePasteExtractClick);
  confirmPublishBtn.addEventListener("click", commitStagedPublish);
  publishStagedBtn.addEventListener("click", commitStagedPublish);

  reviewBeforePublishBtn.addEventListener("click", () => {
    publishModal.classList.remove("open");
    stagedPreviewBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  publishModal.addEventListener("click", (e) => {
    if (e.target === publishModal) publishModal.classList.remove("open");
  });

  discardStagedBtn.addEventListener("click", () => {
    stagedUpload = null;
    stagedPreviewBox.hidden = true;
    bulkFileInput.value = "";
    bulkPreviewPill.textContent = "Discarded";
    bulkPreviewPill.className = "pill";
  });

  downloadSampleCsvBtn.addEventListener("click", () => {
    const sampleCsv = [
      "question,optionA,optionB,optionC,optionD,correct,explanation,domain",
      '"What is the output of `len([10, 20, 30])` in Python?",1,2,3,4,C,"`len()` returns the number of elements in the list.",python',
      '"Which data structure operates in LIFO order?",Queue,Stack,Min-Heap,Trie,B,"Stacks follow Last-In, First-Out semantics.",dsa',
      '"Which CSS property creates a grid container?","display: flex","display: grid","position: grid","float: grid",B,"`display: grid` enables CSS Grid layout.",html-css'
    ].join("\n");
    downloadTextFile("quizmaster-sample-set.csv", sampleCsv, "text/csv;charset=utf-8");
  });

  downloadSampleJsonBtn.addEventListener("click", () => {
    const sampleJson = [
      {
        category: "java",
        question: "Which keyword prevents a Java class from being subclassed?",
        options: ["final", "static", "abstract", "private"],
        correctAnswer: "A",
        explanation: "Declaring a class `final` prevents inheritance."
      },
      {
        category: "javascript",
        question: "Which method converts a JSON string into a JavaScript object?",
        options: ["JSON.stringify()", "JSON.parse()", "Object.assign()", "JSON.decode()"],
        correctAnswer: "JSON.parse()",
        explanation: "`JSON.parse()` parses a valid JSON string into a JS value."
      }
    ];
    downloadTextFile("quizmaster-sample-set.json", JSON.stringify(sampleJson, null, 2), "application/json");
  });

  exportJsonBtn.addEventListener("click", () => {
    const filterCat = filterCategorySelect.value;
    const custom = QuizStorage.getCustomQuestions();
    const subset = filterCat === "all" ? custom : custom.filter((q) => q.category === filterCat);
    if (subset.length === 0) {
      showToast("No uploaded questions to export for the selected filter.", "warning");
      return;
    }
    downloadTextFile(
      `quizmaster-questions-${filterCat}.json`,
      JSON.stringify(subset, null, 2),
      "application/json"
    );
    showToast(`Exported ${subset.length} question(s).`, "success");
  });

  clearDomainSetBtn.addEventListener("click", () => {
    const cat = filterCategorySelect.value;
    const meta = QuizBank.getCategoryMeta(cat);
    const label = meta ? meta.name : cat;
    deleteModalTitle.textContent = `Delete Uploaded "${label}" Questions?`;
    deleteModalBody.textContent = `This will remove all custom uploaded questions in "${label}". Built-in questions will remain untouched.`;
    pendingDeleteAction = () => {
      const removed = QuizStorage.deleteCustomQuestionsByCategory(cat);
      showToast(`Removed ${removed} uploaded question(s) from ${label}.`, "success");
    };
    deleteModal.classList.add("open");
    confirmDeleteBtn.focus();
  });

  questionInput.addEventListener("input", updatePreview);
  insertCodeSnippetBtn.addEventListener("click", wrapSelectionWithBackticks);
  questionForm.addEventListener("submit", handleFormSubmit);
  resetFormBtn.addEventListener("click", resetForm);

  filterCategorySelect.addEventListener("change", renderBankList);
  filterSourceSelect.addEventListener("change", renderBankList);
  searchQuestionsInput.addEventListener("input", renderBankList);

  cancelDeleteBtn.addEventListener("click", () => {
    pendingDeleteAction = null;
    deleteModal.classList.remove("open");
  });

  deleteModal.addEventListener("click", (e) => {
    if (e.target === deleteModal) {
      pendingDeleteAction = null;
      deleteModal.classList.remove("open");
    }
  });

  confirmDeleteBtn.addEventListener("click", () => {
    if (typeof pendingDeleteAction === "function") {
      pendingDeleteAction();
      pendingDeleteAction = null;
      deleteModal.classList.remove("open");
      populateDomainDropdowns();
      renderBankList();
    }
  });

  populateDomainDropdowns();
  updatePreview();
  renderBankList();
})();
