"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import mockTestService from "@/services/mockTestService";
import examService from "@/services/examService";
import syllabusService from "@/services/syllabusService";
import questionService from "@/services/questionService";

const TEST_TYPES = [
  { value: "full_length", label: "🏆 Full Length Mock Test", badgeColor: "bg-purple-950 text-purple-300 border-purple-800/40" },
  { value: "sectional", label: "📑 Sectional Subject Test", badgeColor: "bg-blue-950 text-blue-300 border-blue-800/40" },
  { value: "topic_wise", label: "📖 Topic-Wise Quiz", badgeColor: "bg-emerald-950 text-emerald-300 border-emerald-800/40" },
  { value: "pyq_mock", label: "📑 Previous Year Mock Exam", badgeColor: "bg-amber-950 text-amber-300 border-amber-800/40" },
  { value: "scholarship", label: "🎓 Mega Scholarship Test", badgeColor: "bg-rose-950 text-rose-300 border-rose-800/40" }
];

const DEFAULT_OPTIONS = [
  { id: "A", textHindi: "", textEnglish: "", isCorrect: true },
  { id: "B", textHindi: "", textEnglish: "", isCorrect: false },
  { id: "C", textHindi: "", textEnglish: "", isCorrect: false },
  { id: "D", textHindi: "", textEnglish: "", isCorrect: false }
];

export default function MockTestManagement({ showToast }) {
  const [mockTests, setMockTests] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [examFilter, setExamFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [topicFilter, setTopicFilter] = useState("all");
  const [filterSubjects, setFilterSubjects] = useState([]);
  const [filterTopics, setFilterTopics] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalItems: 0 });

  // Test Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isCustomTopicMode, setIsCustomTopicMode] = useState(false);

  // Test Form State (Dynamic Cascade: Exam -> Subject -> Topic)
  const [formSubjects, setFormSubjects] = useState([]);
  const [formTopics, setFormTopics] = useState([]);
  const [formData, setFormData] = useState({
    examId: "",
    subjectId: "",
    topicId: "",
    customTopicName: "",
    title: "",
    testType: "full_length",
    durationMinutes: 180,
    totalMarks: 200,
    totalQuestions: 150,
    negativeMarking: 0.33,
    passingMarks: 70,
    instructions: "1. All questions carry equal marks.\n2. Negative marking applies for every incorrect answer.\n3. Do not refresh or close the browser tab during the test.",
    isFree: true,
    price: 0,
    status: "published",
    autoGenerate: false,
    autoPopulateCount: 20,
    difficultyLevel: "all"
  });

  // =========================================================================
  // INTEGRATED QUESTION MANAGER MODAL STATE (Create, Upload & Map)
  // =========================================================================
  const [isQuestionManagerOpen, setIsQuestionManagerOpen] = useState(false);
  const [selectedTestForQuestions, setSelectedTestForQuestions] = useState(null);
  const [questionManagerTab, setQuestionManagerTab] = useState("mapped"); // 'mapped' | 'create' | 'upload' | 'browse' | 'autopopulate'
  const [mappedSearch, setMappedSearch] = useState("");

  // Create Question inside Test Form State
  const [createQuestionData, setCreateQuestionData] = useState({
    questionHindi: "",
    questionEnglish: "",
    options: DEFAULT_OPTIONS,
    correctAnswer: "A",
    explanationHindi: "",
    explanationEnglish: "",
    difficultyLevel: "medium",
    marks: 1.0,
    negativeMarks: 0.33,
    subjectId: "",
    topicId: ""
  });
  const [createSubjects, setCreateSubjects] = useState([]);
  const [createTopics, setCreateTopics] = useState([]);

  // Upload Questions inside Test State (Bulk JSON/CSV)
  const [uploadMode, setUploadMode] = useState("file"); // 'file' | 'paste'
  const [selectedFileName, setSelectedFileName] = useState("");
  const [selectedFileSize, setSelectedFileSize] = useState("");
  const [uploadJsonText, setUploadJsonText] = useState("");
  const [parsedBulkQuestions, setParsedBulkQuestions] = useState([]);
  const [bulkParseError, setBulkParseError] = useState(null);
  const [uploadSubjectId, setUploadSubjectId] = useState("");
  const [uploadTopicId, setUploadTopicId] = useState("");
  const [uploadSubjects, setUploadSubjects] = useState([]);
  const [uploadTopics, setUploadTopics] = useState([]);
  const fileInputRef = useRef(null);

  // Browse Question Vault State
  const [browseQuestions, setBrowseQuestions] = useState([]);
  const [browseSearch, setBrowseSearch] = useState("");
  const [browseSubjectFilter, setBrowseSubjectFilter] = useState("all");
  const [browseTopicFilter, setBrowseTopicFilter] = useState("all");
  const [browseDifficultyFilter, setBrowseDifficultyFilter] = useState("all");
  const [browseSubjects, setBrowseSubjects] = useState([]);
  const [browseTopics, setBrowseTopics] = useState([]);
  const [selectedBrowseIds, setSelectedBrowseIds] = useState([]);
  const [browseLoading, setBrowseLoading] = useState(false);

  // Auto-Populate State
  const [autoPopulateConfig, setAutoPopulateConfig] = useState({
    count: 20,
    difficultyLevel: "all",
    examId: "",
    subjectId: "",
    topicId: ""
  });
  const [autoPopulateSubjects, setAutoPopulateSubjects] = useState([]);
  const [autoPopulateTopics, setAutoPopulateTopics] = useState([]);

  // Load Exams
  useEffect(() => {
    const fetchExams = async () => {
      try {
        const res = await examService.getExams({ limit: 100 });
        const examsList = res.data?.exams || res.exams || (Array.isArray(res.data) ? res.data : []);
        setExams(examsList || []);
      } catch (err) {
        console.warn("Exams load error in MockTestManagement:", err);
      }
    };
    fetchExams();
  }, []);

  // Fetch Tests
  const fetchMockTests = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.currentPage,
        limit: 18,
        search: search.trim() || undefined,
        examId: examFilter !== "all" ? examFilter : undefined,
        subjectId: subjectFilter !== "all" ? subjectFilter : undefined,
        topicId: topicFilter !== "all" ? topicFilter : undefined,
        testType: typeFilter !== "all" ? typeFilter : undefined
      };

      const res = await mockTestService.getAllTests(params);
      const list = res.data?.mockTests || res.mockTests || (Array.isArray(res.data) ? res.data : []);
      setMockTests(list || []);
      if (res.data?.pagination || res.pagination) {
        setPagination(res.data?.pagination || res.pagination);
      }
    } catch (err) {
      console.warn("Tests load error:", err);
      showToast?.("error", err.message || "Failed to load mock tests");
    } finally {
      setLoading(false);
    }
  }, [pagination.currentPage, search, examFilter, subjectFilter, topicFilter, typeFilter, showToast]);

  useEffect(() => {
    fetchMockTests();
  }, [fetchMockTests]);

  // Reload single test's mapped questions and sync state
  const reloadTestQuestions = async (testId) => {
    try {
      const updated = await mockTestService.getTestById(testId);
      if (updated.data?.mockTest) {
        setSelectedTestForQuestions(updated.data.mockTest);
      }
      fetchMockTests();
    } catch (err) {
      console.error("Failed to reload test questions:", err);
    }
  };

  // Filter Cascade: Exam -> Subject -> Topic for Main Filter Toolbar
  useEffect(() => {
    const loadFilterSubjects = async () => {
      if (examFilter === "all") {
        setFilterSubjects([]);
        setSubjectFilter("all");
        setFilterTopics([]);
        setTopicFilter("all");
        return;
      }
      try {
        const subs = await examService.getExamSubjects(examFilter);
        setFilterSubjects(subs || []);
        setSubjectFilter("all");
        setFilterTopics([]);
        setTopicFilter("all");
      } catch (err) {
        console.warn("Filter subjects error:", err);
        setFilterSubjects([]);
      }
    };
    loadFilterSubjects();
  }, [examFilter]);

  useEffect(() => {
    const loadFilterTopics = async () => {
      if (subjectFilter === "all") {
        setFilterTopics([]);
        setTopicFilter("all");
        return;
      }
      try {
        const res = await syllabusService.getTopics(subjectFilter);
        const topicsList = res.data?.topics || res.data || res.topics || [];
        setFilterTopics(topicsList || []);
        setTopicFilter("all");
      } catch (err) {
        console.warn("Filter topics error:", err);
        setFilterTopics([]);
      }
    };
    loadFilterTopics();
  }, [subjectFilter]);

  // =========================================================================
  // OPEN QUESTION CONTROL CENTER (DIRECT TEST QUESTION ENGINE)
  // =========================================================================
  const handleOpenQuestionManager = async (test, targetTab = "mapped") => {
    try {
      setIsSaving(true);
      const res = await mockTestService.getTestById(test.id);
      if (res.data?.mockTest) {
        const t = res.data.mockTest;
        setSelectedTestForQuestions(t);
        setQuestionManagerTab(targetTab);

        // Load subjects and topics for this test's exam
        let testSubjects = [];
        if (t.examId) {
          testSubjects = await examService.getExamSubjects(t.examId).catch(() => []);
        }

        // Initialize Auto-Populate config
        setAutoPopulateConfig({
          count: 20,
          difficultyLevel: "all",
          examId: t.examId || "",
          subjectId: t.subjectId || "",
          topicId: t.topicId || ""
        });
        setAutoPopulateSubjects(testSubjects || []);

        // Initialize Create Question Form
        setCreateQuestionData({
          questionHindi: "",
          questionEnglish: "",
          options: [
            { id: "A", textHindi: "", textEnglish: "", isCorrect: true },
            { id: "B", textHindi: "", textEnglish: "", isCorrect: false },
            { id: "C", textHindi: "", textEnglish: "", isCorrect: false },
            { id: "D", textHindi: "", textEnglish: "", isCorrect: false }
          ],
          correctAnswer: "A",
          explanationHindi: "",
          explanationEnglish: "",
          difficultyLevel: "medium",
          marks: 1.0,
          negativeMarks: t.negativeMarking || 0.33,
          subjectId: t.subjectId || (testSubjects[0]?.id || ""),
          topicId: t.topicId || ""
        });
        setCreateSubjects(testSubjects || []);

        // Initialize Upload Form State
        setUploadSubjectId(t.subjectId || (testSubjects[0]?.id || ""));
        setUploadTopicId(t.topicId || "");
        setUploadSubjects(testSubjects || []);
        setSelectedFileName("");
        setSelectedFileSize("");
        setUploadJsonText("");
        setParsedBulkQuestions([]);
        setBulkParseError(null);

        // Initialize Browse state
        setBrowseSubjects(testSubjects || []);
        setBrowseSubjectFilter(t.subjectId ? String(t.subjectId) : "all");
        setSelectedBrowseIds([]);

        // Load topics for pre-selected subject
        const activeSubId = t.subjectId || (testSubjects[0]?.id || "");
        if (activeSubId) {
          try {
            const tRes = await syllabusService.getTopics(activeSubId);
            const topicList = tRes.data?.topics || tRes.data || tRes.topics || [];
            setAutoPopulateTopics(topicList);
            setCreateTopics(topicList);
            setUploadTopics(topicList);
            setBrowseTopics(topicList);
          } catch {
            setAutoPopulateTopics([]);
            setCreateTopics([]);
            setUploadTopics([]);
            setBrowseTopics([]);
          }
        }

        setIsQuestionManagerOpen(true);
      }
    } catch (err) {
      showToast?.("error", err.message || "Failed to load test questions");
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================================================
  // ACTION 1: CREATE QUESTION DIRECTLY IN MOCK TEST
  // =========================================================================
  const handleCreateOptionChange = (idx, field, value) => {
    const updated = [...createQuestionData.options];
    updated[idx][field] = value;
    setCreateQuestionData(prev => ({ ...prev, options: updated }));
  };

  const handleSelectCorrectOption = (optId) => {
    const updated = createQuestionData.options.map(o => ({
      ...o,
      isCorrect: o.id === optId
    }));
    setCreateQuestionData(prev => ({
      ...prev,
      options: updated,
      correctAnswer: optId
    }));
  };

  const handleCreateSubjectChange = async (subId) => {
    setCreateQuestionData(prev => ({ ...prev, subjectId: subId, topicId: "" }));
    if (!subId) {
      setCreateTopics([]);
      return;
    }
    try {
      const res = await syllabusService.getTopics(subId);
      const list = res.data?.topics || res.data || res.topics || [];
      setCreateTopics(list);
    } catch {
      setCreateTopics([]);
    }
  };

  const handleCreateAndAddQuestion = async (e) => {
    e.preventDefault();
    if (!selectedTestForQuestions) return;

    if (!createQuestionData.questionHindi && !createQuestionData.questionEnglish) {
      showToast?.("error", "Question text is required in either Hindi or English");
      return;
    }

    if (!createQuestionData.subjectId) {
      showToast?.("error", "Please select a subject for this question");
      return;
    }

    try {
      setIsSaving(true);
      const questionPayload = {
        ...createQuestionData,
        examId: selectedTestForQuestions.examId,
        marks: parseFloat(createQuestionData.marks) || 1.0,
        negativeMarks: parseFloat(createQuestionData.negativeMarks) || 0.33,
        status: "active"
      };

      const res = await questionService.createQuestion(questionPayload);
      const newQuestion = res.data?.question || res.question || res.data;
      const newQuestionId = newQuestion?.id;

      if (newQuestionId) {
        await mockTestService.addQuestions(selectedTestForQuestions.id, [newQuestionId]);
        await reloadTestQuestions(selectedTestForQuestions.id);
        showToast?.("success", "Question created and added to Mock Test! 🎯");

        // Reset form for next question
        setCreateQuestionData(prev => ({
          ...prev,
          questionHindi: "",
          questionEnglish: "",
          options: DEFAULT_OPTIONS,
          correctAnswer: "A",
          explanationHindi: "",
          explanationEnglish: ""
        }));
        setQuestionManagerTab("mapped");
      } else {
        throw new Error("Created question ID was not returned by server");
      }
    } catch (err) {
      showToast?.("error", err.message || "Failed to create question");
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================================================
  // ACTION 2: UPLOAD QUESTIONS (BULK JSON / CSV) DIRECTLY IN MOCK TEST
  // =========================================================================
  const normalizeUploadedQuestion = (q, index = 0) => {
    const optionLetters = ["A", "B", "C", "D", "E", "F"];

    // 1. Question text
    let questionHindi = q.questionHindi || "";
    let questionEnglish = q.questionEnglish || "";
    const rawQuestion = q.question || q.questionText || "";
    if (!questionHindi && !questionEnglish && rawQuestion) {
      if (/[\u0900-\u097F]/.test(rawQuestion)) {
        questionHindi = rawQuestion;
      } else {
        questionEnglish = rawQuestion;
      }
    }

    // 2. Identify raw answer
    const rawAns = q.correctAnswer !== undefined
      ? q.correctAnswer
      : (q.answer !== undefined
          ? q.answer
          : (q.ans !== undefined
              ? q.ans
              : (q.correctOption !== undefined
                  ? q.correctOption
                  : (q.correct_answer !== undefined
                      ? q.correct_answer
                      : (q.rightAnswer !== undefined
                          ? q.rightAnswer
                          : undefined)))));

    // 3. Raw options
    let rawOptions = q.options;
    if (!Array.isArray(rawOptions) || rawOptions.length === 0) {
      if (q.optionA || q.optionB) {
        rawOptions = [
          q.optionA || "",
          q.optionB || "",
          q.optionC || "",
          q.optionD || ""
        ];
      } else {
        rawOptions = ["", "", "", ""];
      }
    }

    // Check if any option object has isCorrect: true
    let optionWithCorrectFlag = null;
    rawOptions.forEach((opt, idx) => {
      if (typeof opt === "object" && opt !== null && (opt.isCorrect || opt.correct)) {
        optionWithCorrectFlag = opt.id || optionLetters[idx] || "A";
      }
    });

    let normalizedAnswer = "A";
    if (optionWithCorrectFlag) {
      normalizedAnswer = String(optionWithCorrectFlag).trim().toUpperCase();
    } else if (rawAns !== undefined && rawAns !== null) {
      if (typeof rawAns === "number") {
        if (rawAns >= 0 && rawAns <= 5) {
          normalizedAnswer = optionLetters[rawAns] || "A";
        } else if (rawAns >= 1 && rawAns <= 6) {
          normalizedAnswer = optionLetters[rawAns - 1] || "A";
        }
      } else {
        const strAns = String(rawAns).trim().toUpperCase();
        if (/^[1-6]$/.test(strAns)) {
          normalizedAnswer = optionLetters[parseInt(strAns, 10) - 1] || "A";
        } else if (/^[A-F]$/.test(strAns)) {
          normalizedAnswer = strAns;
        } else {
          const matchedIdx = rawOptions.findIndex((opt) => {
            if (typeof opt === "string") return opt.trim().toLowerCase() === String(rawAns).trim().toLowerCase();
            if (typeof opt === "object" && opt) {
              return (
                (opt.textHindi && opt.textHindi.trim() === String(rawAns).trim()) ||
                (opt.textEnglish && opt.textEnglish.trim().toLowerCase() === String(rawAns).trim().toLowerCase()) ||
                (opt.text && opt.text.trim().toLowerCase() === String(rawAns).trim().toLowerCase())
              );
            }
            return false;
          });
          if (matchedIdx !== -1) {
            normalizedAnswer = optionLetters[matchedIdx] || "A";
          } else {
            normalizedAnswer = strAns.charAt(0) || "A";
          }
        }
      }
    }

    // Standardize to at least 4 options
    const targetCount = Math.max(rawOptions.length, 4);
    const standardOptions = [];
    for (let i = 0; i < targetCount; i++) {
      const opt = rawOptions[i];
      const letter = typeof opt === "object" && opt?.id ? opt.id : optionLetters[i] || String(i + 1);
      let textHindi = "";
      let textEnglish = "";
      if (typeof opt === "string") {
        if (/[\u0900-\u097F]/.test(opt)) textHindi = opt;
        else textEnglish = opt;
      } else if (typeof opt === "object" && opt !== null) {
        textHindi = opt.textHindi || (opt.text && /[\u0900-\u097F]/.test(opt.text) ? opt.text : "");
        textEnglish = opt.textEnglish || (opt.text && !/[\u0900-\u097F]/.test(opt.text) ? opt.text : "");
      }
      standardOptions.push({
        id: letter,
        textHindi,
        textEnglish,
        isCorrect: letter.toUpperCase() === normalizedAnswer.toUpperCase()
      });
    }

    let explanationHindi = q.explanationHindi || "";
    let explanationEnglish = q.explanationEnglish || "";
    const rawExpl = q.explanation || q.solution || "";
    if (!explanationHindi && !explanationEnglish && rawExpl) {
      if (/[\u0900-\u097F]/.test(rawExpl)) explanationHindi = rawExpl;
      else explanationEnglish = rawExpl;
    }

    return {
      ...q,
      questionHindi,
      questionEnglish,
      options: standardOptions,
      correctAnswer: normalizedAnswer,
      explanationHindi,
      explanationEnglish,
      difficultyLevel: q.difficultyLevel || "medium",
      marks: q.marks !== undefined ? q.marks : 1.0,
      negativeMarks: q.negativeMarks !== undefined ? q.negativeMarks : 0.33
    };
  };

  const parseUploadedQuestions = (data) => {
    let list = data;
    if (!Array.isArray(data)) {
      if (data && Array.isArray(data.questions)) list = data.questions;
      else if (data && Array.isArray(data.data)) list = data.data;
      else throw new Error("JSON must contain an array of question objects (e.g. [{ question: '...', options: [...] }])");
    }
    if (list.length === 0) {
      throw new Error("The file or payload contains 0 questions.");
    }
    return list.map((item, idx) => normalizeUploadedQuestion(item, idx));
  };

  const parseCsvQuestions = (csvText) => {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
    if (lines.length < 2) {
      throw new Error("CSV must have a header row and at least one question row.");
    }

    const parseCsvLine = (line) => {
      const result = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' || char === "'") {
          if (inQuotes && line[i + 1] === char) {
            current += char;
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === "," && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
    const dataRows = lines.slice(1);
    const questions = [];

    for (const rowStr of dataRows) {
      const cols = parseCsvLine(rowStr);
      if (cols.length === 0 || cols.every(c => !c)) continue;

      const rowObj = {};
      headers.forEach((h, idx) => {
        rowObj[h] = cols[idx] || "";
      });

      const questionHindi = rowObj.questionhindi || rowObj.hindi || rowObj.question || "";
      const questionEnglish = rowObj.questionenglish || rowObj.english || rowObj.questionen || "";
      const optA = rowObj.optiona || rowObj.a || rowObj.opt1 || "";
      const optB = rowObj.optionb || rowObj.b || rowObj.opt2 || "";
      const optC = rowObj.optionc || rowObj.c || rowObj.opt3 || "";
      const optD = rowObj.optiond || rowObj.d || rowObj.opt4 || "";
      const answer = rowObj.correctanswer || rowObj.answer || rowObj.ans || rowObj.correct || "A";
      const explanation = rowObj.explanation || rowObj.solution || rowObj.explanationhindi || "";

      questions.push({
        questionHindi,
        questionEnglish,
        options: [optA, optB, optC, optD].filter(Boolean),
        answer,
        explanation
      });
    }

    if (questions.length === 0) {
      throw new Error("No valid questions found in CSV file.");
    }

    return questions.map((item, idx) => normalizeUploadedQuestion(item, idx));
  };

  const handleFileUpload = (file) => {
    if (!file) return;
    const isJson = file.name.toLowerCase().endsWith(".json") || file.type === "application/json";
    const isCsv = file.name.toLowerCase().endsWith(".csv") || file.type === "text/csv";

    if (!isJson && !isCsv) {
      setBulkParseError("Please select a valid .json or .csv file");
      return;
    }
    setSelectedFileName(file.name);
    setSelectedFileSize(`${(file.size / 1024).toFixed(1)} KB`);
    setBulkParseError(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target.result;
        let questionsList = [];
        if (isJson) {
          const parsed = JSON.parse(text);
          questionsList = parseUploadedQuestions(parsed);
        } else {
          questionsList = parseCsvQuestions(text);
        }
        setParsedBulkQuestions(questionsList);
        setBulkParseError(null);
      } catch (err) {
        setBulkParseError("Parse Error: " + err.message);
        setParsedBulkQuestions([]);
      }
    };
    reader.onerror = () => {
      setBulkParseError("Failed to read file from disk.");
      setParsedBulkQuestions([]);
    };
    reader.readAsText(file);
  };

  const handlePasteChange = (text) => {
    setUploadJsonText(text);
    if (!text.trim()) {
      setParsedBulkQuestions([]);
      setBulkParseError(null);
      return;
    }
    try {
      const trimmed = text.trim();
      let list = [];
      if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
        const parsed = JSON.parse(trimmed);
        list = parseUploadedQuestions(parsed);
      } else {
        list = parseCsvQuestions(trimmed);
      }
      setParsedBulkQuestions(list);
      setBulkParseError(null);
    } catch (err) {
      setBulkParseError("Parse Error: " + err.message);
      setParsedBulkQuestions([]);
    }
  };

  // Change correct answer for a parsed question during upload review
  const handleSelectUploadedQuestionAnswer = (qIdx, optId) => {
    setParsedBulkQuestions(prev => {
      const copy = [...prev];
      const target = { ...copy[qIdx] };
      target.correctAnswer = optId;
      target.options = (target.options || []).map(opt => ({
        ...opt,
        isCorrect: opt.id === optId
      }));
      copy[qIdx] = target;
      return copy;
    });
  };

  // Remove a question from bulk upload list
  const handleRemoveUploadedQuestion = (qIdx) => {
    setParsedBulkQuestions(prev => prev.filter((_, idx) => idx !== qIdx));
  };

  // Batch set all questions' correct answer if needed
  const handleBatchSetUploadedAnswer = (optId) => {
    setParsedBulkQuestions(prev =>
      prev.map(q => ({
        ...q,
        correctAnswer: optId,
        options: (q.options || []).map(opt => ({
          ...opt,
          isCorrect: opt.id === optId
        }))
      }))
    );
  };

  const handleLoadSampleJson = () => {
    const sample = [
      {
        questionHindi: "राजस्थान में 1857 की क्रांति का प्रारंभ सर्वप्रथम किस छावनी से हुआ था?",
        questionEnglish: "From which cantonment did the 1857 revolt first start in Rajasthan?",
        options: [
          "एरिनपुरा (Erinpura)",
          "नसीराबाद (Naseerabad)",
          "नीमच (Neemuch)",
          "ब्यावर (Beawar)"
        ],
        answer: "B",
        explanation: "राजस्थान में 1857 की क्रांति का सूत्रपात 28 मई 1857 को नसीराबाद छावनी से हुआ था।"
      },
      {
        questionHindi: "केवलादेव राष्ट्रीय उद्यान राजस्थान के किस जिले में स्थित है?",
        questionEnglish: "In which district of Rajasthan is Keoladeo National Park situated?",
        options: [
          "भरतपुर (Bharatpur)",
          "अलवर (Alwar)",
          "सवाई माधोपुर (Sawai Madhopur)",
          "कोटा (Kota)"
        ],
        answer: "A",
        explanation: "केवलादेव घना राष्ट्रीय उद्यान भरतपुर में स्थित है और यह विश्व धरोहर घोषित पक्षी अभयारण्य है।"
      }
    ];
    setUploadMode("paste");
    setUploadJsonText(JSON.stringify(sample, null, 2));
    setParsedBulkQuestions(sample.map((s, idx) => normalizeUploadedQuestion(s, idx)));
    setBulkParseError(null);
  };

  const handleDownloadTemplate = () => {
    const template = [
      {
        questionHindi: "प्रश्न यहाँ हिंदी में लिखें",
        questionEnglish: "Write question text in English here",
        options: [
          "विकल्प A (Option A)",
          "विकल्प B (Option B)",
          "विकल्प C (Option C)",
          "विकल्प D (Option D)"
        ],
        answer: "A",
        explanation: "व्याख्या अथवा उत्तर का विवरण यहाँ लिखें"
      }
    ];
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mock-test-questions-template.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadAndAddQuestions = async () => {
    if (!selectedTestForQuestions || parsedBulkQuestions.length === 0) return;
    try {
      setIsSaving(true);
      const res = await questionService.bulkImport(
        parsedBulkQuestions,
        selectedTestForQuestions.examId,
        uploadSubjectId || selectedTestForQuestions.subjectId,
        uploadTopicId || selectedTestForQuestions.topicId
      );

      const importedIds = res.data?.questionIds || res.questionIds || [];
      if (importedIds && importedIds.length > 0) {
        await mockTestService.addQuestions(selectedTestForQuestions.id, importedIds);
        await reloadTestQuestions(selectedTestForQuestions.id);
        showToast?.("success", `Successfully uploaded & mapped ${importedIds.length} questions to ${selectedTestForQuestions.title}! 🚀`);
        setQuestionManagerTab("mapped");
      } else {
        await reloadTestQuestions(selectedTestForQuestions.id);
        showToast?.("success", res.message || "Questions uploaded successfully!");
        setQuestionManagerTab("mapped");
      }
    } catch (err) {
      showToast?.("error", err.message || "Failed to upload questions");
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================================================
  // ACTION 3: BROWSE & PICK EXISTING QUESTIONS FROM REPOSITORY
  // =========================================================================
  const fetchBrowseQuestions = useCallback(async () => {
    if (!selectedTestForQuestions?.examId) return;
    try {
      setBrowseLoading(true);
      const params = {
        limit: 50,
        examId: selectedTestForQuestions.examId,
        subjectId: browseSubjectFilter !== "all" ? browseSubjectFilter : undefined,
        topicId: browseTopicFilter !== "all" ? browseTopicFilter : undefined,
        difficultyLevel: browseDifficultyFilter !== "all" ? browseDifficultyFilter : undefined,
        search: browseSearch.trim() || undefined
      };
      const res = await questionService.getQuestions(params);
      const list = res.data?.questions || res.questions || (Array.isArray(res.data) ? res.data : []);
      // Filter out questions already mapped to this test
      const alreadyMapped = new Set((selectedTestForQuestions.questions || []).map(q => q.id));
      setBrowseQuestions((list || []).filter(q => !alreadyMapped.has(q.id)));
    } catch (err) {
      console.warn("Browse questions fetch error:", err);
    } finally {
      setBrowseLoading(false);
    }
  }, [selectedTestForQuestions, browseSubjectFilter, browseTopicFilter, browseDifficultyFilter, browseSearch]);

  useEffect(() => {
    if (questionManagerTab === "browse" && isQuestionManagerOpen) {
      fetchBrowseQuestions();
    }
  }, [questionManagerTab, isQuestionManagerOpen, fetchBrowseQuestions]);

  const toggleBrowseSelect = (qId) => {
    setSelectedBrowseIds(prev =>
      prev.includes(qId) ? prev.filter(id => id !== qId) : [...prev, qId]
    );
  };

  const handleAddSelectedBrowseQuestions = async () => {
    if (!selectedTestForQuestions || selectedBrowseIds.length === 0) return;
    try {
      setIsSaving(true);
      await mockTestService.addQuestions(selectedTestForQuestions.id, selectedBrowseIds);
      await reloadTestQuestions(selectedTestForQuestions.id);
      showToast?.("success", `Added ${selectedBrowseIds.length} questions to ${selectedTestForQuestions.title}! 🎯`);
      setSelectedBrowseIds([]);
      setQuestionManagerTab("mapped");
    } catch (err) {
      showToast?.("error", err.message || "Failed to add selected questions");
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================================================
  // ACTION 4: AUTO POPULATE QUESTIONS
  // =========================================================================
  const handleAutoPopulate = async () => {
    if (!selectedTestForQuestions) return;
    try {
      setIsSaving(true);
      const res = await mockTestService.autoPopulateQuestions(selectedTestForQuestions.id, autoPopulateConfig);
      showToast?.("success", res.message || "Questions auto-populated from Question Bank!");
      await reloadTestQuestions(selectedTestForQuestions.id);
      setQuestionManagerTab("mapped");
    } catch (err) {
      showToast?.("error", err.message || "Failed to auto populate questions");
    } finally {
      setIsSaving(false);
    }
  };

  // Remove single question from test
  const handleRemoveQuestion = async (qId) => {
    if (!selectedTestForQuestions) return;
    try {
      await mockTestService.removeQuestion(selectedTestForQuestions.id, qId);
      showToast?.("success", "Question removed from test");
      await reloadTestQuestions(selectedTestForQuestions.id);
    } catch (err) {
      showToast?.("error", err.message || "Failed to remove question");
    }
  };

  // =========================================================================
  // TEST FORM HANDLERS
  // =========================================================================
  const handleOpenCreate = async () => {
    const defaultExamId = (examFilter && examFilter !== "all") ? examFilter : (exams[0]?.id || "");
    const defaultSubjectId = (subjectFilter && subjectFilter !== "all") ? subjectFilter : "";
    const defaultTopicId = (topicFilter && topicFilter !== "all") ? topicFilter : "";

    setEditingTest(null);
    setIsCustomTopicMode(false);
    setFormData({
      examId: defaultExamId,
      subjectId: defaultSubjectId,
      topicId: defaultTopicId,
      customTopicName: "",
      title: "",
      testType: defaultTopicId ? "topic_wise" : (defaultSubjectId ? "sectional" : "full_length"),
      durationMinutes: defaultTopicId ? 30 : 180,
      totalMarks: defaultTopicId ? 50 : 200,
      totalQuestions: defaultTopicId ? 25 : 150,
      negativeMarking: 0.33,
      passingMarks: defaultTopicId ? 20 : 70,
      instructions: "1. All questions carry equal marks.\n2. Negative marking applies for every incorrect answer.\n3. Do not refresh or close the browser tab during the test.",
      isFree: true,
      price: 0,
      status: "published",
      autoGenerate: false,
      autoPopulateCount: 20,
      difficultyLevel: "all"
    });

    if (defaultExamId) {
      try {
        const subs = await examService.getExamSubjects(defaultExamId);
        setFormSubjects(subs || []);
        if (defaultSubjectId) {
          const tRes = await syllabusService.getTopics(defaultSubjectId);
          setFormTopics(tRes.data?.topics || tRes.data || tRes.topics || []);
        } else {
          setFormTopics([]);
        }
      } catch (err) {
        console.warn("Failed to load initial subjects:", err);
        setFormSubjects([]);
        setFormTopics([]);
      }
    } else {
      setFormSubjects([]);
      setFormTopics([]);
    }

    setIsModalOpen(true);
  };

  const handleOpenEdit = async (test) => {
    setEditingTest(test);
    setFormData({
      examId: test.examId || "",
      subjectId: test.subjectId || "",
      topicId: test.topicId || "",
      title: test.title || "",
      testType: test.testType || "full_length",
      durationMinutes: test.durationMinutes || 180,
      totalMarks: test.totalMarks || 200,
      totalQuestions: test.totalQuestions || 150,
      negativeMarking: test.negativeMarking !== undefined ? test.negativeMarking : 0.33,
      passingMarks: test.passingMarks !== undefined ? test.passingMarks : 70,
      instructions: test.instructions || "",
      isFree: test.isFree !== false,
      price: test.price || 0,
      status: test.status || "published",
      autoGenerate: false,
      autoPopulateCount: 20,
      difficultyLevel: "all"
    });

    if (test.examId) {
      try {
        const subs = await examService.getExamSubjects(test.examId);
        setFormSubjects(subs || []);
      } catch {
        setFormSubjects([]);
      }
    }
    if (test.subjectId) {
      try {
        const tRes = await syllabusService.getTopics(test.subjectId);
        setFormTopics(tRes.data?.topics || tRes.data || tRes.topics || []);
      } catch {
        setFormTopics([]);
      }
    }
    setIsModalOpen(true);
  };

  const handleSaveTest = async (e) => {
    e.preventDefault();
    if (!formData.examId || !formData.title.trim()) {
      showToast?.("error", "Target exam and test title are required");
      return;
    }

    try {
      setIsSaving(true);
      if (editingTest) {
        await mockTestService.updateTest(editingTest.id, formData);
        showToast?.("success", "Mock Test updated successfully ✏️");
      } else {
        await mockTestService.createTest(formData);
        showToast?.("success", "Mock Test created successfully 🎯");
      }
      setIsModalOpen(false);
      fetchMockTests();
    } catch (err) {
      showToast?.("error", err.message || "Failed to save mock test");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTest = async (id) => {
    try {
      await mockTestService.deleteTest(id);
      showToast?.("success", "Mock test removed from series 🗑️");
      setDeleteConfirmId(null);
      fetchMockTests();
    } catch (err) {
      showToast?.("error", err.message || "Failed to delete test");
    }
  };

  const mappedQuestions = (selectedTestForQuestions?.questions || []).filter(q => {
    if (!mappedSearch.trim()) return true;
    const term = mappedSearch.toLowerCase();
    return (
      (q.questionHindi && q.questionHindi.toLowerCase().includes(term)) ||
      (q.questionEnglish && q.questionEnglish.toLowerCase().includes(term))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header & Actions Banner */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 shadow-xl backdrop-blur-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <span>🏆</span>
              <span>Mock Test Series & Question Engine</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Manage test series, create bilingual MCQs directly, and upload bulk questions in one unified workspace.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-4 py-2.5 rounded-xl bg-linear-to-r from-purple-600 to-indigo-700 hover:from-purple-500 hover:to-indigo-600 text-white font-bold text-xs shadow-md shadow-purple-900/30 transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <span>+ Create Mock Test</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <input
              type="text"
              placeholder="Search test title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
            <span className="absolute left-3 top-2.5 text-slate-500 text-xs">🔍</span>
          </div>

          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-purple-500 cursor-pointer"
          >
            <option value="all">🏛️ All Rajasthan Exams</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.shortName || ex.title}</option>
            ))}
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-purple-500 cursor-pointer"
          >
            <option value="all">📚 All Subjects</option>
            {filterSubjects.map((sub) => (
              <option key={sub.id} value={sub.id}>{sub.name}</option>
            ))}
          </select>

          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            disabled={subjectFilter === "all" || filterTopics.length === 0}
            className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-purple-500 cursor-pointer disabled:opacity-40"
          >
            <option value="all">
              {subjectFilter === "all" ? "🏷️ Select Subject First" : (filterTopics.length === 0 ? "🏷️ No Topics" : "🏷️ All Topics")}
            </option>
            {filterTopics.map((top) => (
              <option key={top.id} value={top.id}>{top.name}</option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-purple-500 cursor-pointer"
          >
            <option value="all">🏆 All Test Types</option>
            {TEST_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tests Grid */}
      {loading ? (
        <div className="p-16 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-3 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs text-slate-400">Loading mock test series...</span>
        </div>
      ) : mockTests.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800">
          <span className="text-4xl">🏆</span>
          <h3 className="text-sm font-bold text-white mt-3">No Mock Tests Found</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Create full-length, sectional, or topic-wise mock tests and manage questions directly.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-4 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md transition cursor-pointer"
          >
            + Create First Mock Test
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {mockTests.map((test) => {
            const testTypeObj = TEST_TYPES.find(t => t.value === test.testType) || TEST_TYPES[0];

            return (
              <div
                key={test.id}
                className="bg-slate-900/70 border border-slate-800/80 hover:border-purple-500/50 rounded-2xl p-5 flex flex-col justify-between transition-all group shadow-md"
              >
                <div>
                  {/* Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5 mb-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${testTypeObj.badgeColor}`}>
                      {testTypeObj.label}
                    </span>

                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                      test.isFree ? "bg-emerald-950 text-emerald-300 border border-emerald-800/40" : "bg-amber-950 text-amber-300 border border-amber-800/40"
                    }`}>
                      {test.isFree ? "Free Test" : `₹${test.price}`}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-white group-hover:text-purple-300 transition-colors line-clamp-2">
                    {test.title}
                  </h3>

                  {/* Hierarchy Badges */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[10px] font-bold">
                      🏛️ {test.exam?.shortName || test.exam?.title || "Exam"}
                    </span>
                    {test.subjectRef?.name && (
                      <span className="px-2 py-0.5 rounded-md bg-blue-950/70 text-blue-300 border border-blue-800/40 text-[10px] font-bold">
                        📚 {test.subjectRef.name}
                      </span>
                    )}
                    {test.topic?.name && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-950/70 text-emerald-300 border border-emerald-800/40 text-[10px] font-bold">
                        🏷️ {test.topic.name}
                      </span>
                    )}
                  </div>

                  {/* Metrics */}
                  <div className="grid grid-cols-3 gap-2 py-3 px-3.5 bg-slate-950 rounded-xl border border-slate-800/80 text-center mt-3.5 text-xs">
                    <div>
                      <div className="font-black text-purple-400">{test.durationMinutes}m</div>
                      <div className="text-[10px] text-slate-500">Duration</div>
                    </div>
                    <div className="border-x border-slate-800">
                      <div className="font-black text-emerald-400">{test.totalMarks}</div>
                      <div className="text-[10px] text-slate-500">Marks</div>
                    </div>
                    <div>
                      <div className="font-black text-blue-400">{test.totalQuestions || 0}</div>
                      <div className="text-[10px] text-slate-500">Questions</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-3">
                    <span>⚠️ Neg: -{test.negativeMarking || 0.33}</span>
                    <span>👥 {test.totalAttempts || 0} Attempts</span>
                  </div>
                </div>

                {/* Question Actions Strip */}
                <div className="pt-4 mt-4 border-t border-slate-800/80 space-y-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenQuestionManager(test, "mapped")}
                      className="px-2 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                      title="View & manage mapped questions"
                    >
                      <span>📑 Questions</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenQuestionManager(test, "create")}
                      className="px-2 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                      title="Create & add new question directly to this test"
                    >
                      <span>➕ Create Q</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenQuestionManager(test, "upload")}
                      className="px-2 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                      title="Upload questions in bulk from file or paste"
                    >
                      <span>📤 Upload Q</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-slate-500">
                      ID: #{test.id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(test)}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition cursor-pointer"
                        title="Edit Test Settings"
                      >
                        ✏️ Settings
                      </button>
                      {deleteConfirmId === test.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteTest(test.id)}
                            className="px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-2 py-1 rounded bg-slate-800 text-slate-400 text-[10px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(test.id)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-400 text-xs transition cursor-pointer"
                          title="Delete Mock Test"
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* COMPREHENSIVE QUESTION MANAGER MODAL (Direct Create, Upload & Map)       */}
      {/* ========================================================================= */}
      {isQuestionManagerOpen && selectedTestForQuestions && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-5xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-8 max-h-[92vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase bg-purple-950 text-purple-300 border border-purple-800/40">
                    MOCK TEST QUESTION ENGINE
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">
                    {selectedTestForQuestions.exam?.title || "Rajasthan Exam"}
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-white mt-1">
                  {selectedTestForQuestions.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsQuestionManagerOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Sub-Navigation Tabs */}
            <div className="flex items-center gap-2 p-1.5 bg-slate-950 rounded-2xl border border-slate-800 shrink-0 overflow-x-auto">
              <button
                type="button"
                onClick={() => setQuestionManagerTab("mapped")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  questionManagerTab === "mapped"
                    ? "bg-purple-600 text-white shadow-md shadow-purple-900/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <span>📑 Questions in Test</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-900/80 text-purple-200">
                  {selectedTestForQuestions.questions?.length || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setQuestionManagerTab("create")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  questionManagerTab === "create"
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-900/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <span>➕ Create Question</span>
              </button>

              <button
                type="button"
                onClick={() => setQuestionManagerTab("upload")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  questionManagerTab === "upload"
                    ? "bg-cyan-600 text-white shadow-md shadow-cyan-900/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <span>📤 Upload Questions</span>
              </button>

              <button
                type="button"
                onClick={() => setQuestionManagerTab("browse")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  questionManagerTab === "browse"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-900/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <span>🔍 Pick from Vault</span>
              </button>

              <button
                type="button"
                onClick={() => setQuestionManagerTab("autopopulate")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  questionManagerTab === "autopopulate"
                    ? "bg-amber-600 text-white shadow-md shadow-amber-900/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <span>⚡ Auto-Populate</span>
              </button>
            </div>

            {/* TAB CONTENT 1: MAPPED QUESTIONS LIST */}
            {questionManagerTab === "mapped" && (
              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="relative flex-1 max-w-xs">
                    <input
                      type="text"
                      placeholder="Filter questions in this test..."
                      value={mappedSearch}
                      onChange={(e) => setMappedSearch(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500"
                    />
                    <span className="absolute left-2.5 top-2 text-slate-500 text-xs">🔍</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuestionManagerTab("create")}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer"
                    >
                      + Create Question
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuestionManagerTab("upload")}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition cursor-pointer"
                    >
                      📤 Upload Questions
                    </button>
                  </div>
                </div>

                {mappedQuestions.length === 0 ? (
                  <div className="p-12 text-center bg-slate-950/60 rounded-2xl border border-slate-800 space-y-3">
                    <span className="text-4xl block">📝</span>
                    <h4 className="text-sm font-bold text-white">No questions mapped yet</h4>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      Add questions directly to this mock test by creating new bilingual MCQs, uploading a JSON question batch, or auto-populating from the bank.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setQuestionManagerTab("create")}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                      >
                        + Create First Question
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuestionManagerTab("upload")}
                        className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white text-xs font-bold cursor-pointer"
                      >
                        📤 Upload Questions
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {mappedQuestions.map((q, qIdx) => (
                      <div key={q.id} className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex items-start justify-between gap-4 text-xs hover:border-slate-700 transition-colors">
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-purple-950 text-purple-300 font-mono font-bold text-[10px] border border-purple-800/40">
                              Q{qIdx + 1}
                            </span>
                            {q.subjectRef?.name && (
                              <span className="px-2 py-0.5 rounded-md bg-blue-950 text-blue-300 text-[10px] font-bold border border-blue-800/40">
                                📚 {q.subjectRef.name}
                              </span>
                            )}
                            {q.topic?.name && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-950 text-emerald-300 text-[10px] font-bold border border-emerald-800/40">
                                🏷️ {q.topic.name}
                              </span>
                            )}
                            <span className="text-slate-500 text-[10px]">
                              Marks: {q.marks || 1.0} | Neg: -{q.negativeMarks || 0.33}
                            </span>
                          </div>

                          <div className="space-y-1">
                            {q.questionHindi && (
                              <p className="font-semibold text-slate-100 text-sm leading-snug">
                                {q.questionHindi}
                              </p>
                            )}
                            {q.questionEnglish && (
                              <p className="text-slate-300 text-xs">
                                {q.questionEnglish}
                              </p>
                            )}
                          </div>

                          {/* Options Preview */}
                          {Array.isArray(q.options) && q.options.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                              {q.options.map((opt, oIdx) => {
                                const isCorrect = opt.id === q.correctAnswer || opt.isCorrect;
                                return (
                                  <div
                                    key={oIdx}
                                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center gap-2 ${
                                      isCorrect
                                        ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300 font-bold"
                                        : "bg-slate-900 border-slate-800 text-slate-400"
                                    }`}
                                  >
                                    <span className="w-4 h-4 rounded-md bg-slate-800 flex items-center justify-center font-bold text-[10px]">
                                      {opt.id || String.fromCharCode(65 + oIdx)}
                                    </span>
                                    <span className="truncate">{opt.textHindi || opt.textEnglish || opt}</span>
                                    {isCorrect && <span className="ml-auto text-emerald-400 font-bold">✓</span>}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveQuestion(q.id)}
                          className="p-2 rounded-xl bg-slate-900 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 text-xs transition cursor-pointer shrink-0 border border-slate-800"
                          title="Remove from this test"
                        >
                          ✕ Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT 2: CREATE QUESTION DIRECTLY IN MOCK TEST */}
            {questionManagerTab === "create" && (
              <form onSubmit={handleCreateAndAddQuestion} className="flex-1 overflow-y-auto space-y-4 pr-1">
                <div className="p-4 bg-emerald-950/20 border border-emerald-500/30 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">✍️</span>
                    <div>
                      <h4 className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                        Create Question for {selectedTestForQuestions.title}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        This question will be saved into the exam repository and automatically added to this mock test.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Subject & Topic Cascade */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Subject <span className="text-rose-400">*</span>
                    </label>
                    <select
                      value={createQuestionData.subjectId}
                      onChange={(e) => handleCreateSubjectChange(e.target.value)}
                      required
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="">Select Subject</option>
                      {createSubjects.map((sub) => (
                        <option key={sub.id} value={sub.id}>{sub.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Topic (Optional)
                    </label>
                    <select
                      value={createQuestionData.topicId}
                      onChange={(e) => setCreateQuestionData(prev => ({ ...prev, topicId: e.target.value }))}
                      disabled={!createQuestionData.subjectId}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer disabled:opacity-40"
                    >
                      <option value="">All Topics / General</option>
                      {createTopics.map((top) => (
                        <option key={top.id} value={top.id}>{top.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Bilingual Question Text Areas */}
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Question in Hindi (प्रश्न हिंदी में) <span className="text-rose-400">*</span>
                    </label>
                    <textarea
                      rows={2}
                      value={createQuestionData.questionHindi}
                      onChange={(e) => setCreateQuestionData(prev => ({ ...prev, questionHindi: e.target.value }))}
                      placeholder="यहाँ प्रश्न हिंदी में दर्ज करें..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500 font-hindi"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Question in English (Optional / Bilingual)
                    </label>
                    <textarea
                      rows={2}
                      value={createQuestionData.questionEnglish}
                      onChange={(e) => setCreateQuestionData(prev => ({ ...prev, questionEnglish: e.target.value }))}
                      placeholder="Enter question in English..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* 4 Options with Radio Button for Correct Answer */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-300">
                    Options & Correct Answer (विकल्प एवं सही उत्तर) <span className="text-rose-400">*</span>
                  </label>
                  <div className="space-y-2">
                    {createQuestionData.options.map((opt, oIdx) => {
                      const isCorrect = createQuestionData.correctAnswer === opt.id;
                      return (
                        <div
                          key={opt.id}
                          className={`p-3 rounded-xl border flex items-center gap-3 transition-colors ${
                            isCorrect ? "bg-emerald-950/30 border-emerald-500/50" : "bg-slate-950 border-slate-800"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectCorrectOption(opt.id)}
                            className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center transition-all cursor-pointer ${
                              isCorrect
                                ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30"
                                : "bg-slate-800 text-slate-400 hover:text-white"
                            }`}
                            title={`Click to mark Option ${opt.id} as correct`}
                          >
                            {opt.id}
                          </button>

                          <input
                            type="text"
                            placeholder={`Option ${opt.id} in Hindi`}
                            value={opt.textHindi}
                            onChange={(e) => handleCreateOptionChange(oIdx, "textHindi", e.target.value)}
                            className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-hindi"
                          />

                          <input
                            type="text"
                            placeholder={`Option ${opt.id} in English`}
                            value={opt.textEnglish}
                            onChange={(e) => handleCreateOptionChange(oIdx, "textEnglish", e.target.value)}
                            className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                          />

                          <button
                            type="button"
                            onClick={() => handleSelectCorrectOption(opt.id)}
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-full cursor-pointer transition-all ${
                              isCorrect
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm"
                                : "bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-transparent"
                            }`}
                            title={`Click to mark Option ${opt.id} as correct`}
                          >
                            {isCorrect ? "Correct ✓" : "Set Correct"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Explanations */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Explanation in Hindi (व्याख्या)
                    </label>
                    <textarea
                      rows={2}
                      value={createQuestionData.explanationHindi}
                      onChange={(e) => setCreateQuestionData(prev => ({ ...prev, explanationHindi: e.target.value }))}
                      placeholder="उत्तर का कारण अथवा विवरण..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-hindi"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Explanation in English
                    </label>
                    <textarea
                      rows={2}
                      value={createQuestionData.explanationEnglish}
                      onChange={(e) => setCreateQuestionData(prev => ({ ...prev, explanationEnglish: e.target.value }))}
                      placeholder="Detailed explanation..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Difficulty & Marks */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Difficulty Level</label>
                    <select
                      value={createQuestionData.difficultyLevel}
                      onChange={(e) => setCreateQuestionData(prev => ({ ...prev, difficultyLevel: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="easy">Easy (सरल)</option>
                      <option value="medium">Medium (मध्यम)</option>
                      <option value="hard">Hard (कठिन)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Marks</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={createQuestionData.marks}
                      onChange={(e) => setCreateQuestionData(prev => ({ ...prev, marks: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Negative Penalty</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={createQuestionData.negativeMarks}
                      onChange={(e) => setCreateQuestionData(prev => ({ ...prev, negativeMarks: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-bold"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setQuestionManagerTab("mapped")}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-900/30 cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? "Saving..." : "➕ Save & Add to Mock Test"}
                  </button>
                </div>
              </form>
            )}

            {/* TAB CONTENT 3: UPLOAD QUESTIONS (BULK JSON / CSV) */}
            {questionManagerTab === "upload" && (
              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                <div className="p-4 bg-cyan-950/20 border border-cyan-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">📤</span>
                    <div>
                      <h4 className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                        Bulk Upload Questions to {selectedTestForQuestions.title}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Upload questions via JSON file or paste data. All questions will be mapped into this test immediately.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadSampleJson}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
                    >
                      Load Sample JSON
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadTemplate}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/40 text-cyan-300 border border-cyan-500/30 text-xs font-bold transition cursor-pointer"
                    >
                      📥 Download Template
                    </button>
                  </div>
                </div>

                {/* Subject & Topic Tagging for Bulk Upload */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Assign Subject (All Uploaded Questions) <span className="text-rose-400">*</span>
                    </label>
                    <select
                      value={uploadSubjectId}
                      onChange={async (e) => {
                        const sid = e.target.value;
                        setUploadSubjectId(sid);
                        setUploadTopicId("");
                        if (sid) {
                          const res = await syllabusService.getTopics(sid).catch(() => ({ data: [] }));
                          setUploadTopics(res.data?.topics || res.data || []);
                        } else {
                          setUploadTopics([]);
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                    >
                      <option value="">Select Subject</option>
                      {uploadSubjects.map(sub => (
                        <option key={sub.id} value={sub.id}>{sub.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Assign Topic (Optional)
                    </label>
                    <select
                      value={uploadTopicId}
                      onChange={(e) => setUploadTopicId(e.target.value)}
                      disabled={!uploadSubjectId}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 cursor-pointer disabled:opacity-40"
                    >
                      <option value="">All Topics / General</option>
                      {uploadTopics.map(top => (
                        <option key={top.id} value={top.id}>{top.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Upload Mode Selector */}
                <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                  <button
                    type="button"
                    onClick={() => setUploadMode("file")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                      uploadMode === "file" ? "bg-cyan-600 text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    📁 Upload .JSON / .CSV File
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode("paste")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                      uploadMode === "paste" ? "bg-cyan-600 text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    📋 Paste JSON / CSV Code
                  </button>
                </div>

                {uploadMode === "file" ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="p-8 border-2 border-dashed border-slate-800 hover:border-cyan-500/60 rounded-2xl bg-slate-950/60 text-center cursor-pointer transition-colors space-y-2"
                  >
                    <span className="text-3xl block">📥</span>
                    <p className="text-xs font-bold text-white">
                      Click to choose or drag & drop a .JSON or .CSV file here
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Supports standard question formats with options and answers. Correct answers can be selected before saving.
                    </p>
                    {selectedFileName && (
                      <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 text-xs font-bold">
                        <span>📄 {selectedFileName}</span>
                        <span>({selectedFileSize})</span>
                      </div>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,.csv,application/json,text/csv"
                      onChange={(e) => handleFileUpload(e.target.files[0])}
                      className="hidden"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Paste JSON Array or CSV Questions:
                    </label>
                    <textarea
                      rows={6}
                      value={uploadJsonText}
                      onChange={(e) => handlePasteChange(e.target.value)}
                      placeholder='[ { "questionHindi": "...", "options": ["A", "B", "C", "D"], "answer": "B" } ]'
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                )}

                {/* Validation Feedback */}
                {bulkParseError && (
                  <div className="p-3 bg-rose-950/30 border border-rose-500/40 rounded-xl text-rose-300 text-xs">
                    ⚠️ {bulkParseError}
                  </div>
                )}

                {/* INTERACTIVE QUESTION REVIEW LIST WITH SELECTABLE CORRECT ANSWER */}
                {parsedBulkQuestions.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="p-3 bg-emerald-950/40 border border-emerald-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400 font-bold text-xs">✓ Validated:</span>
                        <span className="text-xs text-emerald-200">
                          <strong>{parsedBulkQuestions.length}</strong> questions detected. You can review and select/change the correct answer for each question below:
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setParsedBulkQuestions([])}
                          className="px-2.5 py-1 text-[11px] text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-lg transition font-bold cursor-pointer"
                        >
                          Clear All
                        </button>
                      </div>
                    </div>

                    {/* Quick Answer Selector Bar */}
                    <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-300">
                      <span className="font-semibold text-slate-400 text-[11px]">
                        Quick Set All Answers to:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {["A", "B", "C", "D"].map((letter) => (
                          <button
                            key={letter}
                            type="button"
                            onClick={() => handleBatchSetUploadedAnswer(letter)}
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-cyan-600 hover:text-white text-slate-300 font-bold text-xs transition cursor-pointer"
                            title={`Set all ${parsedBulkQuestions.length} questions' answer to Option ${letter}`}
                          >
                            Set All {letter}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Scrollable Questions Cards */}
                    <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                      {parsedBulkQuestions.map((q, qIdx) => {
                        const qHindi = q.questionHindi || (q.question && /[\u0900-\u097F]/.test(q.question) ? q.question : "");
                        const qEnglish = q.questionEnglish || (q.question && !/[\u0900-\u097F]/.test(q.question) ? q.question : "");
                        const currentAns = q.correctAnswer || "A";

                        return (
                          <div
                            key={qIdx}
                            className="p-3.5 bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-xl space-y-2.5 transition-all shadow-sm"
                          >
                            {/* Header: Question Number & Selected Answer Badge */}
                            <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                              <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-md bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-xs font-bold flex items-center justify-center">
                                  #{qIdx + 1}
                                </span>
                                <span className="text-[11px] font-bold text-slate-400">
                                  Correct Answer:
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold font-mono">
                                  Option {currentAns}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemoveUploadedQuestion(qIdx)}
                                className="text-[11px] text-slate-500 hover:text-rose-400 transition cursor-pointer"
                                title="Remove this question"
                              >
                                ✕ Remove
                              </button>
                            </div>

                            {/* Question Content */}
                            <div className="text-xs space-y-1">
                              {qHindi && (
                                <div className="text-slate-200 font-hindi">
                                  <span className="text-[10px] text-cyan-400 font-mono font-bold mr-1.5">[HI]</span>
                                  {qHindi}
                                </div>
                              )}
                              {qEnglish && (
                                <div className="text-slate-300">
                                  <span className="text-[10px] text-indigo-400 font-mono font-bold mr-1.5">[EN]</span>
                                  {qEnglish}
                                </div>
                              )}
                              {!qHindi && !qEnglish && (
                                <div className="text-rose-400 italic text-[11px]">⚠️ Question text missing</div>
                              )}
                            </div>

                            {/* Options with Clickable Correct Answer Selector */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                              {(q.options || []).map((opt) => {
                                const isCorrect = String(opt.id).toUpperCase() === String(currentAns).toUpperCase();
                                const optText = opt.textHindi && opt.textEnglish
                                  ? `${opt.textHindi} (${opt.textEnglish})`
                                  : (opt.textHindi || opt.textEnglish || opt.text || "(empty)");

                                return (
                                  <div
                                    key={opt.id}
                                    onClick={() => handleSelectUploadedQuestionAnswer(qIdx, opt.id)}
                                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 transition-all cursor-pointer select-none ${
                                      isCorrect
                                        ? "bg-emerald-950/40 border-emerald-500/60 ring-1 ring-emerald-500/30 text-emerald-200"
                                        : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                                    }`}
                                    title={`Click to mark Option ${opt.id} as the correct answer`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className={`w-6 h-6 rounded-md font-bold text-xs flex items-center justify-center shrink-0 ${
                                          isCorrect
                                            ? "bg-emerald-500 text-slate-950 font-black shadow-sm"
                                            : "bg-slate-800 text-slate-400"
                                        }`}
                                      >
                                        {opt.id}
                                      </span>
                                      <span className="text-xs truncate font-hindi">{optText}</span>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleSelectUploadedQuestionAnswer(qIdx, opt.id);
                                      }}
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 transition-all cursor-pointer ${
                                        isCorrect
                                          ? "bg-emerald-500/30 text-emerald-300 border border-emerald-500/50"
                                          : "bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-slate-200"
                                      }`}
                                    >
                                      {isCorrect ? "Correct ✓" : "Set Correct"}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Explanation Preview if present */}
                            {(q.explanationHindi || q.explanationEnglish || q.explanation) && (
                              <div className="text-[11px] text-slate-400 pt-1.5 border-t border-slate-800/60 font-hindi italic">
                                <span className="font-bold text-slate-500 not-italic mr-1">Explanation:</span>
                                {q.explanationHindi || q.explanationEnglish || q.explanation}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setQuestionManagerTab("mapped")}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleUploadAndAddQuestions}
                    disabled={isSaving || parsedBulkQuestions.length === 0}
                    className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-cyan-900/30 cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? "Uploading..." : `📤 Upload & Map to Test (${parsedBulkQuestions.length})`}
                  </button>
                </div>
              </div>
            )}

            {/* TAB CONTENT 4: PICK FROM REPOSITORY */}
            {questionManagerTab === "browse" && (
              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      placeholder="Search question bank..."
                      value={browseSearch}
                      onChange={(e) => setBrowseSearch(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <select
                    value={browseSubjectFilter}
                    onChange={(e) => setBrowseSubjectFilter(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white cursor-pointer"
                  >
                    <option value="all">All Subjects</option>
                    {browseSubjects.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>

                  <select
                    value={browseDifficultyFilter}
                    onChange={(e) => setBrowseDifficultyFilter(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white cursor-pointer"
                  >
                    <option value="all">All Difficulties</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2">
                  <span>Found {browseQuestions.length} questions in repository</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedBrowseIds(browseQuestions.map(q => q.id))}
                      className="text-indigo-400 hover:underline font-bold"
                    >
                      Select All
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={() => setSelectedBrowseIds([])}
                      className="text-slate-500 hover:underline"
                    >
                      Deselect
                    </button>
                  </div>
                </div>

                {browseLoading ? (
                  <div className="p-8 text-center text-xs text-slate-400">Loading questions from vault...</div>
                ) : browseQuestions.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 bg-slate-950 rounded-xl border border-slate-800">
                    No matching questions found in vault. Try creating or uploading questions.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {browseQuestions.map(q => {
                      const isSelected = selectedBrowseIds.includes(q.id);
                      return (
                        <div
                          key={q.id}
                          onClick={() => toggleBrowseSelect(q.id)}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs cursor-pointer transition ${
                            isSelected ? "bg-indigo-950/40 border-indigo-500/60" : "bg-slate-950 border-slate-800 hover:border-slate-700"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}}
                              className="accent-indigo-500 rounded"
                            />
                            <div>
                              <p className="font-semibold text-slate-200 line-clamp-1">
                                {q.questionHindi || q.questionEnglish}
                              </p>
                              <span className="text-[10px] text-slate-500">
                                {q.subjectRef?.name || "Subject"} • Level: {q.difficultyLevel || "Medium"}
                              </span>
                            </div>
                          </div>

                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isSelected ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-400"
                          }`}>
                            {isSelected ? "Selected ✓" : "+ Pick"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setQuestionManagerTab("mapped")}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddSelectedBrowseQuestions}
                    disabled={isSaving || selectedBrowseIds.length === 0}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-900/30 cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? "Adding..." : `+ Add Selected (${selectedBrowseIds.length}) to Test`}
                  </button>
                </div>
              </div>
            )}

            {/* TAB CONTENT 5: AUTO POPULATE */}
            {questionManagerTab === "autopopulate" && (
              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                <div className="p-4 bg-amber-950/20 border border-amber-500/30 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">⚡</span>
                    <div>
                      <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                        Auto-Populate Random Questions
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Automatically pulls randomized questions matching your chosen criteria.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Target Subject</label>
                    <select
                      value={autoPopulateConfig.subjectId || ""}
                      onChange={async (e) => {
                        const sid = e.target.value;
                        setAutoPopulateConfig(prev => ({ ...prev, subjectId: sid, topicId: "" }));
                        if (sid) {
                          const res = await syllabusService.getTopics(sid).catch(() => ({ data: [] }));
                          setAutoPopulateTopics(res.data?.topics || res.data || []);
                        } else {
                          setAutoPopulateTopics([]);
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs px-3 py-2 rounded-xl outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="">All Subjects</option>
                      {autoPopulateSubjects.map(sub => (
                        <option key={sub.id} value={sub.id}>{sub.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Target Topic</label>
                    <select
                      value={autoPopulateConfig.topicId || ""}
                      onChange={(e) => setAutoPopulateConfig(prev => ({ ...prev, topicId: e.target.value }))}
                      disabled={!autoPopulateConfig.subjectId}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs px-3 py-2 rounded-xl outline-none focus:border-amber-500 cursor-pointer disabled:opacity-40"
                    >
                      <option value="">All Topics</option>
                      {autoPopulateTopics.map(top => (
                        <option key={top.id} value={top.id}>{top.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Difficulty Filter</label>
                    <select
                      value={autoPopulateConfig.difficultyLevel}
                      onChange={(e) => setAutoPopulateConfig(prev => ({ ...prev, difficultyLevel: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs px-3 py-2 rounded-xl outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="all">Any Difficulty</option>
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Question Count</label>
                    <input
                      type="number"
                      min="1"
                      max="150"
                      value={autoPopulateConfig.count}
                      onChange={(e) => setAutoPopulateConfig(prev => ({ ...prev, count: parseInt(e.target.value, 10) || 10 }))}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs px-3 py-2 rounded-xl font-bold"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setQuestionManagerTab("mapped")}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoPopulate}
                    disabled={isSaving}
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-amber-900/30 cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? "Populating..." : `⚡ Auto-Populate ${autoPopulateConfig.count} Questions`}
                  </button>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between shrink-0 text-xs text-slate-500">
              <span>Test ID: #{selectedTestForQuestions.id}</span>
              <button
                type="button"
                onClick={() => setIsQuestionManagerOpen(false)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close Engine
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CREATE / EDIT MOCK TEST MODAL                                            */}
      {/* ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <span>{editingTest ? "✏️" : "🏆"}</span>
                <span>{editingTest ? "Edit Mock Test Settings" : "Create New Mock Test Series"}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white text-lg p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTest} className="space-y-4">
              {/* Hierarchy Cascade */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Target Exam <span className="text-purple-400">*</span>
                  </label>
                  <select
                    value={formData.examId}
                    onChange={async (e) => {
                      const exId = e.target.value;
                      setFormData(prev => ({ ...prev, examId: exId, subjectId: "", topicId: "" }));
                      if (exId) {
                        const subs = await examService.getExamSubjects(exId).catch(() => []);
                        setFormSubjects(subs || []);
                      } else {
                        setFormSubjects([]);
                      }
                    }}
                    required
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500 cursor-pointer"
                  >
                    <option value="">Select Exam</option>
                    {exams.map(ex => (
                      <option key={ex.id} value={ex.id}>{ex.shortName || ex.title}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Subject</label>
                  <select
                    value={formData.subjectId}
                    onChange={async (e) => {
                      const sid = e.target.value;
                      setFormData(prev => ({ ...prev, subjectId: sid, topicId: "" }));
                      if (sid) {
                        const tRes = await syllabusService.getTopics(sid).catch(() => ({ data: [] }));
                        setFormTopics(tRes.data?.topics || tRes.data || []);
                      } else {
                        setFormTopics([]);
                      }
                    }}
                    disabled={!formData.examId}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500 cursor-pointer disabled:opacity-40"
                  >
                    <option value="">All Subjects (Full Length)</option>
                    {formSubjects.map(sub => (
                      <option key={sub.id} value={sub.id}>{sub.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Topic</label>
                  <select
                    value={formData.topicId}
                    onChange={(e) => setFormData(prev => ({ ...prev, topicId: e.target.value }))}
                    disabled={!formData.subjectId}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500 cursor-pointer disabled:opacity-40"
                  >
                    <option value="">All Topics</option>
                    {formTopics.map(top => (
                      <option key={top.id} value={top.id}>{top.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Test Title <span className="text-purple-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. RAS Pre 2026 Full Length Mock Test 01"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Duration (Min)</label>
                  <input
                    type="number"
                    value={formData.durationMinutes}
                    onChange={(e) => setFormData(prev => ({ ...prev, durationMinutes: parseInt(e.target.value, 10) || 180 }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Total Marks</label>
                  <input
                    type="number"
                    value={formData.totalMarks}
                    onChange={(e) => setFormData(prev => ({ ...prev, totalMarks: parseFloat(e.target.value) || 200 }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Questions</label>
                  <input
                    type="number"
                    value={formData.totalQuestions}
                    onChange={(e) => setFormData(prev => ({ ...prev, totalQuestions: parseInt(e.target.value, 10) || 150 }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Neg. Marking</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.negativeMarking}
                    onChange={(e) => setFormData(prev => ({ ...prev, negativeMarking: parseFloat(e.target.value) || 0.33 }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Test Type</label>
                <select
                  value={formData.testType}
                  onChange={(e) => setFormData(prev => ({ ...prev, testType: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white cursor-pointer"
                >
                  {TEST_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>

              <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-purple-900/30 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? "Saving..." : (editingTest ? "Update Mock Test" : "Create Mock Test")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
