const STORAGE_KEY = "uniplan-2.0-data";
const AUTH_KEY = "pulse-planner-auth-v1";
const SESSION_KEY = "pulse-planner-session-v1";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const COLOR_MATCH_PREFIXES = ["class", "event", "homework", "exam", "reminder"];
const DONE_DISAPPEAR_DELAY_MS = 30000;
const NOTIFICATION_CHECK_INTERVAL_MS = 60000;
const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000;
const AUTO_SAVE_DELAY_MS = 1000;
const FOREVER_REPEAT_YEARS = 5;
const SUPABASE_TABLE = "planner_profiles";
const WHATS_NEW_VERSION = "4.5";
const WHATS_NEW_STORAGE_PREFIX = "uniplan-whats-new-4.5";
const PLANNER_TABS = ["photo", "study", "today", "more", "calendar", "todo", "classes", "events", "homework", "exams", "reminders", "settings"];

if (new URLSearchParams(window.location.search).get("scriptable") === "1") {
  document.documentElement.classList.add("scriptable-webview");
}

let completionSweepTimer = null;
let notificationTimer = null;
let autoSyncTimer = null;
let cloudSaveTimer = null;
let realtimeChannel = null;
let lastLocalSaveAt = 0;
let v2CloudBaseline = null;
let v2SavePromise = null;
let syncInProgress = false;
let schoolImportItems = [];
let detectedScheduleClasses = [];
let detectedHomeworkItems = [];
let detectedExamItems = [];
let pendingFirstLogin = null;
let lastCloudSyncMessage = "";
let supabaseSetupMessage = "";
let todoTypeFilter = "all";
let todoStatusFilter = "all";
let todoSort = "date";
let todoClassFilter = "all";
let homeworkClassFilter = "all";
let examClassFilter = "all";
const supabaseClient = createSupabaseClient();
clearLegacyLocalLogin();
const savedAuthProfile = null;
let authMode = "login";
let passwordRecoveryMode = new URLSearchParams(window.location.search).get("password-reset") === "1" || new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery" ? "reset" : "";
let recoverySessionReady = false;
if (supabaseClient?.auth.onAuthStateChange) {
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      passwordRecoveryMode = "reset";
      recoverySessionReady = Boolean(session?.user);
      updateAuthView();
    }
  });
}

const state = {
  activeTab: getInitialTab(),
  selectedDate: todayString(),
  visibleMonth: startOfMonth(todayString()),
  calendarView: null,
  calendarFilter: "all",
  data: loadData(),
};

const authState = {
  profile: savedAuthProfile,
  userId: "",
  isAuthenticated: supabaseClient
    ? false
    : Boolean(savedAuthProfile && localStorage.getItem(SESSION_KEY) === "active"),
};

const elements = {
  authScreen: document.querySelector("#auth-screen"),
  authTitle: document.querySelector("#auth-title"),
  loginForm: document.querySelector("#login-form"),
  loginEmail: document.querySelector("#login-email"),
  loginPassword: document.querySelector("#login-password"),
  loginSubmit: document.querySelector("#login-submit"),
  loginStatus: document.querySelector("#login-status"),
  authModeButtons: Array.from(document.querySelectorAll(".auth-mode-button")),
  profileSetupForm: document.querySelector("#profile-setup-form"),
  setupName: document.querySelector("#setup-name"),
  setupPhone: document.querySelector("#setup-phone"),
  setupStatus: document.querySelector("#setup-status"),
  tabButtons: Array.from(document.querySelectorAll(".tab-button")),
  tabPanels: Array.from(document.querySelectorAll(".tab-panel")),
  statButtons: Array.from(document.querySelectorAll(".stat-button")),
  openSettings: document.querySelector("#open-settings"),
  openCanvas: document.querySelector("#open-canvas"),
  mobileQuickAdd: document.querySelector("#mobile-quick-add"),
  jumpToday: document.querySelector("#jump-today"),
  calendarToday: document.querySelector("#calendar-today"),
  quickAdd: document.querySelector("#quick-add"),
  quickAddDialog: document.querySelector("#quick-add-dialog"),
  quickAddType: document.querySelector("#quick-add-type"),
  quickAddContinue: document.querySelector("#quick-add-continue"),
  whatsNewDialog: document.querySelector("#whats-new-dialog"),
  whatsNewClose: document.querySelector("#whats-new-close"),
  whatsNewDone: document.querySelector("#whats-new-done"),
  settingsWhatsNew: document.querySelector("#settings-whats-new"),
  topbarSync: document.querySelector("#topbar-sync"),
  tabShell: document.querySelector(".tab-shell"),
  headerTodoCount: document.querySelector("#header-todo-count"),
  headerHomeworkCount: document.querySelector("#header-homework-count"),
  headerExamCount: document.querySelector("#header-exam-count"),
  todayClassesCount: document.querySelector("#today-classes-count"),
  calendarMonthLabel: document.querySelector("#calendar-month-label"),
  calendarWeekdays: document.querySelector("#calendar-weekdays"),
  calendarGrid: document.querySelector("#calendar-grid"),
  selectedDateTitle: document.querySelector("#selected-date-title"),
  calendarDaySummary: document.querySelector("#calendar-day-summary"),
  todoList: document.querySelector("#todo-list"),
  todoCount: document.querySelector("#todo-count"),
  todoTypeFilter: document.querySelector("#todo-type-filter"),
  todoClassFilter: document.querySelector("#todo-class-filter"),
  prevMonth: document.querySelector("#prev-month"),
  nextMonth: document.querySelector("#next-month"),
  calendarViewSwitch: document.querySelector(".calendar-view-switch"),
  calendarViewButtons: Array.from(document.querySelectorAll("[data-calendar-view]")),
  calendarFilter: document.querySelector("#calendar-filter"),
  daySchedulerTitle: document.querySelector("#day-scheduler-title"),
  daySchedulerSummary: document.querySelector("#day-scheduler-summary"),
  classList: document.querySelector("#class-list"),
  currentClassTerm: document.querySelector("#current-class-term"),
  upcomingClassTerms: document.querySelector("#upcoming-class-terms"),
  eventList: document.querySelector("#event-list"),
  homeworkList: document.querySelector("#homework-list"),
  examList: document.querySelector("#exam-list"),
  homeworkClassFilter: document.querySelector("#homework-class-filter"),
  examClassFilter: document.querySelector("#exam-class-filter"),
  reminderList: document.querySelector("#reminder-list"),
  itemTemplate: document.querySelector("#item-card-template"),
  classForm: document.querySelector("#class-form"),
  classId: document.querySelector("#class-id"),
  classTitle: document.querySelector("#class-title"),
  classOnline: document.querySelector("#class-online"),
  onlineClassHint: document.querySelector("#online-class-hint"),
  classDateLocationRow: document.querySelector("#class-date-location-row"),
  classTimeRow: document.querySelector("#class-time-row"),
  classRepeatBox: document.querySelector("#class-repeat-box"),
  classDate: document.querySelector("#class-date"),
  classLocation: document.querySelector("#class-location"),
  classStart: document.querySelector("#class-start"),
  classEnd: document.querySelector("#class-end"),
  classColor: document.querySelector("#class-color"),
  classRepeat: document.querySelector("#class-repeat"),
  classRepeatOptions: document.querySelector("#class-repeat-options"),
  classRepeatMode: document.querySelector("#class-repeat-mode"),
  classRepeatWeekdays: document.querySelector("#class-repeat-weekdays"),
  classRepeatDays: Array.from(document.querySelectorAll('input[name="class-repeat-day"]')),
  classRepeatUntil: document.querySelector("#class-repeat-until"),
  classRepeatForever: document.querySelector("#class-repeat-forever"),
  classMatchColor: document.querySelector("#class-match-color"),
  classMatchOptions: document.querySelector("#class-match-options"),
  classMatchSource: document.querySelector("#class-match-source"),
  classNotes: document.querySelector("#class-notes"),
  classReset: document.querySelector("#class-reset"),
  eventForm: document.querySelector("#event-form"),
  eventId: document.querySelector("#event-id"),
  eventTitle: document.querySelector("#event-title"),
  eventDate: document.querySelector("#event-date"),
  eventLocation: document.querySelector("#event-location"),
  eventStart: document.querySelector("#event-start"),
  eventEnd: document.querySelector("#event-end"),
  eventColor: document.querySelector("#event-color"),
  eventRepeat: document.querySelector("#event-repeat"),
  eventRepeatOptions: document.querySelector("#event-repeat-options"),
  eventRepeatMode: document.querySelector("#event-repeat-mode"),
  eventRepeatWeekdays: document.querySelector("#event-repeat-weekdays"),
  eventRepeatDays: Array.from(document.querySelectorAll('input[name="event-repeat-day"]')),
  eventRepeatUntil: document.querySelector("#event-repeat-until"),
  eventRepeatForever: document.querySelector("#event-repeat-forever"),
  eventMatchColor: document.querySelector("#event-match-color"),
  eventMatchOptions: document.querySelector("#event-match-options"),
  eventMatchSource: document.querySelector("#event-match-source"),
  eventNotes: document.querySelector("#event-notes"),
  eventReset: document.querySelector("#event-reset"),
  homeworkForm: document.querySelector("#homework-form"),
  homeworkId: document.querySelector("#homework-id"),
  homeworkTitle: document.querySelector("#homework-title"),
  homeworkClass: document.querySelector("#homework-class"),
  homeworkDate: document.querySelector("#homework-date"),
  homeworkTime: document.querySelector("#homework-time"),
  homeworkStatus: document.querySelector("#homework-status"),
  homeworkColor: document.querySelector("#homework-color"),
  homeworkPriority: document.querySelector("#homework-priority"),
  homeworkMatchColor: document.querySelector("#homework-match-color"),
  homeworkMatchOptions: document.querySelector("#homework-match-options"),
  homeworkMatchSource: document.querySelector("#homework-match-source"),
  homeworkRepeat: document.querySelector("#homework-repeat"),
  homeworkRepeatOptions: document.querySelector("#homework-repeat-options"),
  homeworkRepeatMode: document.querySelector("#homework-repeat-mode"),
  homeworkRepeatWeekdays: document.querySelector("#homework-repeat-weekdays"),
  homeworkRepeatDays: Array.from(document.querySelectorAll('input[name="homework-repeat-day"]')),
  homeworkRepeatUntil: document.querySelector("#homework-repeat-until"),
  homeworkRepeatForever: document.querySelector("#homework-repeat-forever"),
  homeworkNotes: document.querySelector("#homework-notes"),
  homeworkReset: document.querySelector("#homework-reset"),
  examForm: document.querySelector("#exam-form"),
  examId: document.querySelector("#exam-id"),
  examTitle: document.querySelector("#exam-title"),
  examCourse: document.querySelector("#exam-course"),
  examDate: document.querySelector("#exam-date"),
  examTime: document.querySelector("#exam-time"),
  examColor: document.querySelector("#exam-color"),
  examPriority: document.querySelector("#exam-priority"),
  examMatchColor: document.querySelector("#exam-match-color"),
  examMatchOptions: document.querySelector("#exam-match-options"),
  examMatchSource: document.querySelector("#exam-match-source"),
  examNotes: document.querySelector("#exam-notes"),
  examReset: document.querySelector("#exam-reset"),
  reminderForm: document.querySelector("#reminder-form"),
  reminderId: document.querySelector("#reminder-id"),
  reminderTitle: document.querySelector("#reminder-title"),
  reminderDate: document.querySelector("#reminder-date"),
  reminderTime: document.querySelector("#reminder-time"),
  reminderColor: document.querySelector("#reminder-color"),
  reminderPriority: document.querySelector("#reminder-priority"),
  reminderMatchColor: document.querySelector("#reminder-match-color"),
  reminderMatchOptions: document.querySelector("#reminder-match-options"),
  reminderMatchSource: document.querySelector("#reminder-match-source"),
  reminderRepeat: document.querySelector("#reminder-repeat"),
  reminderRepeatOptions: document.querySelector("#reminder-repeat-options"),
  reminderRepeatMode: document.querySelector("#reminder-repeat-mode"),
  reminderRepeatWeekdays: document.querySelector("#reminder-repeat-weekdays"),
  reminderRepeatDays: Array.from(document.querySelectorAll('input[name="reminder-repeat-day"]')),
  reminderRepeatUntil: document.querySelector("#reminder-repeat-until"),
  reminderRepeatForever: document.querySelector("#reminder-repeat-forever"),
  reminderNotes: document.querySelector("#reminder-notes"),
  reminderReset: document.querySelector("#reminder-reset"),
  settingsForm: document.querySelector("#settings-form"),
  settingsName: document.querySelector("#settings-name"),
  settingsEmail: document.querySelector("#settings-email"),
  settingsPhone: document.querySelector("#settings-phone"),
  settingsCurrentPassword: document.querySelector("#settings-current-password"),
  settingsNewPassword: document.querySelector("#settings-new-password"),
  settingsChangePassword: document.querySelector("#settings-change-password"),
  settingsCanvasFeed: document.querySelector("#settings-canvas-feed"),
  settingsCanvasShortcutSchool: document.querySelector("#settings-canvas-shortcut-school"),
  settingsCanvasShortcutUrl: document.querySelector("#settings-canvas-shortcut-url"),
  syncCanvasFeed: document.querySelector("#sync-canvas-feed"),
  canvasFeedStatus: document.querySelector("#canvas-feed-status"),
  notificationPreference: Array.from(document.querySelectorAll('input[name="notification-preference"]')),
  notificationFrequency: Array.from(document.querySelectorAll('input[name="notification-frequency"]')),
  sendDaySchedulePdf: document.querySelector("#send-day-schedule-pdf"),
  widgetDefaultView: document.querySelector("#widget-default-view"),
  scriptableStartScreen: document.querySelector("#scriptable-start-screen"),
  widgetPlannerUrl: document.querySelector("#widget-planner-url"),
  widgetDaysAhead: document.querySelector("#widget-days-ahead"),
  widgetItemLimit: document.querySelector("#widget-item-limit"),
  widgetShowClasses: document.querySelector("#widget-show-classes"),
  widgetShowHomework: document.querySelector("#widget-show-homework"),
  widgetShowEvents: document.querySelector("#widget-show-events"),
  widgetShowExams: document.querySelector("#widget-show-exams"),
  widgetShowReminders: document.querySelector("#widget-show-reminders"),
  notifyHomework: document.querySelector("#notify-homework"),
  notifyEvents: document.querySelector("#notify-events"),
  notifyClasses: document.querySelector("#notify-classes"),
  notifyExams: document.querySelector("#notify-exams"),
  notifyReminders: document.querySelector("#notify-reminders"),
  notifyDayScheduler: document.querySelector("#notify-day-scheduler"),
  notifySchoolAccounts: document.querySelector("#notify-school-accounts"),
  notifySchoolImports: document.querySelector("#notify-school-imports"),
  notifySettings: document.querySelector("#notify-settings"),
  notifyCalendar: document.querySelector("#notify-calendar"),
  settingsLogout: document.querySelector("#settings-logout"),
  settingsReset: document.querySelector("#settings-reset"),
  settingsStatus: document.querySelector("#settings-status"),
  settingsSummaryTitle: document.querySelector("#settings-summary-title"),
  settingsSummary: document.querySelector("#settings-summary"),
  syncNow: document.querySelector("#sync-now"),
  passwordSummary: document.querySelector("#password-summary"),
  schoolImportPanels: Array.from(document.querySelectorAll("[data-school-import-panel]")),
  clearSchoolImports: Array.from(document.querySelectorAll("[data-clear-school-imports]")),
};

initialize().catch(showV2StartupError);

function setupMobileCurrentDate() {
  const dateLabel = document.querySelector("#mobile-current-date");
  const jumpTodayLabel = document.querySelector("#jump-today-label");
  if (!dateLabel && !jumpTodayLabel) return;
  const update = () => {
    const today = new Date();
    if (dateLabel) {
      dateLabel.dateTime = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      dateLabel.textContent = today.toLocaleDateString(undefined, {
        weekday: "short", month: "long", day: "numeric", year: "numeric",
      });
    }
    if (jumpTodayLabel) {
      jumpTodayLabel.textContent = today.toLocaleDateString(undefined, {
        weekday: "short", month: "short", day: "numeric",
      });
    }
  };
  update();
  window.setInterval(update, 30000);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("pageshow", update);
}

async function initialize() {
  setupV2();
  setupMobileCurrentDate();
  pruneExpiredCompletedItems();
  renderWeekdays();
  bindEvents();
  let classListDate = todayString();
  window.setInterval(() => {
    const today = todayString();
    if (classListDate === today) return;
    classListDate = today;
    renderClassList();
  }, 30000);
  PlannerCustomization.init(getSettings, (appearance, resetView) => {
    const previous = getSettings();
    const viewChanged = previous.customization.defaultView !== appearance.customization.defaultView;
    state.data.settings = { ...previous, ...appearance };
    try { saveData(); } catch (error) { state.data.settings = previous; throw error; }
    if (viewChanged || resetView) state.calendarView = appearance.customization.defaultView;
    PlannerCustomization.apply(state.data.settings);
    renderCalendar();
    renderV2Today();
  });
  setupClassScheduleImport();
  setupHomeworkPhotoImport();
  setupExamPhotoImport();
  setupWidgetSettingsPreview();
  setupPushDefaultsSettings();
  setupSettingsAccordions();
  // Add forms use the same accessible dialog at every screen size.
  setupMobileAddForms();
  await restoreSupabaseSession();
  syncSettingsFromAuthProfile();
  toggleRepeatOptions("class");
  toggleRepeatOptions("event");
  toggleRepeatOptions("homework");
  toggleRepeatOptions("reminder");
  toggleOnlineClassFields();
  COLOR_MATCH_PREFIXES.forEach((prefix) => {
    toggleMatchOptions(prefix);
  });
  render();
  updateAuthView();
  scheduleCompletionSweep();
  scheduleNotificationCheck();
  scheduleAutomaticSync();
}

function bindEvents() {
  for (const kind of ["class", "event", "homework", "exam", "reminder"]) {
    document.querySelector(`#${kind}-push-preset`)?.addEventListener("change", () => syncItemPushFields(kind));
  }
  document.querySelector("#forgot-password").addEventListener("click", () => {
    passwordRecoveryMode = "email";
    document.querySelector("#recovery-email").value = elements.loginEmail.value;
    document.querySelector("#recovery-status").textContent = "";
    updateAuthView();
  });
  document.querySelector("#recovery-back").addEventListener("click", async () => {
    if (passwordRecoveryMode === "reset") await supabaseClient?.auth.signOut();
    passwordRecoveryMode = "";
    recoverySessionReady = false;
    history.replaceState(null, "", window.location.pathname);
    setAuthMode("login");
  });
  document.querySelector("#password-recovery-form").addEventListener("submit", handlePasswordRecovery);
  elements.loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    handleLoginSubmit();
  });

  elements.profileSetupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    finishFirstLoginSetup();
  });

  elements.authModeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setAuthMode(button.dataset.authMode);
    });
  });

  elements.tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setActiveTab(button.dataset.tab);
    });
  });

  elements.statButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setActiveTab(button.dataset.tabTarget);
    });
  });

  elements.openSettings.addEventListener("click", () => {
    setActiveTab("settings");
    elements.tabShell?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  elements.openCanvas.addEventListener("click", openCanvasShortcut);

  const jumpToToday = () => {
    state.selectedDate = todayString();
    state.visibleMonth = startOfMonth(state.selectedDate);
    setActiveTab("calendar");
    render();
    elements.tabShell?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  elements.jumpToday.addEventListener("click", jumpToToday);
  elements.calendarToday.addEventListener("click", jumpToToday);

  elements.quickAdd.addEventListener("click", () => {
    elements.quickAddDialog.showModal();
  });
  elements.mobileQuickAdd?.addEventListener("click", () => {
    elements.quickAddDialog.showModal();
  });
  elements.settingsWhatsNew?.addEventListener("click", () => showWhatsNew(true));
  elements.whatsNewClose?.addEventListener("click", () => elements.whatsNewDialog.close());
  elements.whatsNewDone?.addEventListener("click", () => elements.whatsNewDialog.close());
  elements.whatsNewDialog?.addEventListener("close", markWhatsNewSeen);

  elements.quickAddContinue.addEventListener("click", (event) => {
    event.preventDefault();
    const tabId = elements.quickAddType.value;
    elements.quickAddDialog.close();
    setActiveTab(tabId);
    openMobileAddForm(tabId);
    getPrimaryFieldForTab(tabId)?.focus();
    elements.tabShell?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  elements.prevMonth.addEventListener("click", () => {
    navigateCalendar(-1);
  });

  elements.nextMonth.addEventListener("click", () => {
    navigateCalendar(1);
  });
  setupCalendarSwipe();
  window.matchMedia("(max-width: 760px), (max-width: 1366px) and (any-pointer: coarse)").addEventListener?.("change", () => renderCalendar());
  setupCalendarViewDrag();

  elements.calendarViewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setCalendarView(button.dataset.calendarView);
    });
  });
  elements.calendarFilter?.addEventListener("change", () => {
    state.calendarFilter = elements.calendarFilter.value;
    renderCalendar();
    renderSelectedDayViews();
  });

  elements.classForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveClassItem();
  });

  elements.classReset.addEventListener("click", resetClassForm);
  elements.classOnline.addEventListener("change", toggleOnlineClassFields);
  elements.classRepeat.addEventListener("change", () => {
    toggleRepeatOptions("class");
    ensureRepeatSelection("class");
  });
  elements.classRepeatMode.addEventListener("change", () => {
    toggleRepeatOptions("class");
    ensureRepeatSelection("class");
  });
  elements.classDate.addEventListener("change", () => syncRepeatSelectionWithDate("class"));
  elements.classMatchColor.addEventListener("change", () => toggleMatchOptions("class"));
  elements.classMatchSource.addEventListener("change", () => updateMatchedColorPreview("class"));
  elements.classRepeatForever.addEventListener("change", () => toggleRepeatOptions("class"));

  elements.eventForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveEventItem();
  });

  elements.eventReset.addEventListener("click", resetEventForm);
  elements.eventRepeat.addEventListener("change", () => {
    toggleRepeatOptions("event");
    ensureRepeatSelection("event");
  });
  elements.eventRepeatMode.addEventListener("change", () => {
    toggleRepeatOptions("event");
    ensureRepeatSelection("event");
  });
  elements.eventDate.addEventListener("change", () => syncRepeatSelectionWithDate("event"));
  elements.eventMatchColor.addEventListener("change", () => toggleMatchOptions("event"));
  elements.eventMatchSource.addEventListener("change", () => updateMatchedColorPreview("event"));
  elements.eventRepeatForever.addEventListener("change", () => toggleRepeatOptions("event"));

  elements.homeworkForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveHomework();
  });

  elements.homeworkReset.addEventListener("click", resetHomeworkForm);
  elements.homeworkRepeat.addEventListener("change", () => {
    toggleRepeatOptions("homework");
    ensureRepeatSelection("homework");
  });
  elements.homeworkRepeatMode.addEventListener("change", () => {
    toggleRepeatOptions("homework");
    ensureRepeatSelection("homework");
  });
  elements.homeworkDate.addEventListener("change", () => syncRepeatSelectionWithDate("homework"));
  elements.homeworkMatchColor.addEventListener("change", () => toggleMatchOptions("homework"));
  elements.homeworkMatchSource.addEventListener("change", () => updateMatchedColorPreview("homework"));
  elements.homeworkRepeatForever.addEventListener("change", () => toggleRepeatOptions("homework"));
  elements.homeworkClass.addEventListener("change", () => applySelectedClassColor("homework"));
  elements.homeworkClassFilter.addEventListener("change", () => {
    homeworkClassFilter = elements.homeworkClassFilter.value;
    renderHomeworkList();
  });
  document.querySelector("#todo-sort").addEventListener("change", (event) => { todoSort = event.target.value; renderTodoList(); });
  document.querySelector("#planner-add-item")?.addEventListener("click", () => elements.quickAdd.click());
  document.querySelectorAll("[data-todo-status]").forEach(button => button.addEventListener("click", () => {
    todoStatusFilter = button.dataset.todoStatus;
    renderTodoList();
  }));
  elements.todoTypeFilter.addEventListener("change", () => { todoTypeFilter = elements.todoTypeFilter.value; renderTodoList(); });
  elements.todoClassFilter.addEventListener("change", () => { todoClassFilter = elements.todoClassFilter.value; renderTodoList(); });

  elements.examForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveExam();
  });

  elements.examReset.addEventListener("click", resetExamForm);
  elements.examMatchColor.addEventListener("change", () => toggleMatchOptions("exam"));
  elements.examMatchSource.addEventListener("change", () => updateMatchedColorPreview("exam"));
  elements.examCourse.addEventListener("change", () => applySelectedClassColor("exam"));
  elements.examClassFilter.addEventListener("change", () => {
    examClassFilter = elements.examClassFilter.value;
    renderExamList();
  });

  elements.reminderForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveReminder();
  });

  elements.reminderReset.addEventListener("click", resetReminderForm);
  elements.reminderRepeat.addEventListener("change", () => {
    toggleRepeatOptions("reminder");
    ensureRepeatSelection("reminder");
  });
  elements.reminderRepeatMode.addEventListener("change", () => {
    toggleRepeatOptions("reminder");
    ensureRepeatSelection("reminder");
  });
  elements.reminderDate.addEventListener("change", () => syncRepeatSelectionWithDate("reminder"));
  elements.reminderMatchColor.addEventListener("change", () => toggleMatchOptions("reminder"));
  elements.reminderMatchSource.addEventListener("change", () => updateMatchedColorPreview("reminder"));
  elements.reminderRepeatForever.addEventListener("change", () => toggleRepeatOptions("reminder"));

  elements.settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await saveSettings();
  });

  elements.settingsReset.addEventListener("click", resetSettingsForm);
  elements.settingsLogout.addEventListener("click", logout);
  elements.settingsChangePassword.addEventListener("click", changeLoginPassword);
  elements.sendDaySchedulePdf.addEventListener("click", sendDaySchedulePdf);
  document.querySelectorAll("#share-school-schedule, #calendar-share-schedule").forEach((button) => {
    button.addEventListener("click", () => UniPlanScheduleShare.open(state.data.schedule, state.data.courses));
  });
  elements.syncNow.addEventListener("click", () => syncNow().catch(error => { syncInProgress=false; setSyncButtonsDisabled(false); elements.settingsStatus.textContent=error.message; }));
  elements.syncCanvasFeed.addEventListener("click", syncCanvasCalendarFeed);
  elements.schoolImportPanels.forEach((panel) => panel.addEventListener("toggle", () => {
    if (panel.open) refreshSchoolImports();
  }));
  elements.clearSchoolImports.forEach((button) => button.addEventListener("click", () => {
    schoolImportItems = [];
    renderSchoolImportItems("Import results cleared.");
  }));

  window.addEventListener("focus", () => {
    refreshCloudData().catch(error => { lastCloudSyncMessage=error.message; renderV2Sync(); });
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      automaticSync();
    }
  });

  window.addEventListener("online", automaticSync);
}

function setupMobileAddForms() {
  const labels = {
    classes: "class",
    events: "event",
    homework: "homework",
    exams: "exam",
    reminders: "reminder",
  };

  Object.entries(labels).forEach(([tabId, label]) => {
    const form = document.querySelector(`#${label === "class" ? "class" : label}-form`);
    if (!form) {
      return;
    }

    const originalParent = form.parentElement;
    const dialog = document.createElement("dialog");
    dialog.className = "mobile-form-dialog";
    dialog.dataset.formDialog = tabId;
    const dialogCard = document.createElement("div");
    dialogCard.className = "mobile-form-dialog-card";
    const dialogHeader = document.createElement("div");
    dialogHeader.className = "mobile-form-dialog-header";
    dialogHeader.innerHTML = `<strong>Add ${label}</strong>`;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "icon-button";
    close.setAttribute("aria-label", `Close add ${label} popup`);
    close.textContent = "×";
    close.addEventListener("click", () => dialog.close());
    dialogHeader.appendChild(close);
    dialog.appendChild(dialogCard);
    dialogCard.append(dialogHeader, form);
    document.body.appendChild(dialog);
    form.classList.add("mobile-dialog-form");

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "primary-button mobile-add-toggle";
    toggle.dataset.addForm = tabId;
    toggle.setAttribute("aria-controls", form.id);
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = `Add ${label}`;
    toggle.addEventListener("click", () => {
      setMobileAddFormState(tabId, true);
      getPrimaryFieldForTab(tabId)?.focus();
    });

    originalParent.querySelector('.panel-header .panel-label')?.remove();
    originalParent.insertBefore(toggle, originalParent.firstChild);
    form.addEventListener("submit", () => {
      window.setTimeout(() => {
        if (dialog.open && !form.querySelector("input[id$='-title']")?.value) dialog.close();
      }, 0);
    });
  });
}

function setupWidgetSettingsPreview() {
  const widgetSettings = elements.widgetDefaultView?.closest(".widget-settings");
  if (!widgetSettings || document.querySelector("#open-widget-preview")) return;
  const button = document.createElement("button"); button.id = "open-widget-preview"; button.type = "button"; button.className = "ghost-button widget-preview-button"; button.textContent = "Preview my widget";
  widgetSettings.appendChild(button);
  const dialog = document.createElement("dialog"); dialog.className = "widget-preview-dialog";
  dialog.innerHTML = `<div class="widget-preview-dialog-header"><div><p class="panel-label">Live preview</p><h3>Your widget</h3></div><button class="icon-button" type="button" aria-label="Close widget preview">×</button></div><iframe title="UniPlan widget preview" src="widget-preview.html?embedded=1"></iframe>`;
  document.body.appendChild(dialog);
  button.addEventListener("click", () => { const frame = dialog.querySelector("iframe"); frame.src = `widget-preview.html?embedded=1&t=${Date.now()}`; dialog.showModal(); });
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
}

function setupPushDefaultsSettings() {
  const pushSection = document.querySelector("#planner-push-toggle")?.closest(".subsection");
  if (!pushSection) return;
  const title = document.createElement("h4");
  title.textContent = "Notification defaults";
  const note = document.createElement("p");
  note.className = "settings-note";
  note.textContent = "Choose when each type should notify you. Changes apply to items using the notification default. Set a different time on an individual item whenever you need.";
  pushSection.append(title, note);
  for (const [kind, label] of [["class", "Classes"], ["event", "Events"], ["homework", "Homework"], ["exam", "Exams"], ["reminder", "Reminders"]]) {
    const source = document.querySelector(`#${kind}-push-preset`).closest(".field-row");
    const row = source.cloneNode(true);
    row.querySelectorAll("[id]").forEach((element) => { element.id = "default-" + element.id; });
    row.querySelector("span").textContent = label;
    row.querySelector('option[value="default"]').remove();
    row.querySelector("small")?.remove();
    row.querySelector("select").addEventListener("change", () => syncItemPushFields("default-" + kind));
    pushSection.append(row);
  }
  const save = document.createElement("button");
  save.type = "button";
  save.className = "primary-button";
  save.textContent = "Save notification defaults";
  save.addEventListener("click", async () => {
    if (!elements.settingsForm.reportValidity()) return;
    save.disabled = true;
    try { await saveSettings(); } finally { save.disabled = false; }
  });
  pushSection.append(save);
}

function setupSettingsAccordions() {
  document.querySelectorAll("#panel-settings .subsection").forEach((section, index) => {
    if (section.closest("details.settings-accordion")) return;
    const heading = section.querySelector(".subsection-header .panel-label, .subsection-header h3")?.textContent?.trim() || `Settings group ${index + 1}`;
    const details = document.createElement("details");
    details.className = "settings-accordion";
    const summary = document.createElement("summary");
    summary.textContent = heading;
    section.parentElement.insertBefore(details, section);
    details.append(summary, section);
  });
}

function setupDesktopAddAccordions() {
  if (document.body.classList.contains("mobile-preview") || window.matchMedia("(max-width: 760px), (max-width: 1366px) and (any-pointer: coarse)").matches) return;
  const labels = { "class-form": "Add a class", "event-form": "Add an event", "homework-form": "Add homework", "exam-form": "Add an exam", "reminder-form": "Add a reminder" };
  Object.entries(labels).forEach(([formId, label]) => {
    const form = document.querySelector(`#${formId}`);
    if (!form || form.closest("details")) return;
    const details = document.createElement("details"); details.className = "desktop-add-accordion";
    const summary = document.createElement("summary"); summary.textContent = label;
    form.parentElement.insertBefore(details, form); details.append(summary, form);
    details.parentElement.classList.add("has-desktop-add-accordion");
  });
  const importer = document.querySelector("#schedule-import-card");
  if (importer && !importer.closest("details")) {
    const details = document.createElement("details"); details.className = "desktop-add-accordion schedule-import-accordion";
    const summary = document.createElement("summary"); summary.textContent = "Import a class schedule and school dates";
    importer.parentElement.insertBefore(details, importer); details.append(summary, importer);
  }
  document.querySelectorAll("[data-desktop-accordion-label]").forEach((section) => {
    if (section.closest("details")) return;
    const details = document.createElement("details"); details.className = "desktop-add-accordion";
    const summary = document.createElement("summary"); summary.textContent = section.dataset.desktopAccordionLabel;
    section.parentElement.insertBefore(details, section); details.append(summary, section);
  });
}

function setupHomeworkPhotoImport() {
  const homeworkPanel = elements.homeworkForm?.closest(".panel-card");
  if (!homeworkPanel || document.querySelector("#homework-photo-importer")) return;
  const importer = document.createElement("section");
  importer.id = "homework-photo-importer";
  importer.className = "homework-photo-importer";
  importer.dataset.desktopAccordionLabel = "Import homework from Canvas screenshots";
  importer.innerHTML = `
    <div class="subsection-header"><div><p class="panel-label">Canvas screenshots</p><h3>Import homework from photos</h3></div><button class="small-button homework-photo-help" id="homework-photo-help" type="button">How to do it</button></div>
    <p class="settings-note">Choose Canvas Grades, Assignments, Agenda, or To Do screenshots. Homework, discussions, quizzes, and exams can be detected together. Review every item before saving.</p>
    <label class="field"><span>Canvas screenshots</span><input id="homework-photo-files" type="file" accept="image/*" multiple /></label>
    <button class="primary-button" id="read-homework-photos" type="button">Read screenshots</button>
    <p class="settings-note" id="homework-photo-status" role="status"></p>
    <div id="homework-photo-review" hidden><div class="subsection-header"><div><p class="panel-label">Review</p><h3>Coursework found</h3></div></div><div id="detected-homework-list" class="detected-class-list"></div><button class="primary-button" id="save-detected-homework" type="button">Add reviewed coursework</button></div>`;
  homeworkPanel.insertBefore(importer, elements.homeworkForm);
  const helpDialog = document.createElement("dialog"); helpDialog.className = "quick-add-dialog homework-help-dialog";
  helpDialog.innerHTML = `<div class="quick-add-card"><div class="panel-header"><div><p class="panel-label">Best results</p><h3>How to screenshot Canvas</h3></div><button class="icon-button" type="button" aria-label="Close">×</button></div><ol><li>Open Canvas Grades, Assignments, Agenda, or the To Do list.</li><li>Keep each date heading, course name, assignment title, and due time visible.</li><li>Use clear, uncropped screenshots without menus covering the rows.</li><li>Take multiple screenshots if the list is long (up to four at once).</li><li>Review each detected type, class, and date before adding it.</li></ol></div>`;
  document.body.appendChild(helpDialog);
  helpDialog.querySelector("button").addEventListener("click", () => helpDialog.close());
  document.querySelector("#homework-photo-help").addEventListener("click", () => helpDialog.showModal());
  document.querySelector("#read-homework-photos").addEventListener("click", readHomeworkPhotos);
  document.querySelector("#save-detected-homework").addEventListener("click", saveDetectedHomework);
  setupMobileSectionPopup(importer, homeworkPanel, "Import Canvas homework");
}

async function readHomeworkPhotos() {
  const files = Array.from(document.querySelector("#homework-photo-files").files || []);
  const status = document.querySelector("#homework-photo-status");
  if (!files.length) { status.textContent = "Choose at least one Canvas screenshot."; return; }
  if (files.length > 4) { status.textContent = "Choose up to 4 screenshots at a time."; return; }
  const button = document.querySelector("#read-homework-photos"); button.disabled = true; status.textContent = "Reading Canvas rows and due dates…";
  try {
    if (window.location.protocol === "file:") throw new Error("Photo import needs the deployed Netlify site or Netlify Dev.");
    const accessToken = await getValidAccessToken();
    if (!accessToken) throw new Error("Sign in before importing Canvas screenshots.");
    const images = [];
    for (const file of files) images.push(await resizeImageForImport(file));
    const classes = getImportableClasses();
    const response = await fetch("/.netlify/functions/homework-photo-import", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ images, currentDate: todayString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", knownCourses: classes.map((course) => course.title) }),
    });
    const result = await response.json().catch(() => ({}));
    if (response.status === 404) throw new Error("The homework-photo-import function is not deployed yet. Redeploy the latest project first.");
    if (!response.ok) throw new Error(result.error || `Canvas screenshot import failed (${response.status}).`);
    const found = Array.isArray(result.items) ? result.items.map((item) => {
      const match = findMatchingImportedClass(item.course || "", classes);
      return { ...item, kind: item.kind === "exam" ? "exam" : "homework", course: match?.title || "", color: match?.color || "#7eaed6", notes: item.notes || "Imported from a Canvas screenshot." };
    }) : [];
    const detected = dedupeDetectedHomework(found);
    detectedHomeworkItems = removeAlreadyAddedCoursework(detected);
    if (!detectedHomeworkItems.length) throw new Error("Everything found is already in your planner with the same name and date.");
    renderDetectedHomework(); document.querySelector("#homework-photo-review").hidden = false;
    status.textContent = `Found ${detectedHomeworkItems.length} coursework item${detectedHomeworkItems.length === 1 ? "" : "s"}. Review the type, class, and due date before adding.`;
  } catch (error) { status.textContent = error.message || "The screenshots could not be read."; }
  finally { button.disabled = false; }
}

function getImportableClasses() {
  const map = new Map();
  state.data.courses.forEach((item) => {
    const key = importedCourseKey(item.title);
    if (!map.has(key)) map.set(key, {
      key,
      title: item.title,
      color: getStoredItemColor("courses", item),
      matchSourceKey: makeSourceKey("courses", item.id),
      online: true,
    });
  });
  state.data.schedule.filter((item) => item.type === "class").forEach((item) => {
    const key = importedCourseKey(item.title);
    if (!map.has(key)) map.set(key, {
      key,
      title: item.title,
      color: getStoredItemColor("schedule", item),
      matchSourceKey: makeSourceKey("schedule", item.id),
    });
  });
  return Array.from(map.values());
}

function renderClassCourseOptions() {
  const classes = getImportableClasses();
  [elements.homeworkClass, elements.examCourse].forEach((select) => {
    const current = select.value;
    select.innerHTML = '<option value="">Choose a class</option>';
    classes.forEach((course) => {
      const option = document.createElement("option");
      option.value = course.title;
      option.textContent = course.title;
      select.appendChild(option);
    });
    if (classes.some((course) => course.title === current)) select.value = current;
  });
}

function applySelectedClassColor(kind) {
  const select = kind === "homework" ? elements.homeworkClass : elements.examCourse;
  const colorInput = kind === "homework" ? elements.homeworkColor : elements.examColor;
  const course = getImportableClasses().find((item) => item.title === select.value);
  if (!course) return;
  colorInput.value = course.color;
  setMatchSelection(kind, "");
}

function colorForSelectedClass(courseTitle, fallback) {
  return getImportableClasses().find((item) => item.title === courseTitle)?.color || fallback;
}

function parseCanvasHomeworkText(text) {
  const lines = text.split(/\n+/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const classes = getImportableClasses();
  const items = [];
  lines.forEach((line, index) => {
    if (!/\b(due|available until|deadline)\b/i.test(line)) return;
    const dueText = [lines[index - 1], line, lines[index + 1]].filter(Boolean).join(" ");
    const due = parseHomeworkDueDate(dueText);
    if (!due.date) return;
    const nearby = lines.slice(Math.max(0, index - 4), Math.min(lines.length, index + 3));
    const classMatch = findMatchingImportedClass(nearby.join(" "), classes);
    const candidates = lines.slice(Math.max(0, index - 3), index).filter((value) => !/\b(due|points?|available|submitted|missing|assignment)\b/i.test(value) && !findMatchingImportedClass(value, classes));
    const title = candidates[candidates.length - 1] || lines[Math.max(0, index - 1)] || "Canvas assignment";
    items.push({ title, course: classMatch?.title || "", date: due.date, time: due.time, color: classMatch?.color || "#7eaed6", notes: "Imported from a Canvas screenshot." });
  });
  return items;
}

function parseHomeworkDueDate(value) {
  const numeric = value.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/);
  const named = value.match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:,?\s+(\d{4}))?/i);
  let year = new Date().getFullYear(), month, day;
  if (numeric) { month = Number(numeric[1]); day = Number(numeric[2]); if (numeric[3]) { year = Number(numeric[3]); if (year < 100) year += 2000; } }
  if (named) { month = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(named[1].slice(0, 3).toLowerCase()) + 1; day = Number(named[2]); if (named[3]) year = Number(named[3]); }
  if (!month || !day) return { date: "", time: "" };
  let date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (!numeric?.[3] && !named?.[3] && date < todayString()) date = `${year + 1}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const timeMatch = value.match(/\b(?:at\s*)?(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  return { date, time: timeMatch ? normalizeImportedTime(timeMatch[1]) : "" };
}

function importedCourseKey(value) {
  return (value.match(/([A-Z]{2,}(?:\s+[A-Z])?\s*\d+[A-Z]?)/i)?.[1] || value).replace(/\s+/g, " ").trim().toLowerCase();
}

function findMatchingImportedClass(text, classes = getImportableClasses()) {
  const normalized = String(text || "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  const canvasCode = importedCanvasCourseCode(text);
  const directMatch = classes.find((item) => canvasCode && importedCanvasCourseCode(item.title) === canvasCode)
    || classes.find((item) => normalized.includes(item.key.replace(/[^a-z0-9]/gi, "")))
    || classes.find((item) => normalized.includes(item.title.replace(/[^a-z0-9]/gi, "").toLowerCase()));
  if (directMatch) return directMatch;

  const hintTokens = importedCourseTokens(text);
  if (!hintTokens.length) return undefined;
  const scored = classes.map((item) => {
    const classTokens = importedCourseTokens(item.title);
    const matches = classTokens.filter((token) => hintTokens.includes(token));
    return { item, matches: matches.length, total: classTokens.length };
  }).filter((entry) => entry.matches > 0)
    .sort((left, right) => right.matches - left.matches || (right.matches / Math.max(right.total, 1)) - (left.matches / Math.max(left.total, 1)));
  const best = scored[0];
  if (!best) return undefined;
  const tied = scored[1] && scored[1].matches === best.matches && scored[1].total === best.total;
  const enoughEvidence = best.matches >= 2 || (best.total === 1 && best.matches === 1);
  return enoughEvidence && !tied ? best.item : undefined;
}

function importedCourseTokens(value) {
  const ignored = new Set(["canvas", "course", "courses", "class", "section", "assignment", "homework", "quiz", "exam", "test", "fall", "winter", "spring", "summer"]);
  return normalizedCourseworkName(value).split(" ").filter((token) => token.length >= 3 && !ignored.has(token) && !/^\d{4}$/.test(token));
}

function importedCourseFallbackColor(value, fallback = "#7eaed6") {
  const key = normalizedCourseworkName(value);
  if (!key || key === "canvas") return fallback;
  let hash = 0;
  for (const character of key) hash = ((hash * 31) + character.charCodeAt(0)) >>> 0;
  return classColorForIndex(hash);
}

function importedCanvasCourseCode(value) {
  const match = String(value || "").match(/\b([a-z]{2,})\s*[- ]?([a-z]?)\s*(\d{2,4})\b/i);
  return match ? `${match[1]}${match[2]}${match[3]}`.toLowerCase() : "";
}

function dedupeDetectedHomework(items) {
  const seen = new Set();
  return items.filter((item) => { const key = courseworkIdentity(item); if (seen.has(key)) return false; seen.add(key); return true; });
}

function normalizedCourseworkName(value) {
  return String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, " ").trim().toLowerCase();
}

function courseworkIdentity(item) {
  return `${normalizedCourseworkName(item?.title)}|${item?.date || ""}`;
}

function removeAlreadyAddedCoursework(items) {
  const existing = new Set([...state.data.homework, ...state.data.exams].map(courseworkIdentity));
  return items.filter((item) => !existing.has(courseworkIdentity(item)));
}

function renderDetectedHomework() {
  const list = document.querySelector("#detected-homework-list");
  const classes = getImportableClasses(); list.innerHTML = "";
  detectedHomeworkItems.forEach((item, index) => {
    const card = document.createElement("article"); card.className = "detected-class-card";
    card.innerHTML = `<div class="field-row"><label class="field"><span>Coursework</span><input data-homework-field="title" value="${escapeHtml(item.title)}" /></label><label class="field"><span>Type</span><select data-homework-field="kind"><option value="homework"${item.kind !== "exam" ? " selected" : ""}>Homework</option><option value="exam"${item.kind === "exam" ? " selected" : ""}>Exam or quiz</option></select></label></div><div class="field-row"><label class="field"><span>Class</span><select data-homework-field="course"><option value="">Choose a class</option>${classes.map((course) => `<option value="${escapeHtml(course.title)}"${course.title === item.course ? " selected" : ""}>${escapeHtml(course.title)}</option>`).join("")}</select></label><label class="field color-field"><span>Matching color</span><input data-homework-field="color" type="color" value="${item.color}" /></label></div><div class="field-row"><label class="field"><span>Due date</span><input data-homework-field="date" type="date" value="${item.date}" /></label><label class="field"><span>Due time</span><input data-homework-field="time" type="time" value="${item.time}" /></label></div><button class="small-button" type="button" data-remove-homework="${index}">Remove</button>`;
    card.querySelectorAll("[data-homework-field]").forEach((input) => input.addEventListener("input", () => {
      const field = input.dataset.homeworkField; detectedHomeworkItems[index][field] = input.value;
      if (field === "course") { const match = classes.find((course) => course.title === input.value); if (match) { detectedHomeworkItems[index].color = match.color; detectedHomeworkItems[index].matchSourceKey = match.matchSourceKey; card.querySelector('[data-homework-field="color"]').value = match.color; } }
    }));
    card.querySelector("[data-remove-homework]").addEventListener("click", () => { detectedHomeworkItems.splice(index, 1); renderDetectedHomework(); });
    list.appendChild(card);
  });
}

function saveDetectedHomework() {
  const invalid = detectedHomeworkItems.find((item) => !item.title.trim() || !item.course || !item.date);
  const status = document.querySelector("#homework-photo-status");
  if (invalid) { status.textContent = "Each item needs a title, matching class, and due date."; return; }
  const newItems = removeAlreadyAddedCoursework(dedupeDetectedHomework(detectedHomeworkItems));
  const skipped = detectedHomeworkItems.length - newItems.length;
  newItems.forEach((item) => {
    const matchedClass = getImportableClasses().find((course) => course.title === item.course);
    const record = { id: crypto.randomUUID(), title: item.title.trim(), course: item.course, date: item.date, time: item.time, status: "pending", color: matchedClass?.color || item.color, matchSourceKey: matchedClass?.matchSourceKey || item.matchSourceKey, notes: item.notes, priority: false };
    (item.kind === "exam" ? state.data.exams : state.data.homework).push(record);
  });
  const count = newItems.length; detectedHomeworkItems = [];
  document.querySelector("#homework-photo-review").hidden = true; persistAndRender();
  status.textContent = `${count} coursework item${count === 1 ? "" : "s"} added.${skipped ? ` ${skipped} already existed with the same name and date.` : ""}`;
}

function setupExamPhotoImport() {
  const examPanel = elements.examForm?.closest(".panel-card");
  if (!examPanel || document.querySelector("#exam-photo-importer")) return;
  const importer = document.createElement("section");
  importer.id = "exam-photo-importer";
  importer.className = "homework-photo-importer";
  importer.dataset.desktopAccordionLabel = "Import exams and quizzes from Canvas screenshots";
  importer.innerHTML = `<div class="subsection-header"><div><p class="panel-label">Canvas screenshots</p><h3>Import exams &amp; quizzes</h3></div></div><p class="settings-note">Choose Canvas screenshots that show the exam or quiz name, class, and date. Review every result before saving.</p><label class="field"><span>Canvas screenshots</span><input id="exam-photo-files" type="file" accept="image/*" multiple /></label><button class="primary-button" id="read-exam-photos" type="button">Read screenshots</button><p class="settings-note" id="exam-photo-status" role="status"></p><div id="exam-photo-review" hidden><div id="detected-exam-list" class="detected-class-list"></div><button class="primary-button" id="save-detected-exams" type="button">Add reviewed exams</button></div>`;
  examPanel.insertBefore(importer, elements.examForm);
  document.querySelector("#read-exam-photos").addEventListener("click", readExamPhotos);
  document.querySelector("#save-detected-exams").addEventListener("click", saveDetectedExams);
  setupMobileSectionPopup(importer, examPanel, "Import Canvas exams");
}

async function readExamPhotos() {
  const files = Array.from(document.querySelector("#exam-photo-files").files || []);
  const status = document.querySelector("#exam-photo-status");
  if (!files.length) { status.textContent = "Choose at least one Canvas screenshot."; return; }
  const button = document.querySelector("#read-exam-photos"); button.disabled = true; status.textContent = "Reading screenshots…";
  try {
    await loadExternalScript("https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js");
    const found = [];
    for (const file of files) {
      const result = await window.Tesseract.recognize(file, "eng");
      found.push(...parseCanvasHomeworkText(result.data.text).filter((item) => /exam|quiz|test|midterm|final/i.test(item.title)));
    }
    detectedExamItems = dedupeDetectedHomework(found);
    if (!detectedExamItems.length) throw new Error("No dated exams or quizzes were found. Include the title and due date in the screenshot.");
    renderDetectedExams(); document.querySelector("#exam-photo-review").hidden = false;
    status.textContent = `Found ${detectedExamItems.length} exam or quiz item${detectedExamItems.length === 1 ? "" : "s"}.`;
  } catch (error) { status.textContent = error.message || "The screenshots could not be read."; }
  finally { button.disabled = false; }
}

function renderDetectedExams() {
  const list = document.querySelector("#detected-exam-list");
  const classes = getImportableClasses(); list.innerHTML = "";
  detectedExamItems.forEach((item, index) => {
    const card = document.createElement("article"); card.className = "detected-class-card";
    card.innerHTML = `<label class="field"><span>Exam or quiz</span><input data-exam-field="title" value="${escapeHtml(item.title)}"></label><div class="field-row"><label class="field"><span>Class</span><select data-exam-field="course"><option value="">Choose a class</option>${classes.map((course) => `<option value="${escapeHtml(course.title)}"${course.title === item.course ? " selected" : ""}>${escapeHtml(course.title)}</option>`).join("")}</select></label><label class="field"><span>Date</span><input data-exam-field="date" type="date" value="${item.date}"></label><label class="field"><span>Time</span><input data-exam-field="time" type="time" value="${item.time}"></label></div><button class="small-button" type="button">Remove</button>`;
    card.querySelectorAll("[data-exam-field]").forEach((input) => input.addEventListener("input", () => {
      detectedExamItems[index][input.dataset.examField] = input.value;
      if (input.dataset.examField === "course") {
        const match = classes.find((course) => course.title === input.value);
        if (match) {
          detectedExamItems[index].color = match.color;
          detectedExamItems[index].matchSourceKey = match.matchSourceKey;
        }
      }
    }));
    card.querySelector("button").addEventListener("click", () => { detectedExamItems.splice(index, 1); renderDetectedExams(); });
    list.appendChild(card);
  });
}

function saveDetectedExams() {
  const status = document.querySelector("#exam-photo-status");
  if (detectedExamItems.some((item) => !item.title.trim() || !item.course || !item.date)) { status.textContent = "Each item needs a title, class, and date."; return; }
  detectedExamItems.forEach((item) => {
    const matchedClass = getImportableClasses().find((course) => course.title === item.course);
    state.data.exams.push({ id: crypto.randomUUID(), title: item.title.trim(), course: item.course, date: item.date, time: item.time, status: "pending", color: matchedClass?.color || colorForSelectedClass(item.course, "#6d9fd0"), matchSourceKey: matchedClass?.matchSourceKey || item.matchSourceKey, notes: "Imported from a Canvas screenshot." });
  });
  const count = detectedExamItems.length; detectedExamItems = []; document.querySelector("#exam-photo-review").hidden = true; persistAndRender(); status.textContent = `${count} exam or quiz item${count === 1 ? "" : "s"} added.`;
}

function resizeImageForImport(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL("image/jpeg", 0.78));
    };
    image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error(`Could not read ${file.name}.`)); };
    image.src = objectUrl;
  });
}

function setupMobileSectionPopup(section, panel, label) {
  if (!document.body.classList.contains("mobile-preview") && !window.matchMedia("(max-width: 760px), (max-width: 1366px) and (any-pointer: coarse)").matches) return;
  const dialog = document.createElement("dialog"); dialog.className = "mobile-form-dialog";
  const card = document.createElement("div"); card.className = "mobile-form-dialog-card";
  const header = document.createElement("div"); header.className = "mobile-form-dialog-header"; header.innerHTML = `<strong>${label}</strong>`;
  const close = document.createElement("button"); close.type = "button"; close.className = "icon-button"; close.textContent = "×"; close.setAttribute("aria-label", `Close ${label}`); close.addEventListener("click", () => dialog.close());
  header.appendChild(close); card.append(header, section); dialog.appendChild(card); document.body.appendChild(dialog);
  const open = document.createElement("button"); open.type = "button"; open.className = "ghost-button mobile-import-toggle"; open.textContent = label; open.addEventListener("click", () => dialog.showModal()); panel.insertBefore(open, panel.firstChild);
}

function setupClassScheduleImport() {
  const classPanel = elements.classForm?.closest(".panel-card");
  if (!classPanel || document.querySelector("#schedule-import-card")) return;

  const importer = document.createElement("section");
  importer.id = "schedule-import-card";
  importer.className = "schedule-import-card";
  importer.innerHTML = `
    <div class="subsection-header"><div><p class="panel-label">Schedule importer</p><h3>Upload your class schedule</h3></div></div>
    <p class="settings-note">Upload a PDF, photo, or text file. You will review everything before classes are added.</p>
    <label class="field"><span>Academic term</span><select id="academic-term-select"></select></label>
    <div class="schedule-import-primary-fields">
      <label class="field"><span>School name</span><input id="academic-school-name" type="text" placeholder="University or school name" /></label>
      <label class="field"><span>Academic year</span><input id="academic-year" type="text" placeholder="2026-2027" /></label>
      <label class="field"><span>Schedule system</span><select id="academic-term-system"><option value="semester">Semester</option><option value="quarter">Quarter</option><option value="trimester">Trimester</option></select></label>
      <label class="field"><span>Term name</span><input id="academic-term-name" type="text" placeholder="Fall 2026" /></label>
    </div>
    <div class="form-actions"><button class="ghost-button" id="search-school-calendar-manually" type="button">Find calendar manually</button></div>
    <p class="settings-note">Find your school’s academic calendar to look up term dates, finals, and breaks.</p>
    <div class="field-row">
      <label class="field"><span>Term starts</span><input id="semester-start" type="date" required /></label>
      <label class="field"><span>Last day of classes</span><input id="semester-end" type="date" required /></label>
    </div>
    <label class="field"><span>Last day of finals</span><input id="semester-finals-end" type="date" /></label>
    <div class="subsection-header"><div><p class="panel-label">No-class dates</p><h3>Named breaks</h3></div><button class="ghost-button" id="add-academic-break" type="button">Add break</button></div>
    <div id="academic-break-list" class="academic-break-list"></div>
    <label class="field"><span>Schedule files</span><input id="schedule-files" type="file" accept=".pdf,image/*,.txt,.csv,.tsv" multiple /></label>
    <div class="form-actions"><button class="ghost-button" id="save-academic-calendar" type="button">Save school dates</button><button class="primary-button" id="extract-schedule" type="button">Read schedule files</button></div>
    <p class="settings-note" id="schedule-import-status" role="status"></p>
    <div id="schedule-extraction-review" hidden>
      <label class="field"><span>Extracted text — correct anything that was read incorrectly</span><textarea id="schedule-extracted-text" rows="8"></textarea></label>
      <button class="ghost-button" id="detect-schedule-classes" type="button">Find classes in this text</button>
    </div>
    <div id="schedule-class-review" hidden>
      <div class="subsection-header"><div><p class="panel-label">Review</p><h3>Classes found</h3></div></div>
      <div id="detected-class-list" class="detected-class-list"></div>
      <button class="primary-button" id="save-detected-classes" type="button">Add reviewed classes</button>
    </div>`;
  classPanel.insertBefore(importer, elements.classForm);

  document.querySelector("#extract-schedule").addEventListener("click", extractScheduleFiles);
  document.querySelector("#save-academic-calendar").addEventListener("click", saveAcademicCalendar);
  document.querySelector("#add-academic-break").addEventListener("click", () => addAcademicBreakRow());
  document.querySelector("#search-school-calendar-manually").addEventListener("click", searchOfficialSchoolCalendarManually);
  document.querySelector("#detect-schedule-classes").addEventListener("click", detectScheduleClasses);
  document.querySelector("#save-detected-classes").addEventListener("click", saveDetectedClasses);
  document.querySelector("#academic-term-select").addEventListener("change", (event) => {
    syncAcademicCalendarInputs(event.target.value);
    clearScheduleReview();
  });
  syncAcademicCalendarInputs();
  setupMobileImporterPopup(importer, classPanel);
}

function setupMobileImporterPopup(importer, classPanel) {
  if (!document.body.classList.contains("mobile-preview") && !window.matchMedia("(max-width: 760px), (max-width: 1366px) and (any-pointer: coarse)").matches) return;
  const dialog = document.createElement("dialog");
  dialog.className = "mobile-form-dialog schedule-import-dialog";
  const card = document.createElement("div");
  card.className = "mobile-form-dialog-card";
  const header = document.createElement("div");
  header.className = "mobile-form-dialog-header";
  header.innerHTML = "<strong>Import class schedule</strong>";
  const close = document.createElement("button"); close.type = "button"; close.className = "icon-button"; close.textContent = "×"; close.setAttribute("aria-label", "Close schedule importer"); close.addEventListener("click", () => dialog.close());
  header.appendChild(close); card.append(header, importer); dialog.appendChild(card); document.body.appendChild(dialog);
  const open = document.createElement("button"); open.type = "button"; open.className = "ghost-button mobile-import-toggle"; open.textContent = "Import schedule"; open.addEventListener("click", () => dialog.showModal());
  classPanel.insertBefore(open, classPanel.firstChild);
}

function readAcademicCalendarInputs() {
  const start = document.querySelector("#semester-start").value;
  const end = document.querySelector("#semester-end").value;
  const breaks = Array.from(document.querySelectorAll(".academic-break-row")).map((row) => ({ name: row.querySelector('[data-break="name"]').value.trim(), start: row.querySelector('[data-break="start"]').value, end: row.querySelector('[data-break="end"]').value })).filter((range) => range.start && range.end);
  const finalsEnd = document.querySelector("#semester-finals-end").value;
  const selectedId = document.querySelector("#academic-term-select").value;
  const selected = UniPlanTerms.savedTerms(state.data.settings).find((term) => term.id === selectedId);
  const disjoint = selected && (end < selected.start || start > (selected.finalsEnd || selected.end));
  const id = selected && !disjoint ? selectedId : crypto.randomUUID();
  return { id, schoolName: document.querySelector("#academic-school-name").value.trim(), academicYear: document.querySelector("#academic-year").value.trim(), termSystem: document.querySelector("#academic-term-system").value, termName: document.querySelector("#academic-term-name").value.trim(), start, end, finalsEnd, breaks };
}

function validateAcademicCalendar(calendar) {
  const { start, end, finalsEnd } = calendar;
  if (!start || !end || end < start || (finalsEnd && finalsEnd < end)) {
    return "Enter class dates in order and a finals end date on or after the last day of classes.";
  }
  if (calendar.breaks.some((range) => !range.name || range.end < range.start)) {
    return "Each break needs a name and a valid start and end date.";
  }
  const overlap = UniPlanTerms.savedTerms(state.data.settings).some((term) =>
    term.id !== calendar.id && start <= (term.finalsEnd || term.end) && term.start <= (finalsEnd || end));
  return overlap ? "These dates overlap an existing term. Choose that term to edit its dates." : "";
}

function saveAcademicCalendar() {
  const calendar = readAcademicCalendarInputs();
  const status = document.querySelector("#schedule-import-status");
  const error = validateAcademicCalendar(calendar);
  if (error) {
    status.textContent = error;
    return;
  }
  state.data.settings = UniPlanTerms.saveTerm(state.data.settings, calendar);
  syncAcademicCalendarInputs(calendar.id);
  persistAndRender();
  status.textContent = "School dates saved.";
}

function isActiveClassDate(date) {
  return UniPlanTerms.allowsClassDate(state.data.settings, date);
}

function syncAcademicCalendarInputs(termId) {
  const terms = UniPlanTerms.savedTerms(state.data.settings);
  const current = state.data.settings.academicCalendar || {};
  const selected = termId ?? current.id ?? terms[0]?.id ?? "";
  const calendar = terms.find((term) => term.id === selected) || {
    schoolName: current.schoolName, academicYear: current.academicYear, termSystem: current.termSystem,
  };
  const picker = document.querySelector("#academic-term-select");
  picker.dataset.calendar = JSON.stringify([current, terms]);
  picker.replaceChildren();
  for (const term of terms) {
    picker.add(new Option(term.termName || term.start, term.id));
  }
  picker.add(new Option("Add a term", ""));
  picker.value = selected;
  document.querySelector("#semester-finals-end").value = calendar.finalsEnd || "";
  document.querySelector("#semester-start").value = calendar.start || "";
  document.querySelector("#semester-end").value = calendar.end || "";
  document.querySelector("#academic-school-name").value = calendar.schoolName || "";
  document.querySelector("#academic-year").value = calendar.academicYear || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;
  document.querySelector("#academic-term-system").value = calendar.termSystem || "semester";
  document.querySelector("#academic-term-name").value = calendar.termName || "";
  const list = document.querySelector("#academic-break-list"); list.innerHTML = "";
  (calendar.breaks || []).forEach(addAcademicBreakRow);
  if (!(calendar.breaks || []).length) addAcademicBreakRow();
}

function addAcademicBreakRow(range = {}) {
  const list = document.querySelector("#academic-break-list");
  const row = document.createElement("div"); row.className = "academic-break-row";
  row.innerHTML = `<label class="field"><span>Break name</span><input data-break="name" value="${escapeHtml(range.name || "")}" placeholder="Winter break" /></label><label class="field"><span>Starts</span><input data-break="start" type="date" value="${range.start || ""}" /></label><label class="field"><span>Ends</span><input data-break="end" type="date" value="${range.end || ""}" /></label><button class="small-button" type="button">Delete</button>`;
  row.querySelector("button").addEventListener("click", () => row.remove()); list.appendChild(row);
}

function searchOfficialSchoolCalendarManually() {
  const school = document.querySelector("#academic-school-name").value.trim();
  const academicYear = document.querySelector("#academic-year").value.trim();
  const term = document.querySelector("#academic-term-name").value.trim();
  const status = document.querySelector("#schedule-import-status");
  if (!school || !academicYear) {
    status.textContent = "Enter your school name and academic year first.";
    return;
  }
  const query = [school, academicYear, term, "official academic calendar term dates breaks"].filter(Boolean).join(" ");
  const searchWindow = window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank");
  if (!searchWindow) {
    status.textContent = "Your browser blocked the search tab. Allow pop-ups for this site and try again.";
    return;
  }
  searchWindow.opener = null;
  status.textContent = "Official-calendar search opened. Use your school’s calendar to enter term dates, the last day of finals, and breaks. Then select Save school dates.";
}

async function extractScheduleFiles() {
  const files = Array.from(document.querySelector("#schedule-files").files || []);
  const status = document.querySelector("#schedule-import-status");
  if (!files.length) { status.textContent = "Choose at least one schedule file."; return; }
  status.textContent = "Reading your schedule…";
  try {
    const parts = [];
    for (const file of files) parts.push(await extractTextFromScheduleFile(file));
    document.querySelector("#schedule-extracted-text").value = parts.filter(Boolean).join("\n\n");
    document.querySelector("#schedule-extraction-review").hidden = false;
    status.textContent = "Schedule read. Review the extracted text, then find classes.";
  } catch (error) {
    status.textContent = error.message || "The schedule could not be read.";
  }
}

async function extractTextFromScheduleFile(file) {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    await loadExternalScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
    const pdfjs = window.pdfjsLib;
    if (!pdfjs) throw new Error("PDF reader did not load. Try a photo or text file.");
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const content = await (await pdf.getPage(pageNumber)).getTextContent();
      pages.push(pdfTextItemsToLines(content.items));
    }
    return pages.join("\n");
  }
  if (file.type.startsWith("image/")) {
    await loadExternalScript("https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js");
    if (!window.Tesseract) throw new Error("Photo reader did not load. Try a PDF or text file.");
    const result = await window.Tesseract.recognize(file, "eng");
    return result.data.text;
  }
  return file.text();
}

function pdfTextItemsToLines(items) {
  const lines = [];
  items.filter((item) => item.str?.trim()).forEach((item) => {
    const x = Number(item.transform?.[4] || 0);
    const y = Number(item.transform?.[5] || 0);
    let line = lines.find((candidate) => Math.abs(candidate.y - y) < 2.5);
    if (!line) { line = { y, parts: [] }; lines.push(line); }
    line.parts.push({ x, text: item.str.trim() });
  });
  return lines.sort((a, b) => b.y - a.y).map((line) => line.parts.sort((a, b) => a.x - b.x).map((part) => part.text).join(" ")).join("\n");
}

function detectScheduleClasses() {
  const text = document.querySelector("#schedule-extracted-text").value.trim();
  const status = document.querySelector("#schedule-import-status");
  if (!text) { status.textContent = "There is no schedule text to review."; return; }
  detectedScheduleClasses = parseClassScheduleText(text);
  if (!detectedScheduleClasses.length) {
    detectedScheduleClasses = [{ title: "", days: [], start: "", end: "", location: "", color: classColorForIndex(0) }];
    status.textContent = "No complete class rows were detected. Add or correct a class below.";
  } else {
    status.textContent = `Found ${detectedScheduleClasses.length} class${detectedScheduleClasses.length === 1 ? "" : "es"}. Review before adding.`;
  }
  renderDetectedClasses();
  document.querySelector("#schedule-class-review").hidden = false;
}

function parseClassScheduleText(text) {
  const weeklyTable = parseWeeklyScheduleTable(text);
  if (weeklyTable.length) return applyConsistentImportedClassColors(weeklyTable);
  const dayPattern = "(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?|MWF|TR|TTh|MW|WF)";
  const timePattern = "(\\d{1,2}(?::\\d{2})?\\s*(?:AM|PM)?)";
  const detected = text.split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line, index) => {
    const daysMatch = line.match(new RegExp(`\\b(${dayPattern}(?:[\\s,\\/&-]+${dayPattern})*)\\b`, "i"));
    const times = [...line.matchAll(new RegExp(timePattern, "gi"))].map((match) => normalizeImportedTime(match[1])).filter(Boolean);
    if (!daysMatch || times.length < 1) return null;
    const title = line.slice(0, daysMatch.index).replace(/[|,;:-]+$/, "").trim() || `Class ${index + 1}`;
    const remainder = line.slice((daysMatch.index || 0) + daysMatch[0].length).replace(new RegExp(timePattern, "gi"), "").replace(/^[\s|,;:-]+/, "").trim();
    return { title, days: parseImportedDays(daysMatch[0]), start: times[0], end: times[1] || offsetTime(times[0], 60), location: remainder, color: classColorForIndex(index) };
  }).filter(Boolean);
  return applyConsistentImportedClassColors(detected);
}

function parseWeeklyScheduleTable(text) {
  const dayMap = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
  let currentDay = null;
  const occurrences = [];
  text.split(/\n+/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean).forEach((line) => {
    const dayHeader = line.match(/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)(?:\s+[A-Z][a-z]+)?(?:\s+\d{1,2})?$/i);
    if (dayHeader) { currentDay = dayMap[dayHeader[1].toLowerCase()]; return; }
    if (currentDay === null) return;
    const row = line.match(/^(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\s+(.+)$/i);
    if (!row) return;
    const statusMatch = row[2].match(/\s+Status:\s*(\w+)/i);
    const status = (statusMatch?.[1] || "enrolled").toLowerCase();
    if (!["enrolled", "active", "registered"].includes(status)) return;
    const withoutStatus = row[2].replace(/\s+Status:\s*\w+.*$/i, "").trim();
    const roomSplit = withoutStatus.match(/^(.+?)\s+Room:\s*(.+)$/i);
    const title = (roomSplit?.[1] || withoutStatus).trim();
    const location = (roomSplit?.[2] || "").trim();
    const start = normalizeImportedTime(row[1]);
    if (start && title) occurrences.push({ title, day: currentDay, start, end: offsetTime(start, 60), location });
  });
  const grouped = new Map();
  occurrences.forEach((item) => {
    const key = `${item.title.toLowerCase()}|${item.start}|${item.location.toLowerCase()}`;
    if (!grouped.has(key)) grouped.set(key, { title: item.title, days: [], start: item.start, end: item.end, location: item.location });
    grouped.get(key).days.push(item.day);
  });
  return Array.from(grouped.values()).map((item) => ({ ...item, days: [...new Set(item.days)].sort() }));
}

function applyConsistentImportedClassColors(items) {
  const colors = new Map();
  return items.map((item) => {
    const courseMatch = item.title.match(/^([A-Z]{2,}(?:\s+[A-Z])?\s*\d+[A-Z]?)/i);
    const key = (courseMatch?.[1] || item.title).replace(/\s+/g, " ").trim().toLowerCase();
    if (!colors.has(key)) colors.set(key, classColorForIndex(colors.size));
    return { ...item, color: colors.get(key) };
  });
}

function parseImportedDays(value) {
  const compact = value.replace(/\s+/g, "").toLowerCase();
  if (compact === "mwf") return [1, 3, 5];
  if (["tr", "tth"].includes(compact)) return [2, 4];
  if (compact === "mw") return [1, 3];
  if (compact === "wf") return [3, 5];
  const map = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
  return [...new Set(value.toLowerCase().split(/[\s,\/&-]+/).map((part) => map[part]).filter((day) => day !== undefined))];
}

function normalizeImportedTime(value) {
  const match = value.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return "";
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  if (match[3]?.toLowerCase() === "pm" && hour < 12) hour += 12;
  if (match[3]?.toLowerCase() === "am" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return "";
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function offsetTime(value, minutes) {
  const [hour, minute] = value.split(":").map(Number);
  const total = hour * 60 + minute + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function classColorForIndex(index) {
  return ["#7eaed6", "#3f8091", "#9b78c6", "#d08a65", "#6f9d72", "#b58b3f", "#667fc4", "#b36f8d"][index % 8];
}

function renderDetectedClasses() {
  const list = document.querySelector("#detected-class-list");
  list.innerHTML = "";
  detectedScheduleClasses.forEach((item, index) => {
    const row = document.createElement("article");
    row.className = "detected-class-card";
    row.innerHTML = `
      <label class="field"><span>Class name</span><input data-import-field="title" value="${escapeHtml(item.title)}" /></label>
      <div class="field-row"><label class="field"><span>Days (Mon, Wed, Fri)</span><input data-import-field="days" value="${escapeHtml(item.days.map((day) => WEEKDAYS[day]).join(", "))}" /></label><label class="field"><span>Location</span><input data-import-field="location" value="${escapeHtml(item.location)}" /></label></div>
      <div class="field-row"><label class="field"><span>Start</span><input data-import-field="start" type="time" value="${item.start}" /></label><label class="field"><span>End</span><input data-import-field="end" type="time" value="${item.end}" /></label><label class="field color-field"><span>Color</span><input data-import-field="color" type="color" value="${item.color}" /></label></div>
      <button class="small-button" type="button" data-remove-import="${index}">Remove</button>`;
    row.querySelectorAll("[data-import-field]").forEach((input) => input.addEventListener("input", () => {
      const field = input.dataset.importField;
      detectedScheduleClasses[index][field] = field === "days" ? parseImportedDays(input.value) : input.value;
    }));
    row.querySelector("[data-remove-import]").addEventListener("click", () => { detectedScheduleClasses.splice(index, 1); renderDetectedClasses(); });
    list.appendChild(row);
  });
  const add = document.createElement("button");
  add.type = "button"; add.className = "ghost-button"; add.textContent = "Add another class";
  add.addEventListener("click", () => { detectedScheduleClasses.push({ title: "", days: [], start: "", end: "", location: "", color: classColorForIndex(detectedScheduleClasses.length) }); renderDetectedClasses(); });
  list.appendChild(add);
}

function clearScheduleReview() {
  detectedScheduleClasses = [];
  document.querySelector("#schedule-extraction-review").hidden = true;
  document.querySelector("#schedule-class-review").hidden = true;
}

function saveDetectedClasses() {
  const calendar = readAcademicCalendarInputs();
  const error = validateAcademicCalendar(calendar);
  const status = document.querySelector("#schedule-import-status");
  if (error) {
    status.textContent = error;
    return;
  }
  const invalid = detectedScheduleClasses.find((item) => !item.title.trim() || !item.days.length || !item.start || !item.end || item.end <= item.start);
  if (invalid) {
    document.querySelector("#schedule-import-status").textContent = "Every class needs a name, at least one weekday, a start time, and an end time.";
    return;
  }
  const meetings = new Set(state.data.schedule.filter((item) => item.type === "class").map(UniPlanTerms.meetingKey));
  const courses = getImportableClasses();
  let added = 0;
  let skipped = 0;
  detectedScheduleClasses.forEach((item) => {
    const color = courses.find((course) => course.key === importedCourseKey(item.title))?.color || item.color;
    const seriesId = crypto.randomUUID();
    let date = new Date(`${calendar.start}T12:00:00`);
    const end = new Date(`${calendar.end}T12:00:00`);
    while (date <= end) {
      const dateString = isoDate(date);
      if (item.days.includes(date.getDay()) && UniPlanTerms.isClassDay(calendar, dateString)) {
        const meeting = { type: "class", title: item.title.trim(), date: dateString, start: item.start, end: item.end };
        const key = UniPlanTerms.meetingKey(meeting);
        if (meetings.has(key)) skipped++;
        else {
          meetings.add(key);
          state.data.schedule.push({ ...meeting, id: crypto.randomUUID(), location: item.location.trim(), color, notes: "Imported from uploaded class schedule.", status: "pending", repeatMode: "weekly", repeatUntil: calendar.end, repeatDays: [...item.days], repeatForever: false, seriesId });
          added++;
        }
      }
      date.setDate(date.getDate() + 1);
    }
  });
  state.data.settings = UniPlanTerms.saveTerm(state.data.settings, calendar);
  syncAcademicCalendarInputs(calendar.id);
  detectedScheduleClasses = [];
  document.querySelector("#schedule-class-review").hidden = true;
  persistAndRender();
  status.textContent = `${added} meetings added. ${skipped} duplicates skipped.`;
}

function loadExternalScript(src, isModule = false) {
  if (document.querySelector(`script[data-schedule-reader="${src}"]`)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.dataset.scheduleReader = src;
    if (isModule) script.type = "module";
    script.onload = resolve;
    script.onerror = () => reject(new Error("The file reader could not load. Check your connection."));
    document.head.appendChild(script);
  });
}

function openMobileAddForm(tabId) {
  const formIds = {
    classes: "class-form",
    events: "event-form",
    homework: "homework-form",
    exams: "exam-form",
    reminders: "reminder-form",
  };
  const form = document.querySelector(`#${formIds[tabId] || ""}`);
  const desktopDropdown = form?.closest("details.desktop-add-accordion");
  if (desktopDropdown) {
    desktopDropdown.open = true;
    window.setTimeout(() => {
      desktopDropdown.scrollIntoView({ behavior: "smooth", block: "start" });
      getPrimaryFieldForTab(tabId)?.focus({ preventScroll: true });
    }, 0);
    return;
  }
  setMobileAddFormState(tabId, true);
}

function setMobileAddFormState(tabId, isOpen) {
  const formIds = {
    classes: "class-form",
    events: "event-form",
    homework: "homework-form",
    exams: "exam-form",
    reminders: "reminder-form",
  };
  const labels = {
    classes: "class",
    events: "event",
    homework: "homework",
    exams: "exam",
    reminders: "reminder",
  };
  const form = document.querySelector(`#${formIds[tabId] || ""}`);
  const toggle = document.querySelector(`[data-add-form="${tabId}"]`);
  const dialog = document.querySelector(`[data-form-dialog="${tabId}"]`);

  if (!form || !toggle) {
    return;
  }

  if (isOpen && dialog && !dialog.open) dialog.showModal();
  if (!isOpen && dialog?.open) dialog.close();
  toggle.setAttribute("aria-expanded", String(isOpen));
  toggle.textContent = `Add ${labels[tabId]}`;
}

async function handlePasswordRecovery(event) {
  event.preventDefault();
  const status = document.querySelector("#recovery-status");
  const button = document.querySelector("#recovery-submit");
  if (!supabaseClient) { status.textContent = "Password reset is unavailable. Please try again later."; return; }
  button.disabled = true;
  try {
    if (passwordRecoveryMode === "reset") {
      if (!recoverySessionReady) throw new Error("This reset link is invalid or expired. Go back to log in and request a new link.");
      const password = document.querySelector("#recovery-password").value;
      if (password.trim().length < 6) throw new Error("Password needs at least 6 characters.");
      if (password !== document.querySelector("#recovery-confirm").value) throw new Error("Passwords do not match.");
      const { error } = await supabaseClient.auth.updateUser({ password });
      if (error) throw error;
      await supabaseClient.auth.signOut();
      passwordRecoveryMode = "";
      recoverySessionReady = false;
      document.querySelector("#password-recovery-form").reset();
      elements.loginPassword.value = "";
      history.replaceState(null, "", window.location.pathname);
      setAuthMode("login");
      elements.loginStatus.textContent = "Password updated. Log in with your new password.";
    } else {
      const email = document.querySelector("#recovery-email").value.trim();
      if (!isValidEmail(email)) throw new Error("Enter a valid email address.");
      const redirect = new URL(window.location.pathname, window.location.origin);
      redirect.searchParams.set("password-reset", "1");
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: redirect.href });
      if (error) throw error;
      status.textContent = "If an account exists for this email, you’ll receive a reset link. Check your inbox and spam folder.";
    }
  } catch (error) {
    status.textContent = error.message || "Could not reset your password. Please try again.";
  } finally {
    button.disabled = false;
  }
}

async function handleLoginSubmit() {
  const email = elements.loginEmail.value.trim().toLowerCase();
  const password = elements.loginPassword.value;

  elements.loginStatus.textContent = "";

  if (!isValidEmail(email)) {
    elements.loginStatus.textContent = "Enter a valid email address.";
    elements.loginEmail.focus();
    return;
  }

  if (password.trim().length < 6) {
    elements.loginStatus.textContent = "Password needs at least 6 characters.";
    elements.loginPassword.focus();
    return;
  }

  if (authMode === "signup") {
    pendingFirstLogin = { email, password };
    elements.loginForm.hidden = true;
    elements.profileSetupForm.hidden = false;
    elements.authTitle.textContent = "Finish your profile";
    elements.setupName.value = getSettings().name;
    elements.setupPhone.value = getSettings().phone;
    elements.setupName.focus();
    return;
  }

  if (!supabaseClient) {
    elements.loginStatus.textContent =
      supabaseSetupMessage || "Supabase is not connected. Check the site scripts and config.";
    setAuthMode("login", { keepStatus: true });
    return;
  }

  try { await loginWithSupabase(email, password); } catch(error) { elements.loginStatus.textContent=error.message; updateAuthView(); }
}

async function finishFirstLoginSetup() {
  const fullName = elements.setupName.value.trim();
  const phone = elements.setupPhone.value.trim();

  elements.setupStatus.textContent = "";

  if (!pendingFirstLogin) {
    elements.setupStatus.textContent = "Start with your email and password first.";
    elements.loginForm.hidden = false;
    elements.profileSetupForm.hidden = true;
    elements.loginEmail.focus();
    return;
  }

  if (!fullName) {
    elements.setupStatus.textContent = "Enter your full name.";
    elements.setupName.focus();
    return;
  }

  if (!phone) {
    elements.setupStatus.textContent = "Enter your phone number.";
    elements.setupPhone.focus();
    return;
  }

  if (!supabaseClient) {
    elements.setupStatus.textContent =
      supabaseSetupMessage || "Supabase is not connected. Check the site scripts and config.";
    return;
  }

  const canvasSetup = {
    school: document.querySelector("#setup-school").value.trim(),
    url: document.querySelector("#setup-canvas-url").value.trim(),
    feed: document.querySelector("#setup-canvas-feed").value.trim(),
  };
  if (canvasSetup.url && !normalizeCanvasShortcutUrl(canvasSetup.url)) {
    elements.setupStatus.textContent = "Enter a secure Canvas website link beginning with https://.";
    return;
  }
  if (canvasSetup.feed && !isCanvasFeedUrl(canvasSetup.feed)) {
    elements.setupStatus.textContent = "Enter a private Canvas calendar feed ending in .ics, or leave it blank to set up later.";
    return;
  }
  await signUpWithSupabase(fullName, phone, canvasSetup);
}

async function logout() {
  await window.UniPlanPush?.disableOnLogout();
  if(cloudSaveTimer){clearTimeout(cloudSaveTimer);cloudSaveTimer=null;}
  if(realtimeChannel){supabaseClient?.removeChannel(realtimeChannel);realtimeChannel=null;}
  v2CloudBaseline=null;
  state.data=seedData();
  localStorage.removeItem(STORAGE_KEY);
  authState.isAuthenticated = false;
  renderV2Study();
  authState.userId = "";
  pendingFirstLogin = null;
  if (supabaseClient) {
    await supabaseClient.auth.signOut();
  }
  localStorage.removeItem(SESSION_KEY);
  elements.loginPassword.value = "";
  elements.loginStatus.textContent = "Logged out.";
  updateAuthView();
}

function setAuthMode(mode, options = {}) {
  if (!["login", "signup"].includes(mode)) {
    return;
  }

  passwordRecoveryMode = "";
  authMode = mode;
  pendingFirstLogin = null;
  elements.loginForm.hidden = false;
  elements.profileSetupForm.hidden = true;

  if (!options.keepStatus) {
    elements.loginStatus.textContent = "";
    elements.setupStatus.textContent = "";
  }

  updateAuthView();
}

function updateAuthView() {
  window.UniPlanPush?.render();
  window.UniPlanConnector?.refresh();
  window.UniPlanPet?.refresh();
  document.body.classList.toggle("is-authenticated", authState.isAuthenticated && !passwordRecoveryMode);
  document.querySelector("#password-recovery-form").hidden = !passwordRecoveryMode;
  document.querySelector(".auth-mode-switch").hidden = Boolean(passwordRecoveryMode);
  document.querySelector("#forgot-password").hidden = authMode !== "login";
  if (passwordRecoveryMode) {
    const resetting = passwordRecoveryMode === "reset";
    elements.loginForm.hidden = true;
    elements.profileSetupForm.hidden = true;
    elements.authTitle.textContent = resetting ? "Choose a new password" : "Reset your password";
    document.querySelector("#recovery-help").textContent = resetting ? "Enter and confirm your new password." : "Enter your email and we’ll send you a password reset link.";
    document.querySelector("#recovery-email-field").hidden = resetting;
    document.querySelector("#recovery-email").disabled = resetting;
    for (const id of ["password", "confirm"]) {
      document.querySelector(`#recovery-${id}-field`).hidden = !resetting;
      document.querySelector(`#recovery-${id}`).disabled = !resetting;
      document.querySelector(`#recovery-${id}`).required = resetting;
    }
    document.querySelector("#recovery-submit").textContent = resetting ? "Save new password" : "Send reset link";
    return;
  }

  if (authState.isAuthenticated) {
    window.setTimeout(() => showWhatsNew(), 150);
    return;
  }

  elements.loginForm.hidden = false;
  elements.profileSetupForm.hidden = true;
  elements.authTitle.textContent = authMode === "login" ? "Welcome back" : "Create your login";
  elements.loginSubmit.textContent = authMode === "login" ? "Log in" : "Continue";
  elements.authModeButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.authMode === authMode);
    button.setAttribute("aria-pressed", String(button.dataset.authMode === authMode));
  });

  if (authMode === "login" && authState.profile) {
    elements.loginEmail.value = authState.profile.email;
  } else if (!elements.loginEmail.value) {
    elements.loginEmail.value = getSettings().email;
  }

  elements.loginPassword.setAttribute(
    "autocomplete",
    authMode === "login" ? "current-password" : "new-password",
  );
  elements.loginEmail.focus();
}

function getWhatsNewStorageKey() {
  const accountKey = authState.userId || authState.profile?.email || "local";
  return `${WHATS_NEW_STORAGE_PREFIX}:${accountKey}`;
}

function hasSeenWhatsNew() {
  return localStorage.getItem(getWhatsNewStorageKey()) === WHATS_NEW_VERSION;
}

function markWhatsNewSeen() {
  if (!authState.isAuthenticated) return;
  localStorage.setItem(getWhatsNewStorageKey(), WHATS_NEW_VERSION);
}

function showWhatsNew(force = false) {
  if (!authState.isAuthenticated || !elements.whatsNewDialog) return false;
  if (!force && hasSeenWhatsNew()) return false;
  if (!elements.whatsNewDialog.open) elements.whatsNewDialog.showModal();
  return true;
}

function createSupabaseClient() {
  const config = window.DAILY_PLANNER_SUPABASE || {};
  const hasConfig =
    typeof config.url === "string" &&
    typeof config.anonKey === "string" &&
    config.url.startsWith("https://") &&
    !config.url.includes("PASTE_") &&
    !config.anonKey.includes("PASTE_");

  if (!hasConfig) {
    supabaseSetupMessage = "Supabase config is missing on this deployed site.";
    return null;
  }

  if (!window.supabase?.createClient) {
    supabaseSetupMessage = "Supabase library did not load. Check the deployed script/CDN.";
    return null;
  }

  return window.supabase.createClient(config.url, config.anonKey);
}

async function restoreSupabaseSession() {
  if (!supabaseClient) {
    return;
  }

  const { data, error } = await supabaseClient.auth.getSession();
  if (error || !data.session?.user) {
    return;
  }

  if (passwordRecoveryMode === "reset") {
    recoverySessionReady = true;
    updateAuthView();
    return;
  }
  await applySupabaseUser(data.session.user);
}

async function getValidAccessToken() {
  if (!supabaseClient) return "";
  let { data } = await supabaseClient.auth.getSession();
  const expiresSoon = !data.session?.expires_at || data.session.expires_at * 1000 < Date.now() + 60000;
  if (expiresSoon) {
    const refreshed = await supabaseClient.auth.refreshSession();
    data = refreshed.data;
  }
  return data.session?.access_token || "";
}

async function loginWithSupabase(email, password) {
  elements.loginSubmit.disabled = true;
  elements.loginStatus.textContent = "Logging in...";

  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  elements.loginSubmit.disabled = false;

  if (error || !data.user) {
    elements.loginStatus.textContent = error?.message || "Login failed.";
    return;
  }

  await applySupabaseUser(data.user);
  saveLoginSession();
  elements.loginStatus.textContent = "";
  renderSettings("Logged in.");
  updateAuthView();
}

async function signUpWithSupabase(fullName, phone, canvasSetup) {
  const selectedPet = window.UniPlanPet.signupChoice();
  elements.setupStatus.textContent = "Creating account...";

  const { data, error } = await supabaseClient.auth.signUp({
    email: pendingFirstLogin.email,
    password: pendingFirstLogin.password,
    options: {
      data: {
        name: fullName,
        phone,
        pet: selectedPet,
        canvasShortcut: { school: canvasSetup.school, url: canvasSetup.url },
      },
    },
  });

  if (error || !data.user) {
    elements.setupStatus.textContent = error?.message || "Sign up failed.";
    return;
  }

  localStorage.setItem(`uniplan-canvas-setup:${data.user.id}`, JSON.stringify(canvasSetup));
  state.data.settings.pet = selectedPet;
  state.data.settings.canvasShortcut = { school: canvasSetup.school, url: canvasSetup.url };
  state.data.settings.canvasFeedUrl = canvasSetup.feed;
  authState.profile = {
    email: data.user.email || pendingFirstLogin.email,
    name: fullName,
    phone,
    createdAt: data.user.created_at || new Date().toISOString(),
  };
  authState.userId = data.user.id;
  authState.isAuthenticated = Boolean(data.session);
  pendingFirstLogin = null;
  authMode = "login";
  syncSettingsFromAuthProfile();

  if (!data.session) {
    elements.loginForm.hidden = false;
    elements.profileSetupForm.hidden = true;
    elements.loginStatus.textContent = "Check your email to confirm your account, then log in.";
    updateAuthView();
    return;
  }

  await saveDataToSupabase();
  saveLoginSession();
  renderSettings("Profile details were added from login.");
  updateAuthView();
}

async function applySupabaseUser(user) {
  authState.userId = user.id;
  authState.profile = {
    email: user.email || "",
    name: user.user_metadata?.name || "",
    phone: user.user_metadata?.phone || "",
    createdAt: user.created_at || "",
  };
  authState.isAuthenticated = true;
  authMode = "login";

  const cloudData = await loadDataFromSupabase(user.id);
  if (cloudData) {
    state.data = cloudData;
  } else {
    state.data = seedData();
    state.data.settings.pet = window.UniPlanPet.normalize(user.user_metadata?.pet);
    syncSettingsFromAuthProfile();
    const shortcut = user.user_metadata?.canvasShortcut;
    if (shortcut) state.data.settings.canvasShortcut = { school: typeof shortcut.school === "string" ? shortcut.school : "", url: normalizeCanvasShortcutUrl(shortcut.url) };
  }
  try {
    const pending = JSON.parse(localStorage.getItem('uniplan-study-pending:' + user.id));
    if (pending?.plans && pending?.base) {
      state.data.studyPlans = UniPlanMerge.merge(pending.base, pending.plans, state.data.studyPlans || {});
    }
  } catch { /* Ignore invalid local study drafts. */ }
  const pendingCanvas = localStorage.getItem(`uniplan-canvas-setup:${user.id}`);
  if (pendingCanvas) {
    try {
      const setup = JSON.parse(pendingCanvas);
      if (!state.data.settings.canvasFeedUrl && isCanvasFeedUrl(setup.feed)) state.data.settings.canvasFeedUrl = setup.feed;
      if (!state.data.settings.canvasShortcut.url) state.data.settings.canvasShortcut = { school: setup.school || "", url: normalizeCanvasShortcutUrl(setup.url) };
    } catch { /* Ignore invalid pending setup data. */ }
  }
  if (!cloudData || pendingCanvas) await saveDataToSupabase();
  else if (hasPendingStudySync()) scheduleCloudSave();

  syncSettingsFromAuthProfile();
  saveDataLocally();
  lastCloudSyncMessage = `Cloud sync active for ${authState.profile.email}.`;
  subscribeToPlannerChanges();
  loadV2CanvasPreference();
}

function subscribeToPlannerChanges() {
  if (!supabaseClient || !authState.userId) return;
  if (realtimeChannel) supabaseClient.removeChannel(realtimeChannel);
  realtimeChannel = supabaseClient
    .channel(`planner-${authState.userId}`)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: SUPABASE_TABLE, filter: `user_id=eq.${authState.userId}` }, (payload) => {
      if (cloudSaveTimer || v2SavePromise || hasPendingStudySync() || Date.now() - lastLocalSaveAt < 1500 || !payload.new?.data) return;
      v2CloudBaseline = structuredClone(payload.new.data);
      state.data = normalizePlannerData(payload.new.data);
      saveDataLocally();
      lastCloudSyncMessage = "Updated instantly from another device.";
      render();
    })
    .subscribe();
}

async function loadDataFromSupabase(userId, accept = () => true) {
  const { data, error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .select("profile,data")
    .eq("user_id", userId)
    .maybeSingle();

  if (!accept()) return null;

  if (error) {
    console.error("Failed to load Supabase planner data", error);
    lastCloudSyncMessage = "Cloud sync could not load. Please try signing in again.";
    authState.isAuthenticated = false;
  renderV2Study();
    throw new Error(lastCloudSyncMessage);
  }

  if (!data?.data) {
    v2CloudBaseline = null;
    return null;
  }

  if (data.profile) {
    authState.profile = {
      ...authState.profile,
      ...normalizeCloudProfile(data.profile),
    };
  }

  v2CloudBaseline = structuredClone(data.data);
  return normalizePlannerData(data.data);
}

async function saveDataToSupabase() {
  if (!supabaseClient || !authState.userId) throw new Error("Sign in before saving your planner.");
  if (v2SavePromise) { await v2SavePromise; return saveDataToSupabase(); }
  v2SavePromise = (async () => {
    const userId=authState.userId;
    const snapshot=structuredClone(state.data),baseline=structuredClone(v2CloudBaseline);
    for(let attempt=0;attempt<3;attempt++) {
      const {data:row,error:readError}=await supabaseClient.from(SUPABASE_TABLE).select('data,updated_at').eq('user_id',userId).maybeSingle();
      if(readError)throw readError;
      if(authState.userId!==userId)throw new Error('Your account changed before saving. Please reload.');
      const merged=row?UniPlanMerge.merge(baseline||row.data,snapshot,row.data):snapshot;
      const payload={profile:{email:authState.profile?.email||getSettings().email,name:authState.profile?.name||getSettings().name,phone:authState.profile?.phone||getSettings().phone},data:merged,updated_at:new Date().toISOString()};
      let response;
      if(row)response=await supabaseClient.from(SUPABASE_TABLE).update(payload).eq('user_id',userId).eq('updated_at',row.updated_at).select('updated_at');
      else response=await supabaseClient.from(SUPABASE_TABLE).insert({user_id:userId,...payload}).select('updated_at');
      if(response.error){if(response.error.code==='23505')continue;throw response.error}
      if(!response.data?.length)continue;
      v2CloudBaseline=structuredClone(merged);
      state.data=normalizePlannerData(UniPlanMerge.merge(snapshot,state.data,merged));
      saveDataLocally();lastLocalSaveAt=Date.now();
      localStorage.removeItem(`uniplan-canvas-setup:${userId}`);
      lastCloudSyncMessage=`Cloud synced ${new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}.`;
      renderV2Sync();return;
    }
    throw new Error('Your planner changed on another device. Try syncing again.');
  })();
  try { await v2SavePromise; }
  catch(error){lastCloudSyncMessage='Changes are on this device; cloud save needs a retry.';elements.settingsStatus.textContent=lastCloudSyncMessage;renderV2Sync();throw error;}
  finally {v2SavePromise=null;}
}

function hasPendingStudySync() {
  return JSON.stringify(state.data?.studyPlans || {}) !== JSON.stringify(v2CloudBaseline?.studyPlans || {});
}

async function syncNow() {
  if (syncInProgress) {
    return;
  }

  if (!supabaseClient) {
    renderSettings("Supabase is not connected. Add the URL and anon key in js/config.js.");
    return;
  }

  if (!authState.isAuthenticated || !authState.userId) {
    renderSettings("Log in before syncing.");
    return;
  }

  syncInProgress = true;
  const hadPendingLocalChanges = Boolean(cloudSaveTimer || v2SavePromise || hasPendingStudySync());
  if (cloudSaveTimer) {
    window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  setSyncButtonsDisabled(true);
  elements.settingsStatus.textContent = "Syncing...";
  if (hadPendingLocalChanges) await saveDataToSupabase();
  const userId = authState.userId;
  const baseline = v2CloudBaseline;
  const cloudData = await loadDataFromSupabase(userId, () =>
    authState.userId === userId && v2CloudBaseline === baseline &&
    !cloudSaveTimer && !v2SavePromise && !hasPendingStudySync());
  if (cloudData) {
    state.data = cloudData;
    syncSettingsFromAuthProfile();
    saveDataLocally();
  }

  setSyncButtonsDisabled(false);
  syncInProgress = false;
  render();
  renderSettings(lastCloudSyncMessage || "Cloud changes loaded.");
}

function setSyncButtonsDisabled(isDisabled) {
  elements.syncNow.disabled = isDisabled;
  if (elements.topbarSync) {
    elements.topbarSync.disabled = isDisabled;
  }
}

function scheduleAutomaticSync() {
  if (autoSyncTimer) {
    window.clearInterval(autoSyncTimer);
  }

  autoSyncTimer = window.setInterval(automaticSync, AUTO_SYNC_INTERVAL_MS);
}

async function automaticSync() {
  if (document.hidden || !navigator.onLine || syncInProgress) {
    return;
  }

  if (!supabaseClient || !authState.isAuthenticated || !authState.userId) {
    return;
  }

  try { await syncNow(); } catch(error) { lastCloudSyncMessage=error.message; syncInProgress=false; setSyncButtonsDisabled(false); renderV2Sync(); }
}

function getPrimaryFieldForTab(tabId) {
  return {
    classes: elements.classTitle,
    events: elements.eventTitle,
    homework: elements.homeworkTitle,
    exams: elements.examTitle,
    reminders: elements.reminderTitle,
  }[tabId];
}

async function refreshCloudData() {
  if (!supabaseClient || !authState.isAuthenticated || !authState.userId) {
    return;
  }

  const userId = authState.userId;
  const baseline = v2CloudBaseline;
  const cloudData = await loadDataFromSupabase(userId, () =>
    authState.userId === userId && v2CloudBaseline === baseline &&
    !cloudSaveTimer && !v2SavePromise && !hasPendingStudySync());
  if (!cloudData) {
    return;
  }

  state.data = cloudData;
  syncSettingsFromAuthProfile();
  saveDataLocally();
  lastCloudSyncMessage = `Cloud refreshed ${new Date().toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  })}.`;
  render();
}

function normalizeCloudProfile(profile) {
  return {
    email: typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "",
    name: typeof profile.name === "string" ? profile.name : "",
    phone: typeof profile.phone === "string" ? profile.phone : "",
  };
}

function syncSettingsFromAuthProfile() {
  if (!authState.profile) {
    return;
  }

  const settings = getSettings();
  state.data.settings = {
    ...settings,
    name: authState.profile.name || settings.name,
    email: authState.profile.email || settings.email,
    phone: authState.profile.phone || settings.phone,
  };
}

function syncAuthProfileFromSettings() {
  if (!authState.profile) {
    return;
  }

  const settings = getSettings();
  authState.profile = {
    ...authState.profile,
    email: settings.email.trim().toLowerCase() || authState.profile.email,
    name: settings.name || authState.profile.name,
    phone: settings.phone || authState.profile.phone,
  };

  if (!supabaseClient) {
    return;
  }

  supabaseClient.auth.updateUser({
    data: {
      name: authState.profile.name,
      phone: authState.profile.phone,
    },
  });
}

function saveLoginSession() {
  localStorage.removeItem(SESSION_KEY);
}

function clearLegacyLocalLogin() {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(SESSION_KEY);
}

function render() {
  const termPicker = document.querySelector("#academic-term-select");
  const settings = state.data.settings;
  if (termPicker && termPicker.dataset.calendar !== JSON.stringify([settings.academicCalendar || {}, UniPlanTerms.savedTerms(settings)])) {
    syncAcademicCalendarInputs();
  }
  window.UniPlanConnector?.refresh();
  window.UniPlanPet?.refresh();
  renderV2Today();
  renderTabs();
  renderHeaderStats();
  renderCalendar();
  renderTodoList();
  renderClassList();
  renderEventList();
  renderHomeworkList();
  renderExamList();
  renderReminderList();
  renderColorMatchOptions();
  renderSelectedDayViews();
  renderSettings();
  renderSchoolImportItems();
  prefillForms();
}

function getTodoOverdueLabel(item, today) {
  // UTC midnights keep the local calendar-day count stable across daylight saving changes.
  const days = (Date.parse(today) - Date.parse(item.date)) / 86400000;
  return item.status !== "done" && days > 0
    ? `${days} ${days === 1 ? "day" : "days"} overdue`
    : "";
}

function getTodoItems() {
  return [
    ...state.data.schedule.filter(item=>item.studySessionId).map(item=>({...item,time:item.start,color:getStoredItemColor("schedule",item),kind:"study",label:item.course?"Study · "+item.course:"Study"})),
    ...getNextVisibleOccurrences(state.data.homework).map((item) => ({ ...item, color: getStoredItemColor("homework", item), kind: "homework", label: item.course || "Homework" })),
    ...state.data.exams.map((item) => ({ ...item, color: getStoredItemColor("exams", item), kind: "exam", label: item.course || "Exam" })),
    ...getNextVisibleOccurrences(state.data.reminders).map((item) => ({ ...item, color: getStoredItemColor("reminders", item), kind: "reminder", label: "Reminder" })),
  ];
}

function renderTodoList() {
  const allItems = getTodoItems();
  const today = todayString();
  const courses = [...new Set(allItems.map((item) => item.course).filter(Boolean))].sort();
  const selectedCourse = courses.includes(todoClassFilter) ? todoClassFilter : "all";
  todoClassFilter = selectedCourse;
  elements.todoClassFilter.innerHTML = '<option value="all">All classes</option>' + courses.map((course) => `<option value="${escapeHtml(course)}">${escapeHtml(course)}</option>`).join("");
  elements.todoClassFilter.value = selectedCourse;
  elements.todoTypeFilter.value = todoTypeFilter;

  const items = allItems
    .filter((item) => todoTypeFilter === "all" || item.kind === todoTypeFilter || (todoTypeFilter === "academic" && ["homework", "exam", "study"].includes(item.kind)))
    .filter((item) => selectedCourse === "all" || item.course === selectedCourse)
    .sort((a, b) => (todoSort === "date" ? 0 : Number(b.kind === todoSort) - Number(a.kind === todoSort)) || compareByDateTime(a, b));

  elements.todoList.innerHTML = "";
  const completedList = document.querySelector("#todo-completed-list");
  completedList.innerHTML = "";
  const completedCount = items.filter((item) => item.status === "done").length;
  document.querySelector("#todo-completed-count").textContent = `(${completedCount})`;
  if (!completedCount) completedList.innerHTML = '<div class="empty-state">No completed items yet.</div>';
  elements.todoCount.textContent = `${items.filter((item) => item.status !== "done").length} left`;
  const progressText = document.querySelector("#planner-todo-progress-text");
  if (progressText) progressText.textContent = `${items.length - completedCount} left to do · ${completedCount} of ${items.length} completed`;
  const progress = document.querySelector("#planner-todo-progress");
  if (progress) {
    const percent = items.length ? Math.round(completedCount / items.length * 100) : 0;
    progress.setAttribute("aria-valuenow", percent);
    progress.querySelector("span").style.width = `${percent}%`;
  }
  elements.todoList.hidden = todoStatusFilter === "done";
  const completed = document.querySelector("#todo-completed");
  if (completed) {completed.hidden = todoStatusFilter === "open"; if (todoStatusFilter === "done") completed.open = true;}
  document.querySelectorAll("[data-todo-status]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.todoStatus === todoStatusFilter)));
  const groups = new Map();
  if (!items.some((item) => item.status !== "done")) {
    elements.todoList.innerHTML = '<div class="empty-state">Nothing upcoming. You’re all caught up.</div>';
  }
  items.forEach((item) => {
    const overdueLabel = getTodoOverdueLabel(item, today);
    const overdueWarning = overdueLabel ? `<span class="todo-overdue">${overdueLabel}</span>` : "";
    const row = document.createElement("article");
    row.className = `todo-item${item.status === "done" ? " is-complete" : ""}`;
    row.dataset.plannerSourceId = item.id;
    row.dataset.plannerKind = item.kind;
    applyItemColor(row, item.color);
    row.innerHTML = `<button class="todo-check" type="button" aria-label="${item.status === "done" ? "Mark pending" : "Mark done"}">${item.status === "done" ? "✓" : ""}</button><div class="todo-copy"><div class="todo-title-line"><button type="button" class="planner-todo-open" aria-label="View details: ${escapeHtml(item.title)}"><strong>${escapeHtml(item.title)}</strong></button>${item.priority ? '<span class="priority-label">Priority</span>' : ""}${overdueWarning}</div><span>${escapeHtml(item.label)}</span></div><span class="planner-task-kind">${escapeHtml(({homework:"Homework",exam:"Exam",study:"Study",reminder:"Reminder"})[item.kind] || item.kind)}</span><div class="planner-todo-due"><span>${escapeHtml(formatShortDate(item.date, { weekday: "short" }))}</span><strong>${item.time ? escapeHtml(formatTime(item.time)) : "Any time"}</strong><small>${item.kind === "study" ? "Study time" : "Due"}</small></div>`;
    row.querySelector(".todo-check").addEventListener("click", () => {
      if (item.kind === "homework") toggleHomeworkStatus(item.id);
      else if (item.kind === "exam") toggleExamStatus(item.id);
      else if (item.kind === "study") toggleStudySessionStatus(item.id);
      else toggleReminderStatus(item.id);
    });
    row.querySelector(".planner-todo-open")?.addEventListener("click", () => {
      const calendarItem = getItemsForDate(item.date).find(entry => entry.sourceId === item.id);
      if (calendarItem) openCalendarItemDetails(calendarItem, item.date);
    });
    const target = item.status === "done" ? completedList : elements.todoList;
    if (todoSort !== "date") target.appendChild(row);
    else {
      const key = `${item.status === "done" ? "done" : "open"}:${item.date}`;
      if (!groups.has(key)) {
        const group = document.createElement("section"); group.className = "planner-task-group";
        const heading = document.createElement("h4"); heading.textContent = formatShortDate(item.date, {weekday: "long"});
        group.appendChild(heading); target.appendChild(group); groups.set(key, group);
      }
      groups.get(key).appendChild(row);
    }
  });
}

function renderTabs() {
  elements.tabButtons.forEach((button) => {
    const isActive = button.dataset.tab === state.activeTab;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  elements.tabPanels.forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.panel === state.activeTab);
  });
  renderV2Navigation();
  renderV2Study();
}

function renderWeekdays() {
  elements.calendarWeekdays.innerHTML = "";
  const start = getSettings().customization.weekStart === "monday" ? 1 : 0;
  Array.from({length: 7}, (_, index) => WEEKDAYS[(index + start) % 7]).forEach((day) => {
    const label = document.createElement("div");
    label.className = "weekday-pill";
    label.textContent = day;
    elements.calendarWeekdays.appendChild(label);
  });
}

function renderHeaderStats() {
  const today = state.selectedDate;
  const pendingTodos = getTodoItems().filter((item) => item.status !== "done");
  elements.headerTodoCount.textContent = String(pendingTodos.length);
  elements.headerHomeworkCount.textContent = String(pendingTodos.filter((item) => item.kind === "homework").length);
  elements.headerExamCount.textContent = String(pendingTodos.filter((item) => item.kind === "exam").length);
  elements.todayClassesCount.textContent = String(countGroupedItemsOnDate("class", today));
}

function plannerHasTimelineTime(item) {
  return Boolean(item.startTime);
}

// Items with a due time stay on their actual date and time; only untimed items use the top strip.
// Adapt to real scheduled times, retaining some breathing room before and after.
function plannerTimeWindow(items) {
  const minutes = value => { const [h, m] = value.split(":").map(Number); return h * 60 + m; };
  const timed = items.filter(item => plannerHasTimelineTime(item) && /^([01]\d|2[0-3]):[0-5]\d$/.test(item.startTime || ""));
  if (!timed.length) return {first: 8, last: 18};
  const first = Math.max(0, Math.floor(Math.min(...timed.map(item => minutes(item.startTime))) / 60) - 1);
  const last = Math.min(24, Math.max(first + 6, Math.ceil(Math.max(...timed.map(item => {
    const start = minutes(item.startTime), end = minutes(item.endTime || item.startTime);
    return end > start ? end : start + 30;
  })) / 60) + 1));
  return {first, last};
}

// Lane conflicts use saved times, never the rendered card's minimum height.
// An item without an end occupies its start minute for conflict detection only.
function plannerEventSpan(item) {
  const minutes = value => {const [h, m] = value.split(":").map(Number); return h * 60 + m;};
  const start = minutes(item.startTime);
  const end = item.endTime ? minutes(item.endTime) : start;
  return {start, end: end > start ? end : Math.min(1440, start + 1)};
}

// Expand crowded portions of one shared time axis so readable cards and clock
// labels remain aligned across all seven days. Nothing is moved to a false time.
function plannerTimelineAxis(items, range, rowHeight, minimumHeights = new Map()) {
  const timed = items.filter(plannerHasTimelineTime);
  const spans = timed.map(item => ({item, ...plannerEventSpan(item)}));
  const knots = [...new Set([
    ...Array.from({length: range.last - range.first + 1}, (_, i) => (range.first + i) * 60),
    ...spans.flatMap(span => [span.start, span.end]),
  ])].sort((a, b) => a - b);
  const offsets = knots.map(minute => (minute / 60 - range.first) * rowHeight);
  for (const span of spans.sort((a, b) => a.end - b.end || a.start - b.start)) {
    const startIndex = knots.indexOf(span.start), endIndex = knots.indexOf(span.end);
    const required = (minimumHeights.get(span.item) || 76) + 6;
    const extra = required - (offsets[endIndex] - offsets[startIndex]);
    if (extra <= 0) continue;
    for (let i = startIndex + 1; i < knots.length; i++) {
      offsets[i] += extra * Math.min(1, (knots[i] - span.start) / (span.end - span.start));
    }
  }
  const at = minute => {
    if (minute <= knots[0]) return offsets[0];
    for (let i = 1; i < knots.length; i++) {
      if (minute <= knots[i]) return offsets[i - 1] + (offsets[i] - offsets[i - 1]) * (minute - knots[i - 1]) / (knots[i] - knots[i - 1]);
    }
    return offsets[offsets.length - 1];
  };
  return {at, height: at(range.last * 60)};
}

function plannerTimelinePositions(items, range, rowHeight, axis = plannerTimelineAxis(items, range, rowHeight)) {
  const entries = items.filter(plannerHasTimelineTime).map(item => {
    const {start, end} = plannerEventSpan(item);
    return {item, start, end, top: axis.at(start), height: axis.at(end) - axis.at(start) - 6};
  }).sort((a, b) => a.start - b.start || b.end - a.end);
  const positions = new Map();
  let group = [], laneEnds = [], groupEnd = -1;
  const finish = () => group.forEach(entry => {
    let laneSpan = 1;
    for (let lane = entry.lane + 1; lane < laneEnds.length; lane++) {
      if (group.some(other => other.lane === lane && other.start < entry.end && other.end > entry.start)) break;
      laneSpan++;
    }
    positions.set(entry.item, {...entry, lanes: laneEnds.length, laneSpan});
  });
  for (const entry of entries) {
    if (entry.start >= groupEnd) {finish(); group = []; laneEnds = []; groupEnd = -1;}
    let lane = laneEnds.findIndex(end => end <= entry.start);
    if (lane === -1) lane = laneEnds.length;
    entry.lane = lane; laneEnds[lane] = entry.end; groupEnd = Math.max(groupEnd, entry.end); group.push(entry);
  }
  finish(); return positions;
}

function renderCalendar() {
  const customization = getSettings().customization;
  if (!state.calendarView) state.calendarView = customization.defaultView;
  renderWeekdays();
  const weekStart = customization.weekStart === "monday" ? 1 : 0;
  const monthDate = new Date(`${state.visibleMonth}T00:00:00`);
  const anchor = new Date(`${state.selectedDate}T00:00:00`);
  const view = state.calendarView || "month";
  const isMobileCalendar = window.matchMedia("(max-width: 760px), (max-width: 1366px) and (any-pointer: coarse)").matches;
  elements.calendarViewButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.calendarView === view);
    button.setAttribute("aria-pressed", String(button.dataset.calendarView === view));
  });
  const viewSwitch = elements.calendarViewSwitch;
  if (viewSwitch) viewSwitch.dataset.activeIndex = String(["month", "week", "day"].indexOf(view));
  const compactMonth = isMobileCalendar && view === "month";
  elements.calendarGrid.classList.toggle("is-compact-month", compactMonth);
  elements.calendarGrid.dataset.view = view;
  elements.calendarWeekdays.hidden = view !== "month";
  elements.calendarGrid.innerHTML = "";

  let firstDay = new Date(monthDate);
  let cellCount = 42;
  if (view === "month") {
    elements.calendarMonthLabel.textContent = monthDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const leadingDays = (firstDay.getDay() - weekStart + 7) % 7;
    firstDay.setDate(firstDay.getDate() - leadingDays);
    if (compactMonth) {
      const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
      cellCount = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
    }
  } else if (view === "week") {
    firstDay = new Date(anchor);
    firstDay.setDate(firstDay.getDate() - (firstDay.getDay() - weekStart + 7) % 7);
    const lastDay = new Date(firstDay);
    lastDay.setDate(lastDay.getDate() + 6);
    elements.calendarMonthLabel.textContent = `${formatShortDate(isoDate(firstDay))} – ${formatShortDate(isoDate(lastDay))}`;
    cellCount = 7;
  } else {
    firstDay = anchor;
    elements.calendarMonthLabel.textContent = formatLongDate(state.selectedDate);
    cellCount = 1;
  }

  const dates = Array.from({length: cellCount}, (_, index) => {
    const day = new Date(firstDay); day.setDate(day.getDate() + index); return isoDate(day);
  });
  const itemsByDate = new Map(dates.map(date => [date, filterCalendarItems(getItemsForDate(date))]));
  const visibleItems = [...itemsByDate.values()].flat();
  const legend = document.querySelector("#planner-calendar-legend");
  if (legend) {
    const swatches = new Map();
    visibleItems.forEach(item => {const color = normalizeColor(item.color, "#7eaed6"); if (!swatches.has(color)) swatches.set(color, item.kind === "class" ? item.title : item.label);});
    legend.innerHTML = swatches.size ? [...swatches].slice(0, 6).map(([color, label]) => `<span title="${escapeHtml(label)}"><i style="background:${color}" aria-hidden="true"></i>${escapeHtml(label)}</span>`).join("") : '<span>Your class colors, everywhere.</span>';
  }
  const timeWindow = plannerTimeWindow(visibleItems);
  const hourCount = timeWindow.last - timeWindow.first;
  const maxUntimed = Math.max(0, ...[...itemsByDate.values()].map(items => items.filter(item => !plannerHasTimelineTime(item)).length));
  const hasUntimed = maxUntimed > 0;
  const untimedHeight = hasUntimed ? maxUntimed * 54 + 10 : 0;
  const gridTop = elements.calendarGrid.getBoundingClientRect?.().top || 300;
  const rowHeight = Math.max(34, Math.min(62, (window.innerHeight - Math.max(0, gridTop) - 72 - untimedHeight - 24) / hourCount));
  elements.calendarGrid.style.setProperty("--planner-hours", hourCount);
  elements.calendarGrid.style.setProperty("--planner-hour-height", `${rowHeight}px`);
  elements.calendarGrid.style.setProperty("--planner-untimed-height", `${untimedHeight}px`);
  elements.calendarGrid.dataset.firstHour = timeWindow.first;
  elements.calendarGrid.dataset.lastHour = timeWindow.last;
  let axis = plannerTimelineAxis(visibleItems, timeWindow, rowHeight);
  const rulers = [], timelines = [], dayLayouts = [], deadlineStrips = [];
  const ruler = () => {
    const node = document.createElement("div"); node.className = "planner-time-ruler";
    node.setAttribute("aria-hidden", "true"); rulers.push(node);
    return node;
  };
  const place = (marker, position) => {
    marker.style.top = `${Math.round(position.top)}px`;
    marker.style.height = `${Math.floor(position.height)}px`;
    marker.style.left = `calc(${position.lane * 100 / position.lanes}% + 3px)`;
    marker.style.width = `calc(${position.laneSpan * 100 / position.lanes}% - 6px)`;
  };
  elements.calendarGrid.classList.toggle("has-untimed", hasUntimed);
  if (view !== "month") {
    const gutter = document.createElement("div"); gutter.className = "planner-week-gutter"; gutter.appendChild(ruler()); elements.calendarGrid.appendChild(gutter);
  }

  for (let index = 0; index < cellCount; index += 1) {
    const current = new Date(firstDay);
    current.setDate(firstDay.getDate() + index);
    const dateString = isoDate(current);
    const items = itemsByDate.get(dateString);
    const button = document.createElement("div");
    const isSelected = dateString === state.selectedDate;
    const isToday = dateString === todayString();
    const isOtherMonth = current.getMonth() !== monthDate.getMonth();

    button.setAttribute("role", "button");
    button.tabIndex = 0;
    button.dataset.calendarDate = dateString;
    button.title = `${formatLongDate(dateString)} — tap for Day view, hold to add`;
    button.className = [
      "calendar-day",
      isSelected ? "is-selected" : "",
      isToday ? "is-today" : "",
      isOtherMonth ? "is-other-month" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const number = document.createElement("span");
    number.className = "calendar-day-number";
    if (view === "month") number.textContent = String(current.getDate());
    else number.innerHTML = `<span class="planner-day-weekday">${escapeHtml(current.toLocaleDateString(undefined, {weekday: "short"}))}</span><strong>${current.getDate()}</strong>`;
    button.appendChild(number);

    const markers = document.createElement("div");
    markers.className = "calendar-markers";
    const untimed = document.createElement("div"); untimed.className = "planner-untimed";
    const positions = view === "month" ? new Map() : plannerTimelinePositions(items, timeWindow, rowHeight, axis);

    const timedMarkers = new Map();
    items.forEach((item) => {
      const marker = document.createElement("div");
      const canComplete = Boolean(item.studySessionId) || ["homework", "exam", "reminder"].includes(item.kind);
      marker.className = `calendar-marker marker-${item.kind}${item.status === "done" ? " is-complete" : ""}`;
      const monthTime = item.displayTime ? `<span class="calendar-marker-time">${escapeHtml(item.displayTime)}</span>` : "";
      marker.innerHTML = `<span class="calendar-marker-row">${canComplete ? `<button class="calendar-marker-check" type="button" aria-label="${item.status === "done" ? "Mark pending" : "Mark done"}: ${escapeHtml(item.title)}">${item.status === "done" ? "✓" : ""}</button>` : ""}<button class="calendar-item-open" type="button" aria-label="View details: ${escapeHtml(item.title)}"><span class="calendar-marker-title">${escapeHtml(item.title)}</span>${monthTime}</button></span>`;
      marker.dataset.plannerSourceId = item.sourceId;
      marker.dataset.plannerKind = item.kind;
      marker.title = `${item.title}${item.displayTime ? ` · ${item.displayTime}` : ""}`;
      applyItemColor(marker, item.color);
      marker.querySelector(".calendar-item-open").addEventListener("click", (event) => {
        event.stopPropagation();
        openCalendarItemDetails(item, dateString);
      });
      marker.querySelector(".calendar-marker-check")?.addEventListener("click", (event) => {
        event.stopPropagation();
        if (item.kind === "homework") toggleHomeworkStatus(item.sourceId);
        else if (item.kind === "exam") toggleExamStatus(item.sourceId);
        else if (item.kind === "reminder") toggleReminderStatus(item.sourceId);
        else if (item.studySessionId) toggleStudySessionStatus(item.sourceId);

      });
      if (view !== "month" && !plannerHasTimelineTime(item)) untimed.appendChild(marker);
      else {
        const position = positions.get(item);
        if (position) {
          place(marker, position);
          timedMarkers.set(item, marker);
        }
        markers.appendChild(marker);
      }
    });

    if (view === "month") button.appendChild(markers);
    else {
      if (hasUntimed) {button.appendChild(untimed); deadlineStrips.push(untimed);}
      const timeline = document.createElement("div"); timeline.className = "planner-day-timeline";
      timeline.appendChild(ruler()); timeline.appendChild(markers); button.appendChild(timeline);
      timelines.push(markers); dayLayouts.push({items, timedMarkers});
    }
    button.addEventListener("click", () => {
      state.selectedDate = dateString;
      state.visibleMonth = startOfMonth(dateString);
      state.calendarView = "day";
      renderHeaderStats();
      renderCalendar();
      renderSelectedDayViews();
      prefillForms();
    });
    button.addEventListener("keydown", (event) => {
      if (event.target !== button || !["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      button.click();
    });

    elements.calendarGrid.appendChild(button);
  }

  if (view !== "month") {
    // Measure text at its actual lane width, including user font-size settings.
    const minimumHeights = new Map();
    dayLayouts.forEach(({timedMarkers}) => timedMarkers.forEach((marker, item) => {
      const content = marker.querySelector(".calendar-marker-row");
      const contentHeight = Math.max(content?.getBoundingClientRect?.().height || 0, content?.scrollHeight || 0);
      minimumHeights.set(item, Math.max(76, Math.ceil(contentHeight) + 20));
    }));
    if (deadlineStrips.length) {
      const stripHeight = Math.max(...deadlineStrips.map(strip => 10 + [...strip.children].reduce((height, marker) => height + (marker.getBoundingClientRect?.().height || 50) + 4, 0)));
      elements.calendarGrid.style.setProperty("--planner-untimed-height", `${stripHeight}px`);
    }
    axis = plannerTimelineAxis(visibleItems, timeWindow, rowHeight, minimumHeights);
    elements.calendarGrid.style.setProperty("--planner-timeline-height", `${axis.height}px`);
    const ticks = Array.from({length: hourCount}, (_, i) => {
      const hour = timeWindow.first + i;
      return {top: axis.at(hour * 60), label: formatTime(`${String(hour).padStart(2, "0")}:00`)};
    });
    rulers.forEach(node => {node.innerHTML = ticks.map(tick => `<span style="top:${Math.round(tick.top)}px">${escapeHtml(tick.label)}</span>`).join("");});
    timelines.forEach(node => {
      ticks.forEach(tick => {
        const line = document.createElement("span"); line.className = "planner-hour-line";
        line.style.top = `${Math.round(tick.top)}px`; line.setAttribute("aria-hidden", "true"); node.appendChild(line);
      });
    });
    dayLayouts.forEach(({items, timedMarkers}) => {
      plannerTimelinePositions(items, timeWindow, rowHeight, axis).forEach((position, item) => place(timedMarkers.get(item), position));
    });
  }

  if (!elements.calendarGrid.children.length) {
    const empty = document.createElement("div");
    empty.className = "calendar-empty-month";
    empty.textContent = "Nothing planned this month yet.";
    elements.calendarGrid.appendChild(empty);
  }
}

function openCalendarItemDetails(item, date) {
  document.querySelector("#calendar-item-dialog")?.close();
  const dialog = document.createElement("dialog");
  dialog.id = "calendar-item-dialog";
  dialog.className = "calendar-item-dialog";
  dialog.setAttribute("aria-labelledby", "calendar-item-title");
  dialog.innerHTML = `<div class="panel-header"><div><p class="panel-label">${escapeHtml(item.label)}</p><h3 id="calendar-item-title">${escapeHtml(item.title)}</h3></div><button class="icon-button" type="button" aria-label="Close event details">×</button></div><p>${escapeHtml(formatLongDate(date))}</p><p class="item-meta">${escapeHtml(item.meta)}${buildLocationMapLinks(item.location)}</p>${item.notes ? `<p class="calendar-item-notes">${escapeHtml(item.notes)}</p>` : ""}`;
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  const editors = {
    event: [editEventItem, elements.eventForm, resetEventForm],
    class: [editClassItem, elements.classForm, resetClassForm],
    homework: [editHomework, elements.homeworkForm, resetHomeworkForm],
    exam: [editExam, elements.examForm, resetExamForm],
    reminder: [editReminder, elements.reminderForm, resetReminderForm],
  };
  const editor = editors[item.kind];
  if (editor && item.sourceId) {
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "small-button";
    edit.textContent = "Edit";
    const actions = document.createElement("div");
    actions.className = "calendar-item-actions";
    actions.appendChild(edit);
    if(item.studySessionId){const complete=buildDayStatusButton(item);complete.addEventListener("click",()=>dialog.close());actions.appendChild(complete);}
    const remove = buildDayDeleteButton(item);
    if (remove) {
      const collection = item.kind === "class" || item.kind === "event"
        ? state.data.schedule
        : state.data[{ homework: "homework", exam: "exams", reminder: "reminders" }[item.kind]];
      const record = collection?.find((entry) => entry.id === item.sourceId);
      remove.className = "small-button";
      remove.textContent = record?.seriesId && item.kind === "event" ? "Delete this event" : "Delete";
      if (record?.seriesId && item.kind === "event") {
        const removeSeries = document.createElement("button");
        removeSeries.type = "button";
        removeSeries.className = "small-button";
        removeSeries.textContent = "Delete series";
        removeSeries.addEventListener("click", () => {
          deleteEventItem(item.sourceId, "series");
          dialog.close();
        });
        actions.appendChild(removeSeries);
      }
      remove.addEventListener("click", () => dialog.close());
      actions.appendChild(remove);
    }
    dialog.appendChild(actions);
    edit.addEventListener("click", () => {
      const [populate, form, reset] = editor;
      populate(item.sourceId, true);
      const placeholder = document.createComment("detail editor original position");
      form.before(placeholder);
      dialog.appendChild(form);
      edit.remove();
      const onSubmit = () => {
        // Successful saves reset the title; validation failures keep the editor open.
        if (!form.querySelector("input[id$='-title']")?.value) dialog.close();
      };
      form.addEventListener("submit", onSubmit);
      dialog.addEventListener("close", () => {
        form.removeEventListener("submit", onSubmit);
        placeholder.replaceWith(form);
        reset();
      }, { once: true });
      form.querySelector("input[id$='-title']")?.focus({ preventScroll: true });
    }, { once: true });
  }
  dialog.addEventListener("close", () => dialog.remove());
  document.body.appendChild(dialog);
  dialog.showModal();
}

function shiftCalendar(direction) {
  const view = state.calendarView || "month";
  if (view === "month") {
    state.visibleMonth = offsetMonth(state.visibleMonth, direction);
    return;
  }
  const current = new Date(`${state.selectedDate}T12:00:00`);
  current.setDate(current.getDate() + direction * (view === "week" ? 7 : 1));
  state.selectedDate = isoDate(current);
  state.visibleMonth = startOfMonth(state.selectedDate);
}

function navigateCalendar(direction) {
  shiftCalendar(direction);
  renderHeaderStats();
  renderCalendar();
  renderSelectedDayViews();
  prefillForms();
}

function setupCalendarSwipe() {
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let activePointer = null;
  let suppressNextTap = false;
  let holdTimer = null;
  let holdDay = null;
  let holdTriggered = false;

  const cancelHold = () => {
    if (holdTimer) window.clearTimeout(holdTimer);
    holdTimer = null;
    holdDay = null;
  };

  elements.calendarGrid.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    activePointer = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    startTime = Date.now();
    elements.calendarGrid.classList.add("is-dragging");
    holdTriggered = false;
    holdDay = event.target.closest("[data-calendar-date]");
    if (holdDay && !event.target.closest("button, a")) {
      const heldDate = holdDay.dataset.calendarDate;
      holdTimer = window.setTimeout(() => {
        holdTriggered = true;
        suppressNextTap = true;
        state.selectedDate = heldDate;
        state.visibleMonth = startOfMonth(heldDate);
        renderHeaderStats();
        renderSelectedDayViews();
        prefillForms(true);
        elements.quickAddDialog.showModal();
        window.navigator.vibrate?.(20);
        holdTimer = null;
      }, 600);
    }
  });

  elements.calendarGrid.addEventListener("pointermove", (event) => {
    if (activePointer === null || event.pointerId !== activePointer) return;
    if (Math.abs(event.clientX - startX) > 12 || Math.abs(event.clientY - startY) > 12) cancelHold();
  });

  const finishSwipe = (event) => {
    if (activePointer === null || event.pointerId !== activePointer) return;
    activePointer = null;
    elements.calendarGrid.classList.remove("is-dragging");
    cancelHold();
    if (holdTriggered) {
      renderCalendar();
      window.setTimeout(() => { suppressNextTap = false; }, 250);
      return;
    }
    const deltaX = event.clientX - startX;
    const deltaY = event.clientY - startY;
    const isSwipe = Math.abs(deltaX) >= 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2 && Date.now() - startTime < 1200;
    if (!isSwipe) return;
    suppressNextTap = true;
    navigateCalendar(deltaX < 0 ? 1 : -1);
    window.setTimeout(() => { suppressNextTap = false; }, 250);
  };

  elements.calendarGrid.addEventListener("pointerup", finishSwipe);
  elements.calendarGrid.addEventListener("pointercancel", () => {
    activePointer = null;
    cancelHold();
    elements.calendarGrid.classList.remove("is-dragging");
  });
  elements.calendarGrid.addEventListener("contextmenu", (event) => {
    if (event.target.closest("[data-calendar-date]")) event.preventDefault();
  });
  elements.calendarGrid.addEventListener("click", (event) => {
    if (!suppressNextTap) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}

function setCalendarView(view) {
  if (!["month", "week", "day"].includes(view)) return;
  state.calendarView = view;
  if (view === "month") state.visibleMonth = startOfMonth(state.selectedDate);
  renderCalendar();
}

function setupCalendarViewDrag() {
  let resizeFrame;
  let previousWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === previousWidth) return;
    previousWidth = window.innerWidth;
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(() => renderCalendar());
  });
  const viewSwitch = elements.calendarViewSwitch;
  if (!viewSwitch) return;
  const views = ["month", "week", "day"];
  let dragging = false;
  let pointerId = null;
  let suppressPointerClick = false;

  const indexAt = (clientX) => {
    const bounds = viewSwitch.getBoundingClientRect();
    return Math.max(0, Math.min(2, Math.floor(((clientX - bounds.left) / bounds.width) * 3)));
  };
  const preview = (clientX) => {
    const index = indexAt(clientX);
    viewSwitch.dataset.activeIndex = String(index);
    elements.calendarViewButtons.forEach((button, buttonIndex) => {
      button.classList.toggle("is-active", buttonIndex === index);
    });
    return index;
  };

  viewSwitch.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const current = views.indexOf(state.calendarView || "week");
    const index = event.key === "Home" ? 0 : event.key === "End" ? 2 : Math.max(0, Math.min(2, current + (event.key === "ArrowRight" ? 1 : -1)));
    setCalendarView(views[index]); elements.calendarViewButtons[index].focus();
  });
  viewSwitch.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    dragging = true;
    pointerId = event.pointerId;
    viewSwitch.classList.add("is-dragging");
    viewSwitch.setPointerCapture?.(event.pointerId);
    preview(event.clientX);
  });
  viewSwitch.addEventListener("pointermove", (event) => {
    if (!dragging || event.pointerId !== pointerId) return;
    event.preventDefault();
    preview(event.clientX);
  });
  const finish = (event) => {
    if (!dragging || event.pointerId !== pointerId) return;
    const index = preview(event.clientX);
    dragging = false;
    pointerId = null;
    suppressPointerClick = true;
    viewSwitch.classList.remove("is-dragging");
    setCalendarView(views[index]);
    window.setTimeout(() => { suppressPointerClick = false; }, 0);
  };
  viewSwitch.addEventListener("pointerup", finish);
  viewSwitch.addEventListener("pointercancel", () => {
    dragging = false;
    pointerId = null;
    viewSwitch.classList.remove("is-dragging");
    renderCalendar();
  });
  viewSwitch.addEventListener("click", (event) => {
    if (!suppressPointerClick) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}

function renderSelectedDayViews() {
  const formattedDate = formatLongDate(state.selectedDate);
  elements.selectedDateTitle.textContent = formattedDate;
  if (elements.daySchedulerTitle) elements.daySchedulerTitle.textContent = formattedDate;

  const items = filterCalendarItems(getItemsForDate(state.selectedDate));
  renderDaySummary(elements.calendarDaySummary, items);
  if (elements.daySchedulerSummary) renderDaySummary(elements.daySchedulerSummary, items);
}

function filterCalendarItems(items) {
  const filter = state.calendarFilter || "all";
  return filter === "all" ? items : items.filter((item) => item.kind === filter);
}

function buildLocationMapLinks(location) {
  const address = typeof location === "string" ? location.trim() : "";
  if (!address) return "";
  const query = encodeURIComponent(address);
  return `<span class="location-map-links" role="group" aria-label="Open location in maps"><a href="https://www.google.com/maps/search/?api=1&amp;query=${escapeHtml(query)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(address)} in Google Maps">Google Maps ↗</a><a href="https://maps.apple.com/?q=${escapeHtml(query)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(address)} in Apple Maps">Apple Maps ↗</a><button type="button" class="small-button tesla-share" data-tesla-address="${escapeHtml(address)}" aria-label="Send ${escapeHtml(address)} to Tesla">Send to Tesla ↗</button></span>`;
}

function renderDaySummary(target, items) {
  renderDaySummaryCards(target,items.filter(item=>item.status!=="done"));
  const done=items.filter(item=>item.status==="done");
  const details=document.createElement("details");details.className="completed-section";
  const summary=document.createElement("summary");summary.textContent=`Completed (${done.length})`;
  const list=document.createElement("div");list.className="day-summary";renderDaySummaryCards(list,done);
  details.append(summary,list);target.append(details);
}

function renderDaySummaryCards(target, items) {
  target.innerHTML = "";

  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "Nothing is scheduled or due on this day yet.";
    target.appendChild(empty);
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = `day-card day-card-${item.kind}${item.status === "done" ? " is-complete" : ""}`;
    applyItemColor(card, item.color);
    card.innerHTML = `
      <p class="item-category">${item.label}</p>
      <h4>${escapeHtml(item.title)}</h4>
      <p class="item-meta">${escapeHtml(item.meta)}${buildLocationMapLinks(item.location)}</p>
      ${item.notes ? `<p class="item-notes">${escapeHtml(item.notes)}</p>` : ""}
    `;

    const action = buildDayStatusButton(item);
    const deleteButton = buildDayDeleteButton(item);
    if (action || deleteButton) {
      const actionRow = document.createElement("div");
      actionRow.className = "day-card-actions";
      if (action) {
        actionRow.appendChild(action);
      }
      if (deleteButton) {
        actionRow.appendChild(deleteButton);
      }
      card.appendChild(actionRow);
    }

    target.appendChild(card);
  });
}

function sendDaySchedulePdf() {
  const date = state.selectedDate || todayString();
  const items = getItemsForDate(date);
  const printWindow = window.open("", "_blank", "width=820,height=1000");

  if (!printWindow) {
    elements.settingsStatus.textContent = "Allow pop-ups, then try the PDF button again.";
    return;
  }

  printWindow.document.write(buildDaySchedulePdfHtml(date, items));
  printWindow.document.close();
  elements.settingsStatus.textContent = "Day schedule PDF is ready. Choose Save as PDF in the print window.";

  printWindow.addEventListener("load", () => {
    printWindow.focus();
    printWindow.print();
  });
}

function buildDaySchedulePdfHtml(date, items) {
  const rows = items.length
    ? items
        .map(
          (item) => `
            <article class="schedule-item">
              <p>${escapeHtml(item.label)}</p>
              <h2>${escapeHtml(item.title)}</h2>
              <div>${escapeHtml(item.meta)}</div>
              ${item.notes ? `<div class="notes">${escapeHtml(item.notes)}</div>` : ""}
            </article>
          `,
        )
        .join("")
    : `<p class="empty">Nothing is scheduled or due on this day yet.</p>`;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Day Schedule PDF</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 40px;
        color: #171717;
        font-family: "Avenir Next", "Segoe UI", Arial, sans-serif;
        background: #ffffff;
      }
      header {
        margin-bottom: 28px;
        padding-bottom: 18px;
        border-bottom: 2px solid #d9e5ef;
      }
      .eyebrow {
        margin: 0 0 8px;
        color: #2f5f8e;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.16em;
        text-transform: uppercase;
      }
      h1 {
        margin: 0;
        font-family: Georgia, serif;
        font-size: 34px;
      }
      .schedule-item {
        break-inside: avoid;
        margin-bottom: 14px;
        padding: 16px;
        border: 1px solid #dfe6ee;
        border-left: 5px solid #7eaed6;
        border-radius: 12px;
      }
      .schedule-item p {
        margin: 0 0 6px;
        color: #2f5f8e;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.14em;
        text-transform: uppercase;
      }
      .schedule-item h2 {
        margin: 0 0 8px;
        font-size: 20px;
      }
      .schedule-item div,
      .empty {
        color: #4d5565;
        line-height: 1.5;
      }
      .notes {
        margin-top: 8px;
      }
      @media print {
        body { padding: 0.5in; }
      }
    </style>
  </head>
  <body>
    <header>
      <p class="eyebrow">UniPlan</p>
      <h1>${escapeHtml(formatLongDate(date))}</h1>
    </header>
    <main>${rows}</main>
  </body>
</html>`;
}

function buildDayStatusButton(item) {
  if(item.studySessionId){
    const button=document.createElement('button');button.type='button';button.className='small-button day-status-button';
    button.textContent=item.status==='done'?'Mark pending':'Mark done';
    button.addEventListener('click',()=>toggleStudySessionStatus(item.sourceId));return button;
  }
  const button = document.createElement("button");
  button.type = "button";
  button.className = "small-button day-status-button";

  if (item.kind === "homework") {
    button.textContent = item.status === "done" ? "Mark pending" : "Mark done";
    button.addEventListener("click", () => toggleHomeworkStatus(item.sourceId));
    return button;
  }

  if (item.kind === "exam") {
    button.textContent = item.status === "done" ? "Mark pending" : "Mark done";
    button.addEventListener("click", () => toggleExamStatus(item.sourceId));
    return button;
  }

  if (item.kind === "reminder") {
    button.textContent = item.status === "done" ? "Mark pending" : "Mark done";
    button.addEventListener("click", () => toggleReminderStatus(item.sourceId));
    return button;
  }

  return null;
}

function buildDayDeleteButton(item) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "small-button day-status-button";
  button.textContent = "Delete";

  if (item.kind === "homework") {
    button.addEventListener("click", () => deleteHomework(item.sourceId));
    return button;
  }

  if (item.kind === "exam") {
    button.addEventListener("click", () => deleteExam(item.sourceId));
    return button;
  }

  if (item.kind === "class" || item.kind === "event") {
    button.addEventListener("click", () => {
      if (item.kind === "event") {
        deleteEventItem(item.sourceId);
      } else {
        deleteClassItem(item.sourceId);
      }
    });
    return button;
  }

  if (item.kind === "reminder") {
    button.addEventListener("click", () => deleteReminder(item.sourceId));
    return button;
  }

  return null;
}

function renderHomeworkList() {
  const visible = getNextVisibleOccurrences(state.data.homework);
  homeworkClassFilter = renderClassFilter(elements.homeworkClassFilter, visible, homeworkClassFilter);
  const sorted = visible
    .filter((item) => homeworkClassFilter === "all" || item.course === homeworkClassFilter)
    .sort(compareByDateTime)
    .map((item) => ({ ...item, effectiveColor: getStoredItemColor("homework", item) }));
  renderCollection({
    target: elements.homeworkList,
    items: sorted,
    emptyMessage: homeworkClassFilter === "all" ? "No homework added yet." : `No homework for ${homeworkClassFilter}.`,
    config: {
      category: "Homework",
      meta: (item) =>
        `${item.course} • Due ${formatShortDate(item.date)}${item.time ? ` at ${formatTime(item.time)}` : ""}${item.seriesId ? ` • ${formatRepeatSummary(item)}` : ""} • ${capitalize(item.status)}`,
      notes: (item) => item.notes,
      onEdit: editHomework,
      onDelete: deleteHomework,
      onToggleStatus: toggleHomeworkStatus,
    },
  });
}

function getNextVisibleOccurrences(collection, fromDate = "") {
  const singles = [];
  const series = new Map();

  collection.forEach((item) => {
    if (fromDate && item.date < fromDate && item.status !== "done") return;
    if (!item.seriesId || item.status === "done") {
      singles.push(item);
      return;
    }
    if (!series.has(item.seriesId)) series.set(item.seriesId, []);
    series.get(item.seriesId).push(item);
  });

  const nextInEachSeries = Array.from(series.values())
    .map((items) => [...items].sort(compareByDateTime).find((item) => item.status !== "done"))
    .filter(Boolean);

  return [...singles, ...nextInEachSeries];
}

function renderExamList() {
  const upcoming = [...state.data.exams];
  examClassFilter = renderClassFilter(elements.examClassFilter, upcoming, examClassFilter);
  const sorted = upcoming
    .filter((item) => examClassFilter === "all" || item.course === examClassFilter)
    .sort(compareByDateTime)
    .map((item) => ({ ...item, effectiveColor: getStoredItemColor("exams", item) }));
  renderCollection({
    target: elements.examList,
    items: sorted,
    emptyMessage: examClassFilter === "all" ? "No exams added yet." : `No upcoming exams for ${examClassFilter}.`,
    config: {
      category: "Exam",
      meta: (item) =>
        `${item.course} • ${formatShortDate(item.date)}${item.time ? ` at ${formatTime(item.time)}` : ""}`,
      notes: (item) => item.notes,
      onStudy: openStudyPlanForExam,
      onEdit: editExam,
      onDelete: deleteExam,
      onToggleStatus: toggleExamStatus,
    },
  });
}

function renderClassFilter(select, items, selectedValue) {
  const classes = [...new Set(items.map((item) => item.course).filter(Boolean))].sort((left, right) => left.localeCompare(right));
  const nextValue = selectedValue === "all" || classes.includes(selectedValue) ? selectedValue : "all";
  select.innerHTML = '<option value="all">All classes</option>' + classes.map((course) => `<option value="${escapeHtml(course)}">${escapeHtml(course)}</option>`).join("");
  select.value = nextValue;
  return nextValue;
}

function renderClassList() {
  const terms = UniPlanTerms.savedTerms(state.data.settings);
  const today = todayString();
  const termFor = (item) => terms.find((term) => term.id === item.termId)
    || terms.find((term) => UniPlanTerms.contains(term, item.date, term.finalsEnd || term.end));
  const classesFor = (include) => [
    ...state.data.courses.filter(include).map((item) => ({ ...item, online: true, status: "pending" })),
    ...groupScheduleEntries("class", include),
  ];
  const termLabel = (term) => term.termName
    || `${({ quarter: "Quarter", trimester: "Trimester" })[term.termSystem] || "Semester"} starting ${formatShortDate(term.start)}`;
  const config = {
    category: "Class",
    meta: (item) =>
      item.online
        ? "Online · No scheduled meeting time"
        : item.grouped
        ? `${item.repeatSummary} • ${formatShortDate(item.date)} - ${formatShortDate(item.lastDate)} • ${formatTime(item.start)} - ${formatTime(item.end)}${item.location ? ` • ${item.location}` : ""}`
        : `${formatShortDate(item.date)} • ${formatTime(item.start)} - ${formatTime(item.end)}${item.location ? ` • ${item.location}` : ""}`,
    notes: (item) => item.notes,
    onEdit: editClassItem,
    onDelete: deleteClassItem,
  };

  const current = terms.find((term) => UniPlanTerms.isActiveTerm(term, today));
  elements.currentClassTerm.textContent = current ? `${termLabel(current)} · Current` : "Current classes";
  renderCollection({
    target: elements.classList,
    items: classesFor((item) => UniPlanTerms.isActiveTerm(termFor(item), today)),
    emptyMessage: terms.length ? "No current classes." : "No classes added yet.",
    config,
  });

  const upcoming = elements.upcomingClassTerms;
  const openTerms = new Set(Array.from(upcoming.children).filter((section) => section.open).map((section) => section.dataset.termId));
  const sections = [];
  for (const term of terms.filter((entry) => entry.start > today)) {
    const items = classesFor((item) => termFor(item)?.id === term.id);
    if (!items.length) continue;
    const section = document.createElement("details");
    section.className = "completed-section";
    section.dataset.termId = term.id;
    section.open = openTerms.has(term.id);
    const summary = document.createElement("summary");
    summary.textContent = `${termLabel(term)} · Upcoming`;
    const list = document.createElement("div");
    list.className = "item-list";
    section.append(summary, list);
    renderCollection({ target: list, items, config });
    sections.push(section);
  }
  upcoming.replaceChildren(...sections);
}

function renderEventList() {
  const sorted = groupScheduleEntries("event");
  renderCollection({
    target: elements.eventList,
    items: sorted,
    emptyMessage: "No other events added yet.",
    config: {
      category: "Event",
      meta: (item) =>
        item.grouped
          ? `${item.repeatSummary} • ${formatShortDate(item.date)} - ${formatShortDate(item.lastDate)} • ${formatTime(item.start)} - ${formatTime(item.end)}${item.location ? ` • ${item.location}` : ""}`
          : `${formatShortDate(item.date)} • ${formatTime(item.start)} - ${formatTime(item.end)}${item.location ? ` • ${item.location}` : ""}`,
      notes: (item) => item.notes,
      onEdit: editEventItem,
      onDelete: deleteEventItem,

    },
  });
}

function isScheduleGroupPast(item, type) {
  if (item.grouped && item.actionKey) {
    return !state.data.schedule.some((entry) => entry.type === type && entry.seriesId === item.actionKey && !isTimedItemPast(entry.date, entry.end || entry.start));
  }
  return isTimedItemPast(item.date, item.end || item.start);
}

function isTimedItemPast(date, time = "23:59") {
  const value = new Date(`${date}T${time || "23:59"}:00`);
  return !Number.isNaN(value.getTime()) && value.getTime() < Date.now();
}

function renderReminderList() {
  const sorted = groupReminderEntries();
  renderCollection({
    target: elements.reminderList,
    items: sorted,
    emptyMessage: "No reminders added yet.",
    config: {
      category: "Reminder",
      meta: (item) =>
        item.grouped
          ? `${item.repeatSummary} • ${formatShortDate(item.date)} - ${formatShortDate(item.lastDate)}${item.time ? ` at ${formatTime(item.time)}` : ""}`
          : `${formatShortDate(item.date)}${item.time ? ` at ${formatTime(item.time)}` : ""}${item.seriesId ? ` • ${formatRepeatSummary(item)}` : ""}`,
      notes: (item) => item.notes,
      onEdit: editReminder,
      onDelete: deleteReminder,
      onToggleStatus: toggleReminderStatus,
    },
  });
}

function groupReminderEntries() {
  return getNextVisibleOccurrences(state.data.reminders)
    .map((item) => ({ ...item, effectiveColor: getStoredItemColor("reminders", item) }))
    .sort(compareByDateTime);
}

function groupScheduleEntries(type, include = () => true) {
  const singles = [];
  const seriesMap = new Map();

  state.data.schedule
    .filter((item) => item.type === type && include(item))
    .sort(compareByDateTime)
    .forEach((item) => {
      if (!item.seriesId) {
        singles.push({
          ...item,
          effectiveColor: getStoredItemColor("schedule", item),
        });
        return;
      }

      if (!seriesMap.has(item.seriesId)) {
        seriesMap.set(item.seriesId, []);
      }

      seriesMap.get(item.seriesId).push(item);
    });

  const grouped = Array.from(seriesMap.entries()).map(([seriesId, items]) => {
    const sortedItems = [...items].sort(compareByDateTime);
    const first = sortedItems.find((item) => !isTimedItemPast(item.date, item.end || item.start)) || sortedItems[0];
    const last = sortedItems[sortedItems.length - 1];

    return {
      ...first,
      actionKey: seriesId,
      grouped: true,
      lastDate: last.date,
      repeatSummary: formatRepeatDaysFromItems(sortedItems),
      effectiveColor: getStoredItemColor("schedule", first),
      status:
        type === "event"
          ? sortedItems.every((item) => item.status === "done")
            ? "done"
            : "pending"
          : "pending",
    };
  });

  return [...grouped, ...singles].sort(compareByDateTime);
}

function countGroupedItemsOnDate(type, date) {
  const seriesIds = new Set();
  let count = 0;

  state.data.schedule
    .filter((item) => item.type === type && item.date === date)
    .forEach((item) => {
      if (!item.seriesId) {
        count += 1;
        return;
      }

      seriesIds.add(item.seriesId);
    });

  return count + seriesIds.size;
}

function renderCollection({ target, items, emptyMessage, config }) {
  if (target.id === "event-list") {
    let pastSection = document.querySelector("#event-past-section");
    if (!pastSection) {
      pastSection = document.createElement("details");
      pastSection.id = "event-past-section";
      pastSection.className = "completed-section";
      pastSection.innerHTML = '<summary>Past events <span id="event-past-count"></span></summary><div id="event-past-list" class="item-list"></div>';
      target.after(pastSection);
    }
    const past = items.filter((item) => isScheduleGroupPast(item, "event"));
    document.querySelector("#event-past-count").textContent = `(${past.length})`;
    renderCollection({ target: document.querySelector("#event-past-list"), items: past,
      emptyMessage: "No past events.", config });
    items = items.filter((item) => !isScheduleGroupPast(item, "event"));
    if (!items.length && past.length) emptyMessage = "No upcoming events. Previous events are in Past events below.";
  }
  if (["homework-list", "exam-list", "reminder-list"].includes(target.id)) {
    const kind = target.id.replace("-list", "");
    const completed = items.filter((item) => item.status === "done");
    document.querySelector(`#${kind}-completed-count`).textContent = `(${completed.length})`;
    renderCollection({
      target: document.querySelector(`#${kind}-completed-list`),
      items: completed,
      emptyMessage: "No completed items yet.",
      config,
    });
    items = items.filter((item) => item.status !== "done");
    if (!items.length && completed.length) emptyMessage = "You’re all caught up. Finished items are in Completed below.";
  }
  target.innerHTML = "";

  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = emptyMessage;
    target.appendChild(empty);
    return;
  }

  items.forEach((item) => {
    const fragment = elements.itemTemplate.content.cloneNode(true);
    const card = fragment.querySelector(".item-card");
    const category = fragment.querySelector(".item-category");
    const title = fragment.querySelector(".item-title");
    const meta = fragment.querySelector(".item-meta");
    const notes = fragment.querySelector(".item-notes");
    const editButton = fragment.querySelector(".edit-button");
    const deleteButton = fragment.querySelector(".delete-button");
    const statusButton = fragment.querySelector(".status-button");

    category.textContent = config.category;
    title.textContent = item.title;
    meta.textContent = config.meta(item);
    meta.insertAdjacentHTML("beforeend", buildLocationMapLinks(item.location));
    notes.textContent = config.notes(item) || "No notes";
    if(target.id === 'class-list'){
      const next=v2NextAssignment(item.title), due=document.createElement('div');due.className='v2-class-due';
      due.innerHTML=next?`<span class="panel-label">${next.date<todayString()?'Overdue assignment':'Next assignment'}</span><strong>${escapeHtml(next.title)}</strong><small>${escapeHtml(formatShortDate(next.date))}${next.time?' · '+escapeHtml(formatTime(next.time)):''}</small>`:'<span class="panel-label">Next assignment</span><strong>All caught up</strong><small>No pending assignments.</small>';
      if(next){const button=document.createElement('button');button.type='button';button.className='small-button';button.textContent='View assignment';button.onclick=()=>{const detail=getItemsForDate(next.date).find(i=>i.kind==='homework'&&i.sourceId===next.id);if(detail)openCalendarItemDetails(detail,next.date)};due.append(button)}
      notes.after(due);
    }
    applyItemColor(card, item.effectiveColor || item.color);
    card.classList.toggle("is-complete", config.category !== "Event" && item.status === "done");

    if (config.onStudy && item.status !== "done" && item.date >= todayString()) {
      const studyButton = document.createElement("button");
      studyButton.type = "button";
      studyButton.className = "small-button study-plan-button";
      studyButton.textContent = "Create a study plan";
      studyButton.addEventListener("click", () => config.onStudy(item.id));
      editButton.before(studyButton);
    }

    const actionKey = item.actionKey || item.id;
    editButton.addEventListener("click", () => config.onEdit(actionKey));
    deleteButton.addEventListener("click", () => config.onDelete(actionKey));

    if (config.onToggleStatus) {
      statusButton.hidden = false;
      statusButton.classList.remove("small-button");
      statusButton.classList.add("todo-check", "collection-status-check");
      statusButton.textContent = item.status === "done" ? "✓" : "";
      statusButton.setAttribute("aria-pressed", String(item.status === "done"));
      statusButton.setAttribute("aria-label", `${item.status === "done" ? "Mark pending" : "Mark done"}: ${item.title}`);
      statusButton.addEventListener("click", () => config.onToggleStatus(actionKey));
    }

    target.appendChild(card);
  });
}

function saveClassItem() {
  const editingSeriesId = elements.classForm.dataset.seriesId || "";
  const id = elements.classId.value || crypto.randomUUID();
  const item = {
    id,
    title: elements.classTitle.value.trim(),
    date: elements.classDate.value,
    type: "class",
    repeatMode: elements.classRepeatMode.value,
    start: elements.classStart.value,
    end: elements.classEnd.value,
    location: elements.classLocation.value.trim(),
    color: normalizeColor(elements.classColor.value, "#7eaed6"),
    matchSourceKey: getMatchSourceValue("class"),
    ...readItemPushSettings("class", 15),
    notes: elements.classNotes.value.trim(),
  };

  if (elements.classOnline.checked) {
    if (!item.title) return;
    state.data.schedule = state.data.schedule.filter((entry) => entry.id !== id && entry.seriesId !== editingSeriesId);
    const existing = state.data.courses.find((course) => course.id === id);
    const term = UniPlanTerms.savedTerms(state.data.settings).find((entry) =>
      UniPlanTerms.contains(entry, item.date || todayString(), entry.finalsEnd || entry.end));
    const course = { ...existing, id, title: item.title, color: item.color, notes: item.notes, online: true, termId: existing?.termId || term?.id };
    upsertItem(state.data.courses, course);
    persistAndRender();
    resetClassForm();
    return;
  }

  if (!item.title || !item.date || !item.start || !item.end) {
    return;
  }

  state.data.courses = state.data.courses.filter((course) => course.id !== id);

  if (item.end <= item.start) {
    window.alert("End time needs to be after the start time.");
    return;
  }

  const repeatedItems = elements.classRepeat.checked
    ? buildRepeatedScheduleItems(item, "class", editingSeriesId) : null;
  if (elements.classRepeat.checked && !repeatedItems) return;

  if (editingSeriesId) {
    state.data.schedule = state.data.schedule.filter(
      (entry) => !(entry.type === "class" && entry.seriesId === editingSeriesId),
    );

    if (elements.classRepeat.checked) {
      if (!repeatedItems) {
        return;
      }

      state.data.schedule.push(...repeatedItems);
    } else {
      state.data.schedule.push({
        ...item,
        id,
      });
    }
  } else if (elements.classRepeat.checked) {
    if (!repeatedItems) {
      return;
    }

    state.data.schedule = state.data.schedule.filter((entry) => entry.id !== id);
    state.data.schedule.push(...repeatedItems);
  } else {
    upsertItem(state.data.schedule, item);
  }

  state.selectedDate = item.date;
  state.visibleMonth = startOfMonth(item.date);
  persistAndRender();
  resetClassForm();
}

function readItemPushSettings(kind, defaultLead) {
  const input = document.querySelector(`#${kind}-push-minutes`);
  const preset = document.querySelector(`#${kind}-push-preset`)?.value;
  const custom = preset !== "off" && !["day", "threeDays", "week", "month"].includes(preset);
  return {
    pushUseDefault: preset === "default",
    pushLeadMinutes: custom ? (input ? (input.value === "" ? null : Number(input.value)) : defaultLead) : null,
    pushLeadPreset: !custom && preset !== "off" ? preset : null,
    pushTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  };
}

function setItemPushLead(kind, item, defaultLead) {
  const input = document.querySelector(`#${kind}-push-minutes`);
  const select = document.querySelector(`#${kind}-push-preset`);
  if (!input || !select) return;
  const lead = item.pushLeadMinutes === undefined ? defaultLead : item.pushLeadMinutes;
  select.value = item.pushUseDefault || (!kind.startsWith("default-") && item.pushLeadMinutes === undefined && !item.pushLeadPreset)
    ? "default" : item.pushLeadPreset || (item.pushLeadMinutes === undefined && kind === "exam" ? "day" : lead === null ? "off" : "custom");
  input.value = lead ?? defaultLead;
  syncItemPushFields(kind);
}

function syncItemPushFields(kind) {
  const select = document.querySelector(`#${kind}-push-preset`);
  const input = document.querySelector(`#${kind}-push-minutes`);
  const custom = document.querySelector(`#${kind}-push-custom`);
  if (!select || !input || !custom) return;
  custom.hidden = select.value !== "custom";
  input.disabled = custom.hidden;
}

function saveEventItem() {
  const editingSeriesId = elements.eventForm.dataset.seriesId || "";
  const id = elements.eventId.value || crypto.randomUUID();
  const status = getExistingStatus(state.data.schedule, elements.eventId.value);
  const item = {
    id,
    title: elements.eventTitle.value.trim(),
    date: elements.eventDate.value,
    type: "event",
    repeatMode: elements.eventRepeatMode.value,
    start: elements.eventStart.value,
    end: elements.eventEnd.value,
    location: elements.eventLocation.value.trim(),
    color: normalizeColor(elements.eventColor.value, "#7eaed6"),
    status,
    completedAt: getExistingCompletedAt(
      state.data.schedule.filter((entry) => entry.type === "event"),
      elements.eventId.value,
      status,
    ),
    matchSourceKey: getMatchSourceValue("event"),
    ...readItemPushSettings("event", 15),
    notes: elements.eventNotes.value.trim(),
  };

  if (!item.title || !item.date || !item.start || !item.end) {
    return;
  }

  if (item.end <= item.start) {
    window.alert("End time needs to be after the start time.");
    return;
  }

  const repeatedItems = elements.eventRepeat.checked
    ? buildRepeatedScheduleItems(item, "event", editingSeriesId) : null;
  if (elements.eventRepeat.checked && !repeatedItems) return;

  if (editingSeriesId) {
    state.data.schedule = state.data.schedule.filter(
      (entry) => !(entry.type === "event" && entry.seriesId === editingSeriesId),
    );

    if (elements.eventRepeat.checked) {
      if (!repeatedItems) {
        return;
      }

      state.data.schedule.push(...repeatedItems);
    } else {
      state.data.schedule.push({
        ...item,
        id,
      });
    }
  } else if (elements.eventRepeat.checked) {
    if (!repeatedItems) {
      return;
    }

    state.data.schedule = state.data.schedule.filter((entry) => entry.id !== id);
    state.data.schedule.push(...repeatedItems);
  } else {
    upsertItem(state.data.schedule, item);
  }

  state.selectedDate = item.date;
  state.visibleMonth = startOfMonth(item.date);
  persistAndRender();
  resetEventForm();
}

function saveHomework() {
  const editingSeriesId = elements.homeworkForm.dataset.seriesId || "";
  const id = elements.homeworkId.value || crypto.randomUUID();
  const item = {
    id,
    title: elements.homeworkTitle.value.trim(),
    course: elements.homeworkClass.value.trim(),
    date: elements.homeworkDate.value,
    time: elements.homeworkTime.value,
    status: elements.homeworkStatus.value,
    completedAt: getExistingCompletedAt(
      state.data.homework,
      elements.homeworkId.value,
      elements.homeworkStatus.value,
    ),
    color: colorForSelectedClass(elements.homeworkClass.value, normalizeColor(elements.homeworkColor.value, "#7eaed6")),
    priority: elements.homeworkPriority.checked,
    repeatMode: elements.homeworkRepeatMode.value,
    matchSourceKey: getMatchSourceValue("homework"),
    ...readItemPushSettings("homework", 60),
    notes: elements.homeworkNotes.value.trim(),
  };

  if (!item.title || !item.course || !item.date) {
    return;
  }

  const repeatedItems = elements.homeworkRepeat.checked
    ? buildRepeatedCollectionItems(item, "homework", editingSeriesId) : null;
  if (elements.homeworkRepeat.checked && !repeatedItems) return;

  if (editingSeriesId) {
    state.data.homework = state.data.homework.filter((entry) => entry.seriesId !== editingSeriesId);

    if (elements.homeworkRepeat.checked) {
      if (!repeatedItems) {
        return;
      }

      state.data.homework.push(...repeatedItems);
    } else {
      state.data.homework.push({
        ...item,
        id,
      });
    }
  } else if (elements.homeworkRepeat.checked) {
    if (!repeatedItems) {
      return;
    }

    state.data.homework = state.data.homework.filter((entry) => entry.id !== id);
    state.data.homework.push(...repeatedItems);
  } else {
    upsertItem(state.data.homework, item);
  }

  state.selectedDate = item.date;
  state.visibleMonth = startOfMonth(item.date);
  persistAndRender();
  resetHomeworkForm();
}

function saveExam() {
  const id = elements.examId.value || crypto.randomUUID();
  const status = getExistingStatus(state.data.exams, elements.examId.value);
  const item = {
    id,
    title: elements.examTitle.value.trim(),
    course: elements.examCourse.value.trim(),
    date: elements.examDate.value,
    time: elements.examTime.value,
    color: colorForSelectedClass(elements.examCourse.value, normalizeColor(elements.examColor.value, "#7eaed6")),
    priority: elements.examPriority.checked,
    status,
    completedAt: getExistingCompletedAt(state.data.exams, elements.examId.value, status),
    matchSourceKey: getMatchSourceValue("exam"),
    ...readItemPushSettings("exam", 1440),
    notes: elements.examNotes.value.trim(),
  };

  if (!item.title || !item.course || !item.date) {
    return;
  }

  upsertItem(state.data.exams, item);
  state.selectedDate = item.date;
  state.visibleMonth = startOfMonth(item.date);
  persistAndRender();
  resetExamForm();
}

function saveReminder() {
  const editingSeriesId = elements.reminderForm.dataset.seriesId || "";
  const id = elements.reminderId.value || crypto.randomUUID();
  const status = getExistingStatus(state.data.reminders, elements.reminderId.value);
  const item = {
    id,
    title: elements.reminderTitle.value.trim(),
    date: elements.reminderDate.value,
    time: elements.reminderTime.value,
    color: normalizeColor(elements.reminderColor.value, "#7eaed6"),
    priority: elements.reminderPriority.checked,
    status,
    completedAt: getExistingCompletedAt(state.data.reminders, elements.reminderId.value, status),
    repeatMode: elements.reminderRepeatMode.value,
    matchSourceKey: getMatchSourceValue("reminder"),
    ...readItemPushSettings("reminder", 15),
    notes: elements.reminderNotes.value.trim(),
  };

  if (!item.title || !item.date) {
    return;
  }

  const repeatedItems = elements.reminderRepeat.checked
    ? buildRepeatedCollectionItems(item, "reminder", editingSeriesId) : null;
  if (elements.reminderRepeat.checked && !repeatedItems) return;

  if (editingSeriesId) {
    state.data.reminders = state.data.reminders.filter((entry) => entry.seriesId !== editingSeriesId);

    if (elements.reminderRepeat.checked) {
      if (!repeatedItems) {
        return;
      }

      state.data.reminders.push(...repeatedItems);
    } else {
      state.data.reminders.push({
        ...item,
        id,
      });
    }
  } else if (elements.reminderRepeat.checked) {
    if (!repeatedItems) {
      return;
    }

    state.data.reminders = state.data.reminders.filter((entry) => entry.id !== id);
    state.data.reminders.push(...repeatedItems);
  } else {
    upsertItem(state.data.reminders, item);
  }

  state.selectedDate = item.date;
  state.visibleMonth = startOfMonth(item.date);
  persistAndRender();
  resetReminderForm();
}

function editHomework(id, inline = false) {
  const directMatch = state.data.homework.find((entry) => entry.id === id);
  if (!directMatch) {
    return;
  }

  const matches = directMatch.seriesId
    ? state.data.homework.filter((entry) => entry.seriesId === directMatch.seriesId)
    : [directMatch];
  const sortedMatches = [...matches].sort(compareByDateTime);
  const item = sortedMatches[0];

  if (!inline) {
    setActiveTab("homework");
    openMobileAddForm("homework");
  }
  elements.homeworkForm.dataset.seriesId = item.seriesId || "";
  elements.homeworkId.value = item.id;
  elements.homeworkTitle.value = item.title;
  elements.homeworkClass.value = item.course;
  elements.homeworkDate.value = item.date;
  elements.homeworkTime.value = item.time || "";
  elements.homeworkStatus.value = item.status;
  elements.homeworkColor.value = normalizeColor(item.color, "#7eaed6");
  elements.homeworkPriority.checked = Boolean(item.priority);
  setMatchSelection("homework", item.matchSourceKey || "");
  elements.homeworkRepeat.checked = Boolean(item.seriesId);
  elements.homeworkRepeatMode.value = item.repeatMode || "weekly";
  elements.homeworkRepeatForever.checked = Boolean(item.repeatForever);
  elements.homeworkRepeatUntil.value = item.seriesId
    ? item.repeatForever
      ? ""
      : sortedMatches[sortedMatches.length - 1].date
    : "";
  setRepeatDaysFromSeries("homework", sortedMatches);
  toggleRepeatOptions("homework");
  setItemPushLead("homework", item, 60);
  elements.homeworkNotes.value = item.notes || "";
}

function editExam(id, inline = false) {
  const item = state.data.exams.find((entry) => entry.id === id);
  if (!item) {
    return;
  }

  if (!inline) {
    setActiveTab("exams");
    openMobileAddForm("exams");
  }
  elements.examId.value = item.id;
  elements.examTitle.value = item.title;
  elements.examCourse.value = item.course;
  elements.examDate.value = item.date;
  elements.examTime.value = item.time || "";
  elements.examColor.value = normalizeColor(item.color, "#7eaed6");
  elements.examPriority.checked = Boolean(item.priority);
  setMatchSelection("exam", item.matchSourceKey || "");
  setItemPushLead("exam", item, 1440);
  elements.examNotes.value = item.notes || "";
}

function editClassItem(id, inline = false) {
  const onlineCourse = state.data.courses.find((item) => item.id === id);
  if (onlineCourse) {
    setActiveTab("classes");
    openMobileAddForm("classes");
    resetClassForm();
    elements.classId.value = onlineCourse.id;
    elements.classTitle.value = onlineCourse.title;
    elements.classColor.value = normalizeColor(onlineCourse.color, "#7eaed6");
    elements.classNotes.value = onlineCourse.notes || "";
    elements.classOnline.checked = true;
    toggleOnlineClassFields();
    return;
  }
  const matches = state.data.schedule.filter(
    (entry) => entry.type === "class" && (entry.id === id || entry.seriesId === id),
  );
  if (!matches.length) {
    return;
  }

  const sortedMatches = [...matches].sort(compareByDateTime);
  const item = sortedMatches[0];

  if (!inline) {
    setActiveTab("classes");
    openMobileAddForm("classes");
  }
  elements.classOnline.checked = false;
  toggleOnlineClassFields();
  elements.classForm.dataset.seriesId = item.seriesId || "";
  elements.classId.value = item.id;
  elements.classTitle.value = item.title;
  elements.classDate.value = item.date;
  elements.classStart.value = item.start;
  elements.classEnd.value = item.end;
  elements.classLocation.value = item.location || "";
  elements.classColor.value = normalizeColor(item.color, "#7eaed6");
  setMatchSelection("class", item.matchSourceKey || "");
  elements.classRepeat.checked = Boolean(item.seriesId);
  elements.classRepeatMode.value = item.repeatMode || "weekly";
  elements.classRepeatForever.checked = Boolean(item.repeatForever);
  elements.classRepeatUntil.value = item.seriesId
    ? item.repeatForever
      ? ""
      : sortedMatches[sortedMatches.length - 1].date
    : "";
  setRepeatDaysFromSeries("class", sortedMatches);
  toggleRepeatOptions("class");
  setItemPushLead("class", item, 15);
  elements.classNotes.value = item.notes || "";
}

function editEventItem(id, inline = false) {
  const matches = state.data.schedule.filter(
    (entry) => entry.type === "event" && (entry.id === id || entry.seriesId === id),
  );
  if (!matches.length) {
    return;
  }

  const sortedMatches = [...matches].sort(compareByDateTime);
  const item = sortedMatches[0];

  if (!inline) {
    setActiveTab("events");
    openMobileAddForm("events");
  }
  elements.eventForm.dataset.seriesId = item.seriesId || "";
  elements.eventId.value = item.id;
  elements.eventTitle.value = item.title;
  elements.eventDate.value = item.date;
  elements.eventStart.value = item.start;
  elements.eventEnd.value = item.end;
  elements.eventLocation.value = item.location || "";
  elements.eventColor.value = normalizeColor(item.color, "#7eaed6");
  setMatchSelection("event", item.matchSourceKey || "");
  elements.eventRepeat.checked = Boolean(item.seriesId);
  elements.eventRepeatMode.value = item.repeatMode || "weekly";
  elements.eventRepeatForever.checked = Boolean(item.repeatForever);
  elements.eventRepeatUntil.value = item.seriesId
    ? item.repeatForever
      ? ""
      : sortedMatches[sortedMatches.length - 1].date
    : "";
  setRepeatDaysFromSeries("event", sortedMatches);
  toggleRepeatOptions("event");
  setItemPushLead("event", item, 15);
  elements.eventNotes.value = item.notes || "";
}

function editReminder(id, inline = false) {
  const matches = state.data.reminders.filter(
    (entry) => entry.id === id || entry.seriesId === id,
  );
  if (!matches.length) {
    return;
  }

  const sortedMatches = [...matches].sort(compareByDateTime);
  const item = sortedMatches[0];

  if (!inline) {
    setActiveTab("reminders");
    openMobileAddForm("reminders");
  }
  elements.reminderForm.dataset.seriesId = item.seriesId || "";
  elements.reminderId.value = item.id;
  elements.reminderTitle.value = item.title;
  elements.reminderDate.value = item.date;
  elements.reminderTime.value = item.time || "";
  elements.reminderColor.value = normalizeColor(item.color, "#7eaed6");
  elements.reminderPriority.checked = Boolean(item.priority);
  setMatchSelection("reminder", item.matchSourceKey || "");
  elements.reminderRepeat.checked = Boolean(item.seriesId);
  elements.reminderRepeatMode.value = item.repeatMode || "weekly";
  elements.reminderRepeatForever.checked = Boolean(item.repeatForever);
  elements.reminderRepeatUntil.value = item.seriesId
    ? item.repeatForever
      ? ""
      : sortedMatches[sortedMatches.length - 1].date
    : "";
  setRepeatDaysFromSeries("reminder", sortedMatches);
  toggleRepeatOptions("reminder");
  setItemPushLead("reminder", item, 15);
  elements.reminderNotes.value = item.notes || "";
}

function deleteHomework(id) {
  const match = state.data.homework.find((item) => item.id === id || item.seriesId === id);
  const seriesId = match?.seriesId || (state.data.homework.some((item) => item.seriesId === id) ? id : "");
  state.data.homework = state.data.homework.filter((item) => seriesId ? item.seriesId !== seriesId : item.id !== id);
  persistAndRender();
  resetHomeworkForm();
}

function toggleHomeworkStatus(id) {
  const item = state.data.homework.find((entry) => entry.id === id);
  if (!item) {
    return;
  }

  setItemStatus(item, item.status === "done" ? "pending" : "done");
  persistAndRender();
}

function deleteExam(id) {
  state.data.exams = state.data.exams.filter((item) => item.id !== id);
  persistAndRender();
  resetExamForm();
}

function toggleExamStatus(id) {
  const item = state.data.exams.find((entry) => entry.id === id);
  if (!item) {
    return;
  }

  setItemStatus(item, item.status === "done" ? "pending" : "done");
  persistAndRender();
}

function deleteReminder(id) {
  const match = state.data.reminders.find((item) => item.id === id || item.seriesId === id);
  const seriesId = match?.seriesId || (state.data.reminders.some((item) => item.seriesId === id) ? id : "");
  state.data.reminders = state.data.reminders.filter((item) => seriesId ? item.seriesId !== seriesId : item.id !== id);
  persistAndRender();
  resetReminderForm();
}

function toggleReminderStatus(id) {
  const directMatch = state.data.reminders.find((entry) => entry.id === id);
  if (directMatch) {
    setItemStatus(directMatch, directMatch.status === "done" ? "pending" : "done");
    persistAndRender();
    return;
  }

  const seriesMatches = state.data.reminders
    .filter((entry) => entry.seriesId === id)
    .sort(compareByDateTime);

  if (!seriesMatches.length) {
    return;
  }

  const target =
    seriesMatches.find((item) => item.date === state.selectedDate && item.status !== "done") ||
    seriesMatches.find((item) => item.status !== "done") ||
    seriesMatches[0];

  const nextStatus = target.status === "done" ? "pending" : "done";
  setItemStatus(target, nextStatus);

  if (nextStatus === "done") {
    const nextItem = seriesMatches.find(
      (item) => item.id !== target.id && item.date > target.date && item.status !== "done",
    );

    if (nextItem) {
      state.selectedDate = nextItem.date;
      state.visibleMonth = startOfMonth(nextItem.date);
    }
  }

  persistAndRender();
}

function deleteClassItem(id) {
  if (state.data.courses.some((item) => item.id === id)) {
    state.data.courses = state.data.courses.filter((item) => item.id !== id);
    persistAndRender();
    resetClassForm();
    return;
  }
  deleteScheduleEntryOrSeries(id, "class");
  persistAndRender();
  resetClassForm();
}

function deleteEventItem(id, scope = "occurrence") {
  deleteScheduleEntryOrSeries(id, "event", scope);
  persistAndRender();
  resetEventForm();
}

function deleteScheduleEntryOrSeries(id, type, scope = "series") {
  const match = state.data.schedule.find((item) => item.type === type && (item.id === id || item.seriesId === id));
  const seriesId = match?.seriesId || (state.data.schedule.some((item) => item.type === type && item.seriesId === id) ? id : "");
  state.data.schedule = state.data.schedule.filter((item) => {
    if (item.type !== type) return true;
    return seriesId && (scope === "series" || id === seriesId) ? item.seriesId !== seriesId : item.id !== id;
  });
}

function toggleStudySessionStatus(id) {
  const item=state.data.schedule.find(entry=>entry.id===id&&entry.studySessionId);
  if(!item)return;
  setItemStatus(item,item.status==='done'?'pending':'done');persistAndRender();
}

function toggleEventStatus(id) {
  const matches = state.data.schedule.filter(
    (entry) => entry.type === "event" && (entry.id === id || entry.seriesId === id),
  );
  if (!matches.length) {
    return;
  }

  const nextStatus = matches.every((item) => item.status === "done") ? "pending" : "done";
  matches.forEach((item) => {
    setItemStatus(item, nextStatus);
  });
  persistAndRender();
}

function getScheduleDeleteTarget(id, type) {
  const directMatch = state.data.schedule.find((item) => item.id === id && item.type === type);
  if (directMatch) {
    return directMatch.id;
  }

  const seriesMatches = state.data.schedule
    .filter((item) => item.seriesId === id && item.type === type)
    .sort(compareByDateTime);

  if (!seriesMatches.length) {
    return id;
  }

  const selectedDayMatch = seriesMatches.find((item) => item.date === state.selectedDate);
  return (selectedDayMatch || seriesMatches[0]).id;
}

function getCollectionDeleteTarget(collection, id) {
  const directMatch = collection.find((item) => item.id === id);
  if (directMatch) {
    return directMatch.id;
  }

  const seriesMatches = collection.filter((item) => item.seriesId === id).sort(compareByDateTime);
  if (!seriesMatches.length) {
    return id;
  }

  const selectedDayMatch = seriesMatches.find((item) => item.date === state.selectedDate);
  return (selectedDayMatch || seriesMatches[0]).id;
}

function setActiveTab(tabId) {
  state.activeTab = tabId;
  renderTabs();
}

function prefillForms(forceSelectedDate = false) {
  if (forceSelectedDate || !elements.classDate.value) {
    elements.classDate.value = state.selectedDate;
  }

  if (forceSelectedDate || !elements.eventDate.value) {
    elements.eventDate.value = state.selectedDate;
  }

  if (forceSelectedDate || !elements.homeworkDate.value) {
    elements.homeworkDate.value = state.selectedDate;
  }

  if (forceSelectedDate || !elements.reminderDate.value) {
    elements.reminderDate.value = state.selectedDate;
  }

  if (forceSelectedDate || !elements.examDate.value) {
    elements.examDate.value = state.selectedDate;
  }

  syncRepeatSelectionWithDate("class");
  syncRepeatSelectionWithDate("event");
  syncRepeatSelectionWithDate("homework");
  syncRepeatSelectionWithDate("reminder");
}

function renderColorMatchOptions() {
  renderClassCourseOptions();
  const sources = getColorSourceItems().filter((source, index, all) =>
    all.findIndex((candidate) => candidate.label.trim().toLowerCase() === source.label.trim().toLowerCase()) === index,
  );

  COLOR_MATCH_PREFIXES.forEach((prefix) => {
    const select = getElementByPrefix(prefix, "MatchSource");
    const currentValue = select.value;
    select.innerHTML = '<option value="">Select a saved plan</option>';

    sources.forEach((source) => {
      const option = document.createElement("option");
      option.value = source.key;
      option.textContent = source.label;
      select.appendChild(option);
    });

    if (sources.some((source) => source.key === currentValue)) {
      select.value = currentValue;
    }

    toggleMatchOptions(prefix);
  });
}

function resetClassForm() {
  elements.classForm.reset();
  syncItemPushFields("class");
  toggleOnlineClassFields();
  delete elements.classForm.dataset.seriesId;
  elements.classId.value = "";
  elements.classDate.value = state.selectedDate;
  elements.classColor.value = "#7eaed6";
  setMatchSelection("class", "");
  elements.classRepeat.checked = false;
  elements.classRepeatMode.value = "weekly";
  elements.classRepeatUntil.value = "";
  elements.classRepeatForever.checked = false;
  clearRepeatDays("class");
  toggleRepeatOptions("class");
}

function toggleOnlineClassFields() {
  const online = elements.classOnline.checked;
  elements.onlineClassHint.hidden = !online;
  elements.classDateLocationRow.hidden = online;
  elements.classTimeRow.hidden = online;
  elements.classRepeatBox.hidden = online;
  elements.classDate.required = !online;
  elements.classStart.required = !online;
  elements.classEnd.required = !online;
  if (online) elements.classRepeat.checked = false;
}

function resetEventForm() {
  elements.eventForm.reset();
  syncItemPushFields("event");
  delete elements.eventForm.dataset.seriesId;
  elements.eventId.value = "";
  elements.eventDate.value = state.selectedDate;
  elements.eventColor.value = "#7eaed6";
  setMatchSelection("event", "");
  elements.eventRepeat.checked = false;
  elements.eventRepeatMode.value = "weekly";
  elements.eventRepeatUntil.value = "";
  elements.eventRepeatForever.checked = false;
  clearRepeatDays("event");
  toggleRepeatOptions("event");
}

function resetHomeworkForm() {
  elements.homeworkForm.reset();
  syncItemPushFields("homework");
  delete elements.homeworkForm.dataset.seriesId;
  elements.homeworkId.value = "";
  elements.homeworkDate.value = state.selectedDate;
  elements.homeworkStatus.value = "pending";
  elements.homeworkColor.value = "#7eaed6";
  setMatchSelection("homework", "");
  elements.homeworkRepeat.checked = false;
  elements.homeworkRepeatMode.value = "weekly";
  elements.homeworkRepeatUntil.value = "";
  elements.homeworkRepeatForever.checked = false;
  clearRepeatDays("homework");
  toggleRepeatOptions("homework");
}

function resetExamForm() {
  elements.examForm.reset();
  syncItemPushFields("exam");
  elements.examId.value = "";
  elements.examDate.value = state.selectedDate;
  elements.examColor.value = "#7eaed6";
  setMatchSelection("exam", "");
}

function resetReminderForm() {
  elements.reminderForm.reset();
  syncItemPushFields("reminder");
  delete elements.reminderForm.dataset.seriesId;
  elements.reminderId.value = "";
  elements.reminderDate.value = state.selectedDate;
  elements.reminderColor.value = "#7eaed6";
  setMatchSelection("reminder", "");
  elements.reminderRepeat.checked = false;
  elements.reminderRepeatMode.value = "weekly";
  elements.reminderRepeatUntil.value = "";
  elements.reminderRepeatForever.checked = false;
  clearRepeatDays("reminder");
  toggleRepeatOptions("reminder");
}

function isCanvasFeedUrl(value) {
  return typeof value === "string" && /^https:\/\/[^/]+\.instructure\.com\/feeds\/calendars\/[^/]+\.ics(?:\?.*)?$/i.test(value);
}

async function saveSettings() {
  const notificationPreference =
    elements.notificationPreference.find((input) => input.checked)?.value || "email";
  const notificationFrequency =
    elements.notificationFrequency.find((input) => input.checked)?.value || "daily";
  const currentSettings = getSettings();
  const canvasShortcutInput = elements.settingsCanvasShortcutUrl.value.trim();
  const canvasShortcutUrl = normalizeCanvasShortcutUrl(canvasShortcutInput);
  if (canvasShortcutInput && !canvasShortcutUrl) {
    elements.settingsStatus.textContent = "Enter a complete secure Canvas link beginning with https://.";
    elements.settingsCanvasShortcutUrl.focus();
    return;
  }

  if (elements.settingsCanvasFeed.value.trim() && !isCanvasFeedUrl(elements.settingsCanvasFeed.value.trim())) {
    elements.settingsStatus.textContent = "Enter a valid Canvas calendar feed ending in .ics.";
    return;
  }
  state.data.settings = {
    ...currentSettings,
    theme: currentSettings.theme,
    customization: currentSettings.customization,
    pushDefaults: Object.fromEntries(["class", "event", "homework", "exam", "reminder"].map((kind) => [
      kind, readItemPushSettings("default-" + kind, kind === "homework" ? 60 : kind === "exam" ? 1440 : 15),
    ])),
    name: elements.settingsName.value.trim(),
    email: elements.settingsEmail.value.trim(),
    phone: elements.settingsPhone.value.trim(),
    widgetPreferences: {
      defaultView: elements.widgetDefaultView.value,
      startScreen: elements.scriptableStartScreen.value,
      plannerUrl: elements.widgetPlannerUrl.value.trim(),
      daysAhead: elements.widgetDaysAhead.value === "all" ? "all" : Number(elements.widgetDaysAhead.value),
      itemLimit: elements.widgetItemLimit.value === "auto" ? "auto" : Number(elements.widgetItemLimit.value),
      itemLimitMode: elements.widgetItemLimit.value === "auto" ? "auto" : "manual",
      classes: elements.widgetShowClasses.checked,
      homework: elements.widgetShowHomework.checked,
      events: elements.widgetShowEvents.checked,
      exams: elements.widgetShowExams.checked,
      reminders: elements.widgetShowReminders.checked,
    },
    notificationPreference,
    academicCalendar: currentSettings.academicCalendar,
    notificationSchedule: {
      ...currentSettings.notificationSchedule,
      frequency: notificationFrequency,
      homework: elements.notifyHomework.checked,
      events: elements.notifyEvents.checked,
      classes: elements.notifyClasses.checked,
      exams: elements.notifyExams.checked,
      reminders: elements.notifyReminders.checked,
      dayScheduler: elements.notifyDayScheduler.checked,
      schoolAccounts: elements.notifySchoolAccounts.checked,
      schoolImports: elements.notifySchoolImports.checked,
      settings: elements.notifySettings.checked,
      calendar: elements.notifyCalendar.checked,
      weeklyScheduleReminder: { enabled: false },
    },
    school: currentSettings.school,
    canvasUrl: currentSettings.canvasUrl,
    schoolUsername: currentSettings.schoolUsername,
    connections: currentSettings.connections,
    schoolAccounts: currentSettings.schoolAccounts,
    canvasFeedUrl: elements.settingsCanvasFeed.value.trim(),
    canvasShortcut: {
      school: elements.settingsCanvasShortcutSchool.value.trim(),
      url: canvasShortcutUrl,
    },
  };

  syncAuthProfileFromSettings();
  saveDataLocally();
  if (cloudSaveTimer) {
    window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  elements.settingsStatus.textContent = "Saving settings and reminder preferences...";
  await saveDataToSupabase();
  scheduleNotificationCheck();
  renderSettings(
    authState.isAuthenticated && authState.userId
      ? lastCloudSyncMessage || "Settings saved."
      : "Settings saved on this device. Log in to sync them with Scriptable.",
  );
}

function resetSettingsForm() {
  state.data.settings = getDefaultSettings();
  saveData();
  renderSettings("Settings cleared.");
}

function renderSettings(statusMessage = "") {
  const settings = getSettings();

  PlannerCustomization.render(settings);
  elements.settingsName.value = settings.name;
  elements.settingsEmail.value = settings.email;
  elements.settingsPhone.value = settings.phone;
  elements.widgetDefaultView.value = settings.widgetPreferences.defaultView;
  elements.scriptableStartScreen.value = settings.widgetPreferences.startScreen;
  elements.widgetPlannerUrl.value = settings.widgetPreferences.plannerUrl || getCurrentPlannerUrl();
  elements.widgetDaysAhead.value = String(settings.widgetPreferences.daysAhead);
  elements.widgetItemLimit.value = String(settings.widgetPreferences.itemLimit);
  elements.widgetShowClasses.checked = settings.widgetPreferences.classes;
  elements.widgetShowHomework.checked = settings.widgetPreferences.homework;
  elements.widgetShowEvents.checked = settings.widgetPreferences.events;
  elements.widgetShowExams.checked = settings.widgetPreferences.exams;
  elements.widgetShowReminders.checked = settings.widgetPreferences.reminders;
  elements.settingsCanvasFeed.value = settings.canvasFeedUrl;
  elements.settingsCanvasShortcutSchool.value = settings.canvasShortcut.school;
  elements.settingsCanvasShortcutUrl.value = settings.canvasShortcut.url;
  renderCanvasShortcut();
  elements.settingsCurrentPassword.value = "";
  elements.settingsNewPassword.value = "";
  elements.notificationPreference.forEach((input) => {
    input.checked = input.value === settings.notificationPreference;
  });
  elements.notificationFrequency.forEach((input) => {
    input.checked = input.value === settings.notificationSchedule.frequency;
  });
  elements.notifyHomework.checked = settings.notificationSchedule.homework;
  elements.notifyEvents.checked = settings.notificationSchedule.events;
  elements.notifyClasses.checked = settings.notificationSchedule.classes;
  elements.notifyExams.checked = settings.notificationSchedule.exams;
  elements.notifyReminders.checked = settings.notificationSchedule.reminders;
  elements.notifyDayScheduler.checked = settings.notificationSchedule.dayScheduler;
  elements.notifySchoolAccounts.checked = settings.notificationSchedule.schoolAccounts;
  elements.notifySchoolImports.checked = settings.notificationSchedule.schoolImports;
  elements.notifySettings.checked = settings.notificationSchedule.settings;
  elements.notifyCalendar.checked = settings.notificationSchedule.calendar;
  for (const kind of ["class", "event", "homework", "exam", "reminder"]) {
    const fallback = kind === "homework" ? 60 : kind === "exam" ? 1440 : 15;
    const value = settings.pushDefaults?.[kind] || (kind === "exam"
      ? { pushLeadPreset: "day", pushLeadMinutes: null }
      : { pushLeadMinutes: fallback });
    setItemPushLead("default-" + kind, value, fallback);
  }

  elements.settingsSummaryTitle.textContent = settings.name || "Your planner";
  elements.settingsSummary.innerHTML = "";

  [
    ["Storage", getStorageStatus()],
    ["Automatic sync", authState.isAuthenticated ? "Within 1 second of changes" : "Available after login"],
    ["Last sync", lastCloudSyncMessage || "Waiting for first sync"],
    ["Canvas calendar", settings.canvasFeedUrl ? "Feed saved" : "Not set up"],
  ].forEach(([label, value]) => {
    const row = document.createElement("div");
    row.className = "settings-summary-row";
    row.innerHTML = `<span>${label}</span><strong>${escapeHtml(value)}</strong>`;
    elements.settingsSummary.appendChild(row);
  });

  renderPasswordSummary();
  elements.settingsStatus.textContent = statusMessage || lastCloudSyncMessage;
}

function getStorageStatus() {
  if (!supabaseClient) {
    return supabaseSetupMessage || "Device only - add Supabase URL and anon key";
  }

  if (!authState.isAuthenticated) {
    return "Cloud ready - log in with the same account";
  }

  return lastCloudSyncMessage || `Cloud sync active for ${authState.profile?.email || "this account"}`;
}

function changeLoginPassword() {
  const nextPassword = elements.settingsNewPassword.value;

  if (!authState.profile) {
    renderSettings("Log in before changing your password.");
    return;
  }

  if (supabaseClient) {
    changeSupabasePassword(nextPassword);
    return;
  }

  elements.settingsStatus.textContent = "Supabase is not connected. Password changes are unavailable.";
}

async function changeSupabasePassword(nextPassword) {
  if (nextPassword.trim().length < 6) {
    elements.settingsStatus.textContent = "New password needs at least 6 characters.";
    elements.settingsNewPassword.focus();
    return;
  }

  elements.settingsChangePassword.disabled = true;
  elements.settingsStatus.textContent = "Updating password...";
  const { error } = await supabaseClient.auth.updateUser({ password: nextPassword });
  elements.settingsChangePassword.disabled = false;

  if (error) {
    elements.settingsStatus.textContent = error.message || "Password update failed.";
    return;
  }

  elements.settingsCurrentPassword.value = "";
  elements.settingsNewPassword.value = "";
  renderSettings("Login password changed.");
}

function renderPasswordSummary() {
  elements.passwordSummary.innerHTML = "";

  const row = document.createElement("div");
  row.className = "settings-summary-row";
  row.innerHTML = `<span>Login password</span><strong>${
    supabaseClient ? "Managed by Supabase" : "Supabase unavailable"
  }</strong>`;
  elements.passwordSummary.appendChild(row);
}

function scheduleNotificationCheck() {
  if (notificationTimer) {
    window.clearInterval(notificationTimer);
  }

  notificationTimer = window.setInterval(checkScheduledNotifications, NOTIFICATION_CHECK_INTERVAL_MS);
  checkScheduledNotifications();
}

function checkScheduledNotifications() {
  const settings = getSettings();
  const schedule = settings.notificationSchedule;

  if (!authState.isAuthenticated || !hasNotificationTopics(schedule) || !isNotificationDue(schedule)) {
    return;
  }

  const title = "UniPlan check-in";
  const message = buildNotificationMessage(schedule);

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body: message });
  } else {
    elements.settingsStatus.textContent = message;
  }

  schedule.lastNotifiedAt = new Date().toISOString();
  state.data.settings = settings;
  saveData();
}

function requestBrowserNotificationPermission() {
  const schedule = getSettings().notificationSchedule;
  if (!hasNotificationTopics(schedule) || !("Notification" in window)) {
    return;
  }

  if (Notification.permission === "default") {
    Notification.requestPermission();
  }
}

function hasNotificationTopics(schedule) {
  return getNotificationTopicLabels(schedule).length > 0;
}

function isNotificationDue(schedule) {
  if (!schedule.lastNotifiedAt) {
    return true;
  }

  const lastNotified = new Date(schedule.lastNotifiedAt);
  if (Number.isNaN(lastNotified.getTime())) {
    return true;
  }

  const now = new Date();
  const nextDue = new Date(lastNotified);

  if (schedule.frequency === "monthly") {
    nextDue.setMonth(nextDue.getMonth() + 1);
  } else if (schedule.frequency === "weekly") {
    nextDue.setDate(nextDue.getDate() + 7);
  } else {
    nextDue.setDate(nextDue.getDate() + 1);
  }

  return now >= nextDue;
}

function buildNotificationMessage(schedule) {
  return `Time to check ${formatList(getNotificationTopicLabels(schedule))}.`;
}

async function syncCanvasCalendarFeed() {
  const feedUrl = elements.settingsCanvasFeed.value.trim();
  if (!/^https:\/\/[^/]+\.instructure\.com\/feeds\/calendars\/[^/]+\.ics(?:\?.*)?$/i.test(feedUrl)) {
    elements.canvasFeedStatus.textContent = "Paste a valid private Canvas calendar feed ending in .ics.";
    return;
  }
  elements.syncCanvasFeed.disabled = true;
  elements.canvasFeedStatus.textContent = "Checking Canvas calendar…";
  try {
    const response = await fetch("/.netlify/functions/canvas-calendar-feed", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await getValidAccessToken()}` },
      body: JSON.stringify({ feedUrl }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Canvas calendar sync failed.");
    const items = parseCanvasCalendarFeed(result.ics || "");
    const classes = getImportableClasses();
    const savedByUid = new Map();
    const savedByNameAndDate = new Map();
    const importedSourceIds = new Set([
      ...state.data.homework.map((item) => item.schoolImportId),
      ...state.data.exams.map((item) => item.schoolImportId),
      ...state.data.reminders.map((item) => item.schoolImportId),
    ].filter(Boolean));
    state.data.homework.forEach((item) => { if (item.canvasFeedUid) savedByUid.set(item.canvasFeedUid, { record: item, kind: "homework" }); });
    state.data.exams.forEach((item) => { if (item.canvasFeedUid) savedByUid.set(item.canvasFeedUid, { record: item, kind: "exam" }); });
    state.data.homework.forEach((item) => savedByNameAndDate.set(courseworkIdentity(item), { record: item, kind: "homework" }));
    state.data.exams.forEach((item) => savedByNameAndDate.set(courseworkIdentity(item), { record: item, kind: "exam" }));
    const reviewItems = items.map((item) => {
      const savedCourseMatches = getSettings().canvasCourseMatches || {};
      const savedCourseTitle = savedCourseMatches[importedCourseKey(item.rawCourse)];
      const savedCourseMatch = classes.find((course) => course.title === savedCourseTitle);
      const match = savedCourseMatch || findMatchingImportedClass(item.courseHint || item.course, classes);
      const saved = savedByUid.get(item.uid) || savedByNameAndDate.get(courseworkIdentity(item));
      const importId = `canvas-feed:${item.uid}`;
      const wasImported = importedSourceIds.has(importId);
      const course = match?.title || saved?.record.course || "";
      const matchedByNameAndDate = saved && courseworkIdentity(saved.record) === courseworkIdentity(item);
      const changed = saved && !matchedByNameAndDate && (saved.record.title !== item.title || saved.record.course !== course || saved.record.date !== item.date || saved.record.time !== item.time || saved.kind !== item.kind);
      const fallbackColor = importedCourseFallbackColor(item.rawCourse, item.kind === "exam" ? "#6d9fd0" : "#7eaed6");
      return { ...item, id: importId, source: "Canvas calendar", course, color: match?.color || saved?.record.color || fallbackColor, matchSourceKey: match?.matchSourceKey, matchedClass: Boolean(match), operation: saved ? (changed ? "update" : "current") : wasImported ? "current" : "add", missingTime: !item.time, notes: `${match ? `Matched Canvas course “${item.rawCourse}” to ${match.title}.` : `Canvas course: ${item.rawCourse}. Choose the correct class before adding.`}${!item.time ? " Canvas did not provide a due time; enter it below." : ""}` };
    });
    const actionableItems = reviewItems.filter((item) => item.operation !== "current");
    schoolImportItems = [...schoolImportItems.filter((item) => item.source !== "Canvas calendar"), ...actionableItems];
    state.data.settings.canvasFeedUrl = feedUrl;
    saveData();
    const newCount = reviewItems.filter((item) => item.operation === "add").length;
    const updateCount = reviewItems.filter((item) => item.operation === "update").length;
    const missingCount = reviewItems.filter((item) => item.missingTime && item.operation !== "current").length;
    const reviewMessage = actionableItems.length
      ? `Canvas found ${newCount} new and ${updateCount} changed item${actionableItems.length === 1 ? "" : "s"}.${missingCount ? ` ${missingCount} need${missingCount === 1 ? "s" : ""} a due time from you.` : ""}`
      : "Everything from Canvas has already been added.";
    renderSchoolImportItems(reviewMessage);
    elements.canvasFeedStatus.textContent = actionableItems.length ? "Canvas results are ready in the School import dropdowns below." : "Everything from Canvas has already been added.";
  } catch (error) {
    elements.canvasFeedStatus.textContent = error.message || "Canvas calendar sync failed.";
  } finally {
    elements.syncCanvasFeed.disabled = false;
  }
}

function parseCanvasCalendarFeed(ics) {
  const unfolded = ics.replace(/\r?\n[ \t]/g, "");
  return unfolded.split("BEGIN:VEVENT").slice(1).map((block) => {
    const readProperty = (name) => {
      const match = block.match(new RegExp(`(?:^|\\n)${name}((?:;[^:\\n]*)*):(.*)`, "i"));
      return match ? { params: match[1] || "", value: match[2].trim() } : null;
    };
    const read = (name) => readProperty(name)?.value || "";
    const decode = (value) => value.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim();
    const summary = decode(read("SUMMARY"));
    const description = decode(read("DESCRIPTION"));
    const uid = read("UID") || `${summary}|${read("DTSTART")}`;
    const due = parseIcsDueDate(readProperty("DUE")) || parseIcsDueDate(readProperty("DTSTART"));
    if (!summary || !due) return null;
    const prefixCourse = summary.match(/^\[([^\]]+)\]\s*(.*)$/);
    const suffixCourse = summary.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
    const describedCourse = description.match(/(?:^|\n)\s*(?:course|context)\s*:\s*([^\n]+)/i);
    const category = decode(read("CATEGORIES"));
    const location = decode(read("LOCATION"));
    const url = decode(read("URL"));
    const rawCourse = (prefixCourse?.[1] || suffixCourse?.[2] || describedCourse?.[1] || category || "Canvas").trim();
    const title = (prefixCourse?.[2] || suffixCourse?.[1] || summary).replace(/^assignment\s*:\s*/i, "").trim();
    const course = rawCourse;
    const kind = /\b(exam|quiz|test|midterm|final)\b/i.test(title) ? "exam" : "homework";
    const courseHint = [rawCourse, category, location, description, url].filter(Boolean).join(" ");
    return { uid, title, course, rawCourse, courseHint, kind, date: due.date, time: due.time };
  }).filter((item) => item && item.date >= todayString());
}

function parseIcsDueDate(property) {
  if (!property?.value) return null;
  const match = property.value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z|[+-]\d{4})?$/i);
  if (!match) return null;
  const [, year, month, day, hour, minute, second = "00", zoneSuffix = ""] = match;
  const isAllDay = !hour || /(?:^|;)VALUE=DATE(?:;|$)/i.test(property.params);
  if (isAllDay) return { date: `${year}-${month}-${day}`, time: "" };

  let instant;
  if (zoneSuffix.toUpperCase() === "Z") {
    instant = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second)));
  } else if (/^[+-]\d{4}$/.test(zoneSuffix)) {
    const sign = zoneSuffix[0] === "+" ? 1 : -1;
    const offsetMinutes = sign * (Number(zoneSuffix.slice(1, 3)) * 60 + Number(zoneSuffix.slice(3, 5)));
    instant = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second)) - offsetMinutes * 60000);
  } else {
    const timeZone = property.params.match(/(?:^|;)TZID=([^;:]+)/i)?.[1]?.replace(/^"|"$/g, "");
    instant = timeZone
      ? dateFromTimeZone(Number(year), Number(month), Number(day), Number(hour), Number(minute), Number(second), timeZone)
      : new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
  }
  if (!instant || Number.isNaN(instant.getTime())) return null;
  return { date: isoDate(instant), time: `${String(instant.getHours()).padStart(2, "0")}:${String(instant.getMinutes()).padStart(2, "0")}` };
}

function dateFromTimeZone(year, month, day, hour, minute, second, timeZone) {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    const desiredUtc = Date.UTC(year, month - 1, day, hour, minute, second);
    let timestamp = desiredUtc;
    for (let pass = 0; pass < 2; pass += 1) {
      const parts = Object.fromEntries(formatter.formatToParts(new Date(timestamp)).filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)]));
      const renderedUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
      timestamp += desiredUtc - renderedUtc;
    }
    return new Date(timestamp);
  } catch (error) {
    return new Date(year, month - 1, day, hour, minute, second);
  }
}

let schoolImportRefreshPromise = null;

function refreshSchoolImports() {
  if (schoolImportRefreshPromise) return schoolImportRefreshPromise;
  schoolImportRefreshPromise = (async () => {
    const settings = getSettings();
    const feedUrl = elements.settingsCanvasFeed.value.trim() || settings.canvasFeedUrl;
    if (!feedUrl) {
      renderSchoolImportItems("Add a Canvas calendar feed in Settings first.");
      return;
    }
    if (feedUrl) {
      elements.settingsCanvasFeed.value = feedUrl;
      await syncCanvasCalendarFeed();
    }
  })().finally(() => { schoolImportRefreshPromise = null; });
  return schoolImportRefreshPromise;
}

function applyImportedClassMatch(item, classes = getImportableClasses()) {
  const match = findMatchingImportedClass(item.courseHint || item.rawCourse || item.course || "", classes);
  if (!match) return item;
  return { ...item, course: match.title, color: match.color, matchedClass: true };
}

function renderSchoolImportItems(statusMessage = "") {
  const importableClasses = getImportableClasses();
  elements.schoolImportPanels.forEach((panel) => {
    const panelKind = panel.dataset.schoolImportPanel;
    const list = panel.querySelector("[data-school-import-list]");
    const status = panel.querySelector("[data-school-import-status]");
    if (statusMessage) status.textContent = statusMessage;
    list.innerHTML = "";
    const visibleItems = schoolImportItems
      .filter((item) => v2ImportMatches(item,panelKind,todayString()))
      .sort(compareByDateTime);
    if (!visibleItems.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state compact-empty-state";
      empty.textContent = `No upcoming ${panelKind === "all" ? "homework or exams" : panelKind === "exam" ? "exams" : "homework"} found.`;
      list.appendChild(empty);
      return;
    }

    visibleItems.forEach((item) => {
    Object.assign(item, applyImportedClassMatch(item, importableClasses));
    const card = document.createElement("article");
    card.className = "item-card school-import-card";
    card.style.setProperty("--school-import-color", item.color || "#7eaed6");
    card.dataset.classMatched = String(Boolean(item.matchedClass));
    const actionLabel = item.operation === "update" ? "Update planner item" : item.operation === "current" ? "Already current" : item.kind === "exam" ? "Add exam" : "Add homework";
    const cardContent = `
      <div class="item-card-top">
        <div>
          <p class="item-category">${escapeHtml(item.source)}</p>
          <h4 class="item-title">${escapeHtml(item.title)}</h4>
        </div>
        <div class="item-actions">
          <button class="small-button add-school-homework" type="button"${item.operation === "current" ? " disabled" : ""}>${actionLabel}</button>
          <button class="small-button add-school-reminder" type="button">Add reminder</button>
        </div>
      </div>
      <p class="item-meta">${escapeHtml(item.course || item.rawCourse || "Class not matched")} • ${formatShortDate(item.date)}${item.time ? ` at ${formatTime(item.time)}` : ""}</p>
      <div class="field-row"><label class="field"><span>Name</span><input data-school-import-title value="${escapeHtml(item.title)}"></label><label class="field"><span>Save as</span><select data-school-import-kind><option value="homework"${item.kind !== "exam" ? " selected" : ""}>Homework</option><option value="exam"${item.kind === "exam" ? " selected" : ""}>Exam or quiz</option></select></label></div><div class="field-row"><label class="field"><span>Class</span><select data-school-import-course><option value="">Choose a class</option>${importableClasses.map((course) => `<option value="${escapeHtml(course.title)}"${course.title === item.course ? " selected" : ""}>${escapeHtml(course.title)}</option>`).join("")}</select></label><label class="field"><span>Due date</span><input data-school-import-date type="date" value="${item.date}"></label><label class="field"><span>Due time${item.missingTime ? " — not provided" : ""}</span><input data-school-import-time type="time" value="${item.time || ""}"></label></div>
      <p class="item-notes">${escapeHtml(item.url || item.notes)}</p>
    `;
    const stateLabel = item.operation === "update" ? "Changed" : item.operation === "current" ? "Current" : "New";
    const stateClass = item.operation === "update" ? " is-changed" : "";
    card.innerHTML = `<details class="school-import-details"><summary><span class="school-import-title-group"><span>${escapeHtml(item.title)}</span><small class="school-import-course">${escapeHtml(item.matchedClass ? item.course : "Choose a class")}</small></span><small class="school-import-state${stateClass}">${formatShortDate(item.date)} · ${stateLabel}</small></summary><div class="school-import-details-body">${cardContent}</div></details>`;

    card.querySelector("[data-school-import-kind]")?.addEventListener("change", (event) => {
      item.kind = event.target.value;
      renderSchoolImportItems(`${item.title} moved to the ${item.kind === "exam" ? "Exams" : "Homework"} import list.`);
    });
    card.querySelector("[data-school-import-title]")?.addEventListener("input", (event) => { item.title = event.target.value; });
    card.querySelector("[data-school-import-date]")?.addEventListener("input", (event) => { item.date = event.target.value; });
    card.querySelector("[data-school-import-time]")?.addEventListener("input", (event) => { item.time = event.target.value; item.missingTime = !item.time; });
    card.querySelector("[data-school-import-course]")?.addEventListener("change", (event) => {
      item.course = event.target.value;
      const match = importableClasses.find((course) => course.title === item.course);
      if (match) {
        const canvasCourseKey = importedCourseKey(item.rawCourse);
        const settings = getSettings();
        settings.canvasCourseMatches = { ...(settings.canvasCourseMatches || {}), [canvasCourseKey]: match.title };
        state.data.settings = settings;
        schoolImportItems.filter((candidate) => importedCourseKey(candidate.rawCourse) === canvasCourseKey).forEach((candidate) => {
          candidate.course = match.title;
          candidate.color = match.color;
          candidate.matchSourceKey = match.matchSourceKey;
          candidate.matchedClass = true;
        });
        saveData();
        renderSchoolImportItems(`${item.rawCourse} matched to ${match.title}.`);
      }
    });

    card.querySelector(".add-school-homework").addEventListener("click", () => {
      addSchoolItemAsHomework(item);
    });
    card.querySelector(".add-school-reminder").addEventListener("click", () => {
      addSchoolItemAsReminder(item);
    });
    list.appendChild(card);
    });
  });
}

function addSchoolItemAsHomework(item) {
  if (item.source === "Canvas calendar" && !item.course) {
    renderSchoolImportItems(`Choose a class for ${item.title} before adding it.`);
    return;
  }
  if (item.source === "Canvas calendar" && (!item.title.trim() || !item.date || !item.time)) {
    renderSchoolImportItems(`Enter the assignment name, due date, and due time for ${item.title || "this Canvas item"}.`);
    return;
  }
  const match = findMatchingImportedClass(item.course);
  const course = match?.title || item.course;
  const target = item.kind === "exam" ? state.data.exams : state.data.homework;
  const identity = courseworkIdentity(item);
  const existingHomeworkIndex = state.data.homework.findIndex((saved) => saved.canvasFeedUid === item.uid || courseworkIdentity(saved) === identity);
  const existingExamIndex = state.data.exams.findIndex((saved) => saved.canvasFeedUid === item.uid || courseworkIdentity(saved) === identity);
  const existing = existingHomeworkIndex >= 0 ? state.data.homework[existingHomeworkIndex] : existingExamIndex >= 0 ? state.data.exams[existingExamIndex] : null;
  const record = {
    id: existing?.id || crypto.randomUUID(),
    title: item.title,
    course,
    date: item.date,
    time: item.time,
    status: existing?.status || "pending",
    color: match?.color || item.color || (item.kind === "exam" ? "#6d9fd0" : "#7eaed6"),
    matchSourceKey: match?.matchSourceKey || item.matchSourceKey,
    priority: existing?.priority || false,
    notes: existing?.notes || [item.notes, item.url].filter(Boolean).join(" "),
    pushUseDefault: existing?.pushUseDefault,
    pushLeadMinutes: existing?.pushLeadMinutes,
    pushLeadPreset: existing?.pushLeadPreset,
    pushTimezone: existing?.pushTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    canvasFeedUid: item.uid || undefined,
    schoolImportId: item.id,
  };
  if (existingHomeworkIndex >= 0) state.data.homework.splice(existingHomeworkIndex, 1);
  if (existingExamIndex >= 0) state.data.exams.splice(existingExamIndex, 1);
  target.push(record);
  removeImportedSchoolItem(item.id, `${item.title} was ${existing ? "updated" : `added as ${item.kind === "exam" ? "an exam" : "homework"}`}.`);
}

function addSchoolItemAsReminder(item) {
  state.data.reminders.push({
    id: crypto.randomUUID(),
    title: item.title,
    date: item.date,
    time: item.time,
    color: "#9abbd6",
    status: "pending",
    notes: [item.course, item.notes, item.url].filter(Boolean).join(" "),
    schoolImportId: item.id,
  });
  removeImportedSchoolItem(item.id, `${item.title} was added as a reminder.`);
}

function removeImportedSchoolItem(itemId, statusMessage) {
  schoolImportItems = schoolImportItems.filter((item) => item.id !== itemId);
  persistAndRender();
  renderSchoolImportItems(statusMessage);
}

function persistAndRender() {
  pruneExpiredCompletedItems();
  saveData();
  render();
  scheduleCompletionSweep();
}

function saveData() {
  window.UniPlanPet?.saved();
  saveDataLocally();
  scheduleCloudSave();
}

function scheduleCloudSave() {
  if (cloudSaveTimer) {
    window.clearTimeout(cloudSaveTimer);
  }

  cloudSaveTimer = window.setTimeout(async () => {
    cloudSaveTimer = null;
    try { await saveDataToSupabase(); } catch(error) { console.error("Cloud save will need a retry",error); }
    if (state.activeTab === "settings") {
      elements.settingsStatus.textContent = lastCloudSyncMessage;
    }
  }, AUTO_SAVE_DELAY_MS);
}

function saveDataLocally() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  if (authState.userId && hasPendingStudySync()) {
    const key = 'uniplan-study-pending:' + authState.userId;
    localStorage.setItem(key, JSON.stringify({base:v2CloudBaseline?.studyPlans || {}, plans:state.data.studyPlans || {}}));
  } else if (authState.userId) {
    localStorage.removeItem('uniplan-study-pending:' + authState.userId);
  }
}

function loadData() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return seedData();
    }

    const parsed = JSON.parse(stored);
    return normalizePlannerData(parsed);
  } catch (error) {
    console.error("Failed to load planner data", error);
    return seedData();
  }
}

function normalizePlannerData(data) {
  return {
    ...data,
    courses: Array.isArray(data?.courses) ? data.courses : [],
    homework: Array.isArray(data?.homework) ? data.homework.filter((item) => !isLegacyDemoItem(item)) : [],
    exams: Array.isArray(data?.exams) ? data.exams.filter((item) => !isLegacyDemoItem(item)) : [],
    schedule: Array.isArray(data?.schedule) ? data.schedule.filter((item) => !isLegacyDemoItem(item)) : [],
    reminders: Array.isArray(data?.reminders) ? data.reminders.filter((item) => !isLegacyDemoItem(item)) : [],
    settings: normalizeSettings(data?.settings),
  };
}

function isLegacyDemoItem(item) {
  return [
    "Finish questions 1 through 12.",
    "Upload the final PDF before class.",
    "Bring calculator and formula sheet.",
    "Bring lab notebook.",
    "Discuss slides and final edits.",
    "Ask about next semester registration.",
  ].includes(item?.notes);
}

function seedData() {
  return {
    courses: [],
    homework: [],
    exams: [],
    schedule: [],
    reminders: [],
    settings: getDefaultSettings(),
  };
}

function getSettings() {
  state.data.settings = normalizeSettings(state.data.settings);
  return state.data.settings;
}

function normalizeSettings(settings) {
  const defaults = getDefaultSettings();
  if (!settings || typeof settings !== "object") {
    return defaults;
  }

  const notificationPreference = ["email", "text", "both"].includes(
    settings.notificationPreference,
  )
    ? settings.notificationPreference
    : defaults.notificationPreference;

  return {
    ...settings,
    pet: window.UniPlanPet.normalize(settings.pet),
    customization: PlannerCustomization.normalize(settings.customization),
    theme: ["classic", "christmas", "halloween", "valentine", "spring", "autumn", "ocean", "lavender", "sunset"].includes(settings.theme) ? settings.theme : defaults.theme,
    name: typeof settings.name === "string" ? settings.name : defaults.name,
    email: typeof settings.email === "string" ? settings.email : defaults.email,
    phone: typeof settings.phone === "string" ? settings.phone : defaults.phone,
    widgetPreferences: normalizeWidgetPreferences(settings.widgetPreferences),
    notificationPreference,
    notificationSchedule: normalizeNotificationSchedule(settings.notificationSchedule),
    academicCalendar: normalizeAcademicCalendar(settings.academicCalendar),
    academicCalendars: UniPlanTerms.savedTerms(settings).map(normalizeAcademicCalendar),
    school: typeof settings.school === "string" ? settings.school : defaults.school,
    canvasUrl:
      typeof settings.canvasUrl === "string" ? normalizeUrl(settings.canvasUrl) : defaults.canvasUrl,
    schoolUsername:
      typeof settings.schoolUsername === "string"
        ? settings.schoolUsername
        : defaults.schoolUsername,
    connections: normalizeConnections(settings.connections),
    schoolAccounts: normalizeSchoolAccounts(settings),
    canvasFeedUrl: typeof settings.canvasFeedUrl === "string" ? settings.canvasFeedUrl : defaults.canvasFeedUrl,
    canvasCourseMatches: settings.canvasCourseMatches && typeof settings.canvasCourseMatches === "object"
      ? Object.fromEntries(Object.entries(settings.canvasCourseMatches).filter(([key, value]) => key && typeof value === "string"))
      : defaults.canvasCourseMatches,
    canvasShortcut: {
      school: typeof settings.canvasShortcut?.school === "string" ? settings.canvasShortcut.school : defaults.canvasShortcut.school,
      url: normalizeCanvasShortcutUrl(settings.canvasShortcut?.url) || defaults.canvasShortcut.url,
    },
  };
}

function getDefaultSettings() {
  return {
    theme: "classic",
    pet: { species: "cat", hidden: false, tourOffered: false },
    customization: PlannerCustomization.defaults(),
    name: "",
    email: "",
    phone: "",
    widgetPreferences: {
      defaultView: "all",
      startScreen: "calendar",
      plannerUrl: "",
      daysAhead: "all",
      itemLimit: "auto",
      itemLimitMode: "auto",
      classes: true,
      homework: true,
      events: true,
      exams: true,
      reminders: true,
    },
    notificationPreference: "email",
    academicCalendar: { schoolName: "", academicYear: "", termSystem: "semester", termName: "", start: "", end: "", breaks: [] },
    notificationSchedule: {
      frequency: "daily",
      homework: true,
      events: true,
      classes: true,
      exams: true,
      reminders: true,
      dayScheduler: true,
      schoolAccounts: true,
      schoolImports: true,
      settings: true,
      calendar: true,
      lastNotifiedAt: "",
      weeklyScheduleReminder: { enabled: false, delivery: "email", day: 0, time: "18:00", timezone: "UTC", lastSentKey: "" },
    },
    school: "",
    canvasUrl: "",
    canvasCourseMatches: {},
    canvasShortcut: { school: "", url: "" },
    schoolUsername: "",
    connections: {
      canvas: false,
      googleClassroom: false,
    },
    schoolAccounts: [],
    canvasFeedUrl: "",
  };
}

function normalizeAcademicCalendar(calendar) {
  if (!calendar || typeof calendar !== "object") return { schoolName: "", academicYear: "", termSystem: "semester", termName: "", start: "", end: "", breaks: [] };
  return {
    id: calendar.id || calendar.start || "",
    finalsEnd: /^\d{4}-\d{2}-\d{2}$/.test(calendar.finalsEnd || "") ? calendar.finalsEnd : "",
    schoolName: typeof calendar.schoolName === "string" ? calendar.schoolName : "",
    academicYear: typeof calendar.academicYear === "string" ? calendar.academicYear : "",
    termSystem: ["quarter", "semester", "trimester"].includes(calendar.termSystem) ? calendar.termSystem : "semester",
    termName: typeof calendar.termName === "string" ? calendar.termName : "",
    start: /^\d{4}-\d{2}-\d{2}$/.test(calendar.start || "") ? calendar.start : "",
    end: /^\d{4}-\d{2}-\d{2}$/.test(calendar.end || "") ? calendar.end : "",
    breaks: Array.isArray(calendar.breaks) ? calendar.breaks.filter((range) => /^\d{4}-\d{2}-\d{2}$/.test(range?.start || "") && /^\d{4}-\d{2}-\d{2}$/.test(range?.end || "")).map((range) => ({ name: typeof range.name === "string" ? range.name : "Break", start: range.start, end: range.end })) : [],
  };
}

function normalizeWidgetPreferences(preferences) {
  const defaults = getDefaultSettings().widgetPreferences;
  return {
    defaultView: ["all", "today", "classes", "homework", "reminders", "tasks", "exams", "events"].includes(preferences?.defaultView)
      ? preferences.defaultView
      : defaults.defaultView,
    startScreen: PLANNER_TABS.includes(preferences?.startScreen)
      ? preferences.startScreen
      : defaults.startScreen,
    plannerUrl: typeof preferences?.plannerUrl === "string"
      ? preferences.plannerUrl.trim().replace(/\/$/, "")
      : defaults.plannerUrl,
    daysAhead: preferences?.daysAhead === "all" || [1, 3, 7, 14].includes(Number(preferences?.daysAhead))
      ? (preferences.daysAhead === "all" ? "all" : Number(preferences.daysAhead))
      : defaults.daysAhead,
    itemLimitMode: preferences?.itemLimitMode === "manual" ? "manual" : "auto",
    itemLimit: preferences?.itemLimitMode === "manual" && [3, 5, 8, 10, 12, 14].includes(Number(preferences?.itemLimit))
      ? Number(preferences.itemLimit)
      : defaults.itemLimit,
    classes: typeof preferences?.classes === "boolean" ? preferences.classes : defaults.classes,
    homework: typeof preferences?.homework === "boolean" ? preferences.homework : defaults.homework,
    events: typeof preferences?.events === "boolean" ? preferences.events : defaults.events,
    exams: typeof preferences?.exams === "boolean" ? preferences.exams : defaults.exams,
    reminders: typeof preferences?.reminders === "boolean" ? preferences.reminders : defaults.reminders,
  };
}

function getInitialTab() {
  const requestedTab = new URLSearchParams(window.location.search).get("tab");
  return PLANNER_TABS.includes(requestedTab) ? requestedTab : "today";
}

function getCurrentPlannerUrl() {
  return /^https?:$/.test(window.location.protocol) ? new URL("index.html", window.location.href).href : "";
}

function normalizeNotificationSchedule(schedule) {
  const defaults = getDefaultSettings().notificationSchedule;
  const frequency = ["daily", "weekly", "monthly"].includes(schedule?.frequency)
    ? schedule.frequency
    : defaults.frequency;

  return {
    frequency,
    homework:
      typeof schedule?.homework === "boolean" ? schedule.homework : defaults.homework,
    events: typeof schedule?.events === "boolean" ? schedule.events : defaults.events,
    classes: typeof schedule?.classes === "boolean" ? schedule.classes : defaults.classes,
    exams: typeof schedule?.exams === "boolean" ? schedule.exams : defaults.exams,
    reminders:
      typeof schedule?.reminders === "boolean" ? schedule.reminders : defaults.reminders,
    dayScheduler:
      typeof schedule?.dayScheduler === "boolean"
        ? schedule.dayScheduler
        : defaults.dayScheduler,
    schoolAccounts:
      typeof schedule?.schoolAccounts === "boolean"
        ? schedule.schoolAccounts
        : defaults.schoolAccounts,
    schoolImports:
      typeof schedule?.schoolImports === "boolean"
        ? schedule.schoolImports
        : defaults.schoolImports,
    settings:
      typeof schedule?.settings === "boolean" ? schedule.settings : defaults.settings,
    calendar:
      typeof schedule?.calendar === "boolean" ? schedule.calendar : defaults.calendar,
    lastNotifiedAt:
      typeof schedule?.lastNotifiedAt === "string" ? schedule.lastNotifiedAt : "",
    weeklyScheduleReminder: normalizeWeeklyScheduleReminder(schedule?.weeklyScheduleReminder, defaults.weeklyScheduleReminder),
  };
}

function normalizeWeeklyScheduleReminder(reminder, defaults) {
  return { enabled: typeof reminder?.enabled === "boolean" ? reminder.enabled : defaults.enabled, delivery: ["email", "text", "both"].includes(reminder?.delivery) ? reminder.delivery : defaults.delivery, day: Number.isInteger(reminder?.day) && reminder.day >= 0 && reminder.day <= 6 ? reminder.day : defaults.day, time: /^\d{2}:\d{2}$/.test(reminder?.time || "") ? reminder.time : defaults.time, timezone: typeof reminder?.timezone === "string" && reminder.timezone ? reminder.timezone : defaults.timezone, lastSentKey: typeof reminder?.lastSentKey === "string" ? reminder.lastSentKey : "" };
}

function normalizeSchoolAccounts(settings) {
  if (Array.isArray(settings?.schoolAccounts)) {
    return settings.schoolAccounts.map(normalizeSchoolAccount).filter((account) => account.school);
  }

  if (typeof settings?.school === "string" && settings.school) {
    return [
      normalizeSchoolAccount({
        school: settings.school,
        canvasUrl: settings.canvasUrl,
        username: settings.schoolUsername,
        connections: settings.connections,
      }),
    ];
  }

  return [];
}

function normalizeSchoolAccount(account) {
  return {
    id: typeof account.id === "string" && account.id ? account.id : crypto.randomUUID(),
    school: typeof account.school === "string" ? account.school : "",
    canvasUrl: typeof account.canvasUrl === "string" ? normalizeUrl(account.canvasUrl) : "",
    username: typeof account.username === "string" ? account.username : "",
    password: typeof account.password === "string" ? account.password : "",
    canvasToken: typeof account.canvasToken === "string" ? account.canvasToken : "",
    classroomToken: typeof account.classroomToken === "string" ? account.classroomToken : "",
    connections: normalizeConnections(account.connections),
  };
}

function normalizeConnections(connections) {
  return {
    canvas: Boolean(connections?.canvas),
    googleClassroom: Boolean(connections?.googleClassroom),
  };
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function normalizeUrl(value) {
  if (!value) {
    return "";
  }

  try {
    const url = new URL(value);
    return url.origin;
  } catch (error) {
    return value;
  }
}

function normalizeCanvasShortcutUrl(value) {
  if (!value || typeof value !== "string") return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return "";
    return `${url.origin}${url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "")}`;
  } catch (error) {
    return "";
  }
}

function renderCanvasShortcut() {
  const shortcut = getSettings().canvasShortcut;
  elements.openCanvas.title = shortcut.url ? `Open ${shortcut.school || "Canvas"}` : "Set up Canvas shortcut";
  elements.openCanvas.setAttribute("aria-label", elements.openCanvas.title);
  elements.openCanvas.classList.toggle("is-unconfigured", !shortcut.url);
}

function openCanvasShortcut() {
  const shortcut = getSettings().canvasShortcut;
  if (!shortcut.url) {
    setActiveTab("settings");
    const accordion = elements.settingsCanvasShortcutUrl.closest("details");
    if (accordion) accordion.open = true;
    elements.settingsCanvasShortcutUrl.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => elements.settingsCanvasShortcutSchool.focus(), 350);
    elements.settingsStatus.textContent = "Add your school name and Canvas link, then save settings.";
    return;
  }
  if (window.matchMedia('(max-width: 760px), (max-width: 1366px) and (any-pointer: coarse)').matches) {
    // Canvas documents this URL scheme for opening its mobile app.
    window.location.href = shortcut.url.replace(/^https:\/\//, 'canvas-courses://');
    return;
  }
  const canvasWindow = window.open(shortcut.url, "_blank");
  if (canvasWindow) canvasWindow.opener = null;
  else elements.settingsStatus.textContent = "Your browser blocked the Canvas tab. Allow pop-ups and try again.";
}

function formatNotificationPreference(preference) {
  if (preference === "text") {
    return "Text";
  }

  if (preference === "both") {
    return "Email and text";
  }

  return "Email";
}

function formatNotificationSchedule(schedule) {
  const topics = getNotificationTopicLabels(schedule);
  return `${capitalize(schedule.frequency)}: ${topics.length ? formatList(topics) : "nothing selected"}`;
}

function getNotificationTopicLabels(schedule) {
  return [
    ["homework", schedule.homework],
    ["events", schedule.events],
    ["classes", schedule.classes],
    ["exams", schedule.exams],
    ["other reminders", schedule.reminders],
    ["day scheduler", schedule.dayScheduler],
    ["school accounts", schedule.schoolAccounts],
    ["school imports", schedule.schoolImports],
    ["settings", schedule.settings],
    ["calendar updates", schedule.calendar],
  ]
    .filter(([, enabled]) => enabled)
    .map(([label]) => label);
}

function formatList(items) {
  if (!items.length) {
    return "";
  }

  if (items.length === 1) {
    return items[0];
  }

  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }

  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function formatSchoolConnections(connections) {
  const enabled = [];

  if (connections.canvas) {
    enabled.push("Canvas");
  }

  if (connections.googleClassroom) {
    enabled.push("Google Classroom");
  }

  return enabled.length ? enabled.join(", ") : "Not connected";
}

function parseSchoolDateTime(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return {
    date: isoDate(date),
    time: `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
  };
}

function parseGoogleDueDate(dueDate, dueTime) {
  if (!dueDate?.year || !dueDate?.month || !dueDate?.day) {
    return null;
  }

  return {
    date: `${String(dueDate.year).padStart(4, "0")}-${String(dueDate.month).padStart(2, "0")}-${String(dueDate.day).padStart(2, "0")}`,
    time:
      dueTime && Number.isInteger(dueTime.hours)
        ? `${String(dueTime.hours).padStart(2, "0")}:${String(dueTime.minutes || 0).padStart(2, "0")}`
        : "",
  };
}

function dedupeSchoolItems(items) {
  const existing = new Set([
    ...state.data.homework.map((item) => `${item.title}|${item.course}|${item.date}`),
    ...state.data.exams.map((item) => `${item.title}|${item.course}|${item.date}`),
    ...state.data.reminders.map((item) => `${item.title}|${item.date}`),
  ]);
  const seen = new Set();
  const importedSourceIds = new Set([
    ...state.data.homework.map((item) => item.schoolImportId),
    ...state.data.exams.map((item) => item.schoolImportId),
    ...state.data.reminders.map((item) => item.schoolImportId),
  ].filter(Boolean));

  return items.filter((item) => {
    if (!item.date || item.date < todayString()) return false;
    const importedKey = `${item.source}|${item.id}`;
    const homeworkKey = `${item.title}|${item.course}|${item.date}`;
    const reminderKey = `${item.title}|${item.date}`;

    if (seen.has(importedKey) || importedSourceIds.has(item.id) || existing.has(homeworkKey) || existing.has(reminderKey)) {
      return false;
    }

    seen.add(importedKey);
    return true;
  });
}

function getItemsForDate(date) {
  const homework = state.data.homework
    .filter((item) => item.date === date)
    .map((item) => ({
      sourceId: item.id,
      kind: "homework",
      label: "Homework",
      title: item.title,
      meta: `${item.course}${item.time ? ` • Due at ${formatTime(item.time)}` : ""}${item.status === "done" ? " • Done" : ""}`,
      notes: item.notes,
      color: getStoredItemColor("homework", item),
      status: item.status,
      startTime: item.time || "",
      displayTime: item.time ? formatTime(item.time) : "Any time",
      sortKey: item.time || "23:59",
    }));

  const exams = state.data.exams
    .filter((item) => item.date === date)
    .map((item) => ({
      sourceId: item.id,
      kind: "exam",
      label: "Exam",
      title: item.title,
      meta: `${item.course}${item.time ? ` • ${formatTime(item.time)}` : ""}${item.status === "done" ? " • Done" : ""}`,
      notes: item.notes,
      color: getStoredItemColor("exams", item),
      status: item.status || "pending",
      startTime: item.time || "",
      displayTime: item.time ? formatTime(item.time) : "Any time",
      sortKey: item.time || "23:57",
    }));

  const schedule = state.data.schedule
    .filter((item) => item.date === date)
    .map((item) => ({
      sourceId: item.id,
      sourceType: item.type,
      studySessionId: item.studySessionId,
      location: item.location,
      kind: item.type === "event" ? "event" : "class",
      label: item.studySessionId ? "Study" : item.type === "class" ? "Class" : "Scheduled event",
      title: item.title,
      meta: `${formatTime(item.start)} - ${formatTime(item.end)}${item.location ? ` • ${item.location}` : ""}`,
      notes: item.notes,
      color: getStoredItemColor("schedule", item),
      status: item.studySessionId ? item.status || "pending" : "pending",
      startTime: item.start || "",
      displayTime: item.start ? `${formatTime(item.start)}${item.end ? ` – ${formatTime(item.end)}` : ""}` : "",
      sortKey: item.start,
      endTime: item.end,
    }));

  const reminders = state.data.reminders
    .filter((item) => item.date === date)
    .map((item) => ({
      sourceId: item.id,
      kind: "reminder",
      label: "Reminder",
      title: item.title,
      meta: `${item.time ? formatTime(item.time) : "Any time"}${item.status === "done" ? " • Done" : ""}`,
      notes: item.notes,
      color: getStoredItemColor("reminders", item),
      status: item.status || "pending",
      startTime: item.time || "",
      displayTime: item.time ? formatTime(item.time) : "Any time",
      sortKey: item.time || "23:58",
    }));

  return [...schedule, ...exams, ...homework, ...reminders].sort((left, right) =>
    left.sortKey.localeCompare(right.sortKey),
  );
}

function upsertItem(collection, nextItem) {
  const index = collection.findIndex((item) => item.id === nextItem.id);

  if (index >= 0) {
    collection.splice(index, 1, { ...collection[index], ...nextItem });
  } else {
    collection.push(nextItem);
  }
}

function getExistingStatus(collection, id) {
  if (!id) {
    return "pending";
  }

  return collection.find((item) => item.id === id)?.status || "pending";
}

function getExistingCompletedAt(collection, id, status) {
  if (status !== "done") {
    return "";
  }

  const existing = id ? collection.find((item) => item.id === id) : null;
  return existing?.completedAt || String(Date.now());
}

function setItemStatus(item, status) {
  item.status = status;
  item.completedAt = status === "done" ? String(Date.now()) : "";
}

function pruneExpiredCompletedItems() {
  const now = Date.now();
  state.data.schedule = state.data.schedule.filter((item) =>
    item.type === "event" && !item.studySessionId ? !isExpiredCompletedItem(item, now) : true,
  );
}

function isExpiredCompletedItem(item, now = Date.now()) {
  if (item.status !== "done" || !item.completedAt) {
    return false;
  }

  return now - Number(item.completedAt) >= DONE_DISAPPEAR_DELAY_MS;
}

function scheduleCompletionSweep() {
  if (completionSweepTimer) {
    window.clearTimeout(completionSweepTimer);
    completionSweepTimer = null;
  }

  const now = Date.now();
  const nextExpiryAt = state.data.schedule.filter((item) => item.type === "event" && !item.studySessionId)
    .filter((item) => item.status === "done" && item.completedAt)
    .map((item) => Number(item.completedAt) + DONE_DISAPPEAR_DELAY_MS)
    .filter((timestamp) => Number.isFinite(timestamp) && timestamp > now)
    .sort((left, right) => left - right)[0];

  if (!nextExpiryAt) {
    return;
  }

  completionSweepTimer = window.setTimeout(() => {
    persistAndRender();
  }, Math.max(nextExpiryAt - now, 0) + 20);
}

function getTrackedItems() {
  return [
    ...state.data.homework,
    ...state.data.exams,
    ...state.data.reminders,
    ...state.data.schedule.filter((item) => item.type === "event"),
  ];
}

function buildRepeatedScheduleItems(baseItem, kind, existingSeriesId = "") {
  const repeatDates = buildRepeatDates(kind, baseItem.date);
  if (!repeatDates) {
    return null;
  }

  const repeatMode = getRepeatMode(kind);
  const repeatForever = getRepeatForever(kind);
  const seriesId = existingSeriesId || crypto.randomUUID();
  return repeatDates.filter((date) => kind !== "class" || isActiveClassDate(date)).map((date) => ({
    ...baseItem,
    id: crypto.randomUUID(),
    date,
    repeatMode,
    repeatForever,
    seriesId,
  }));
}

function buildRepeatedCollectionItems(baseItem, kind, existingSeriesId = "") {
  const repeatDates = buildRepeatDates(kind, baseItem.date);
  if (!repeatDates) {
    return null;
  }

  const repeatMode = getRepeatMode(kind);
  const repeatForever = getRepeatForever(kind);
  const seriesId = existingSeriesId || crypto.randomUUID();
  return repeatDates.map((date) => ({
    ...baseItem,
    id: crypto.randomUUID(),
    date,
    repeatMode,
    repeatForever,
    seriesId,
  }));
}

function buildRepeatDates(kind, startDate) {
  const repeatUntil = getRepeatForever(kind)
    ? offsetDate(startDate, FOREVER_REPEAT_YEARS * 366)
    : getRepeatUntil(kind);
  const repeatMode = getRepeatMode(kind);

  if (!repeatUntil) {
    window.alert("Choose a repeat-until date or select Forever for repeating items.");
    return null;
  }

  if (repeatUntil < startDate) {
    window.alert("Repeat-until date needs to be after the first date.");
    return null;
  }

  const occurrences = [];

  if (repeatMode === "monthly") {
    let monthOffset = 0;
    let currentDate = startDate;

    while (currentDate && currentDate <= repeatUntil) {
      occurrences.push(currentDate);

      monthOffset += 1;
      currentDate = offsetMonthPreserveDay(startDate, monthOffset);
    }

    return occurrences;
  }

  const selectedDays = getSelectedRepeatDays(kind);
  if (!selectedDays.length) {
    window.alert("Pick at least one weekday to repeat on.");
    return null;
  }

  let currentDate = startDate;

  while (currentDate <= repeatUntil) {
    if (selectedDays.includes(new Date(`${currentDate}T00:00:00`).getDay())) {
      occurrences.push(currentDate);
    }

    currentDate = offsetDate(currentDate, 1);
  }

  return occurrences;
}

function setRepeatDaysFromSeries(kind, items) {
  clearRepeatDays(kind);
  const repeatMode = items[0]?.repeatMode || "weekly";
  if (repeatMode === "monthly") {
    return;
  }

  const values = new Set(
    items.map((item) => String(new Date(`${item.date}T00:00:00`).getDay())),
  );
  const { days: inputs } = getRepeatElements(kind);
  inputs.forEach((input) => {
    input.checked = values.has(input.value);
  });
}

function formatRepeatDaysFromItems(items) {
  if ((items[0]?.repeatMode || "weekly") === "monthly") {
    return "Monthly";
  }

  const weekdayValues = Array.from(
    new Set(items.map((item) => new Date(`${item.date}T00:00:00`).getDay())),
  ).sort((left, right) => weekdayOrder(left) - weekdayOrder(right));

  return weekdayValues
    .map((value) =>
      new Date(2024, 0, value === 0 ? 7 : value).toLocaleDateString(undefined, {
        weekday: "short",
      }),
    )
    .join(", ");
}

function formatRepeatSummary(item) {
  return item.repeatMode === "monthly" ? "Monthly repeat" : "Weekly repeat";
}

function weekdayOrder(day) {
  return day === 0 ? 7 : day;
}

function getColorSourceItems() {
  return [
    ...state.data.schedule.map((item) => ({
      key: makeSourceKey("schedule", item.id),
      label: `${item.type === "class" ? "Class" : "Event"}: ${item.title}`,
    })),
    ...state.data.homework.map((item) => ({
      key: makeSourceKey("homework", item.id),
      label: `Homework: ${item.title}`,
    })),
    ...state.data.exams.map((item) => ({
      key: makeSourceKey("exams", item.id),
      label: `Exam: ${item.title}`,
    })),
    ...state.data.reminders.map((item) => ({
      key: makeSourceKey("reminders", item.id),
      label: `Reminder: ${item.title}`,
    })),
  ];
}

function getStoredItemColor(collectionName, item, visited = new Set()) {
  const sourceKey = makeSourceKey(collectionName, item.id);
  if (visited.has(sourceKey)) {
    return normalizeColor(item.color, "#7eaed6");
  }

  if (item.matchSourceKey) {
    const target = findSourceItem(item.matchSourceKey);
    if (target) {
      const nextVisited = new Set(visited);
      nextVisited.add(sourceKey);
      return getStoredItemColor(target.collectionName, target.item, nextVisited);
    }
  }

  const isImportedCoursework = (collectionName === "homework" || collectionName === "exams")
    && (item.canvasFeedUid || item.schoolImportId || item.notes === "Imported from a Canvas screenshot.");
  if (isImportedCoursework && item.course) {
    const matchedClass = findMatchingImportedClass(item.course);
    if (matchedClass) return matchedClass.color;
  }

  return normalizeColor(item.color, "#7eaed6");
}

function findSourceItem(sourceKey) {
  const [collectionName, itemId] = sourceKey.split(":");
  const collection = state.data[collectionName];
  if (!Array.isArray(collection)) {
    return null;
  }

  const item = collection.find((entry) => entry.id === itemId);
  return item ? { collectionName, item } : null;
}

function makeSourceKey(collectionName, itemId) {
  return `${collectionName}:${itemId}`;
}

function getCalendarMarkerPrefix(kind) {
  if (kind === "homework") {
    return "H";
  }

  if (kind === "exam") {
    return "E";
  }

  if (kind === "reminder") {
    return "OR";
  }

  return "";
}

function toggleMatchOptions(prefix) {
  const checkbox = getElementByPrefix(prefix, "MatchColor");
  const options = getElementByPrefix(prefix, "MatchOptions");
  const select = getElementByPrefix(prefix, "MatchSource");
  const colorInput = getElementByPrefix(prefix, "Color");
  const enabled = checkbox.checked;

  options.classList.toggle("is-disabled", !enabled);
  select.disabled = !enabled;
  select.required = enabled;
  colorInput.disabled = enabled;
  if (enabled) updateMatchedColorPreview(prefix);
}

function updateMatchedColorPreview(prefix) {
  const select = getElementByPrefix(prefix, "MatchSource");
  const colorInput = getElementByPrefix(prefix, "Color");
  const target = findSourceItem(select.value);
  if (target) colorInput.value = getStoredItemColor(target.collectionName, target.item);
}

function setMatchSelection(prefix, sourceKey) {
  const checkbox = getElementByPrefix(prefix, "MatchColor");
  const select = getElementByPrefix(prefix, "MatchSource");
  checkbox.checked = Boolean(sourceKey);
  select.value = sourceKey || "";
  toggleMatchOptions(prefix);
}

function getMatchSourceValue(prefix) {
  const checkbox = getElementByPrefix(prefix, "MatchColor");
  const select = getElementByPrefix(prefix, "MatchSource");
  return checkbox.checked ? select.value : "";
}

function getElementByPrefix(prefix, suffix) {
  return elements[`${prefix}${suffix}`];
}

function toggleRepeatOptions(kind) {
  const { toggle: repeatToggle, options: repeatOptions, weekdays: repeatWeekdays, forever, until } =
    getRepeatElements(kind);
  const repeatMode = getRepeatMode(kind);
  const isEnabled = repeatToggle.checked;
  const showWeekdays = isEnabled && repeatMode === "weekly";
  const repeatsForever = isEnabled && forever.checked;

  repeatOptions.classList.toggle("is-disabled", !isEnabled);
  repeatWeekdays.hidden = !showWeekdays;
  until.disabled = !isEnabled || repeatsForever;
  if (repeatsForever) {
    until.value = "";
  }
  repeatOptions
    .querySelectorAll("input, select")
    .forEach((input) => {
      const isWeekdayInput = input.name === `${kind}-repeat-day`;
      if (input === until) {
        return;
      }

      input.disabled = !isEnabled || (isWeekdayInput && repeatMode !== "weekly");
    });
}

function ensureRepeatSelection(kind) {
  const { toggle: repeatToggle } = getRepeatElements(kind);
  if (!repeatToggle.checked || getRepeatMode(kind) !== "weekly") {
    return;
  }

  const selectedDays = getSelectedRepeatDays(kind);
  if (!selectedDays.length) {
    syncRepeatSelectionWithDate(kind, true);
  }
}

function syncRepeatSelectionWithDate(kind, force = false) {
  if (getRepeatMode(kind) !== "weekly") {
    return;
  }

  const { dateInput, days } = getRepeatElements(kind);
  const dateValue = dateInput.value;
  if (!dateValue) {
    return;
  }

  const hasCheckedDay = days.some((input) => input.checked);
  if (hasCheckedDay && !force) {
    return;
  }

  const weekday = new Date(`${dateValue}T00:00:00`).getDay();
  days.forEach((input) => {
    input.checked = Number(input.value) === weekday;
  });
}

function clearRepeatDays(kind) {
  const { days } = getRepeatElements(kind);
  days.forEach((input) => {
    input.checked = false;
  });
}

function getSelectedRepeatDays(kind) {
  const { days } = getRepeatElements(kind);
  return days.filter((input) => input.checked).map((input) => Number(input.value));
}

function getRepeatUntil(kind) {
  const { until } = getRepeatElements(kind);
  return until.value;
}

function getRepeatForever(kind) {
  const { forever } = getRepeatElements(kind);
  return forever.checked;
}

function getRepeatMode(kind) {
  const { mode } = getRepeatElements(kind);
  return mode.value;
}

function getRepeatElements(kind) {
  if (kind === "class") {
    return {
      toggle: elements.classRepeat,
      options: elements.classRepeatOptions,
      weekdays: elements.classRepeatWeekdays,
      days: elements.classRepeatDays,
      until: elements.classRepeatUntil,
      forever: elements.classRepeatForever,
      mode: elements.classRepeatMode,
      dateInput: elements.classDate,
    };
  }

  if (kind === "event") {
    return {
      toggle: elements.eventRepeat,
      options: elements.eventRepeatOptions,
      weekdays: elements.eventRepeatWeekdays,
      days: elements.eventRepeatDays,
      until: elements.eventRepeatUntil,
      forever: elements.eventRepeatForever,
      mode: elements.eventRepeatMode,
      dateInput: elements.eventDate,
    };
  }

  if (kind === "homework") {
    return {
      toggle: elements.homeworkRepeat,
      options: elements.homeworkRepeatOptions,
      weekdays: elements.homeworkRepeatWeekdays,
      days: elements.homeworkRepeatDays,
      until: elements.homeworkRepeatUntil,
      forever: elements.homeworkRepeatForever,
      mode: elements.homeworkRepeatMode,
      dateInput: elements.homeworkDate,
    };
  }

  return {
    toggle: elements.reminderRepeat,
    options: elements.reminderRepeatOptions,
    weekdays: elements.reminderRepeatWeekdays,
    days: elements.reminderRepeatDays,
    until: elements.reminderRepeatUntil,
    forever: elements.reminderRepeatForever,
    mode: elements.reminderRepeatMode,
    dateInput: elements.reminderDate,
  };
}

function applyItemColor(element, color) {
  element.style.setProperty("--item-color", normalizeColor(color, "#7eaed6"));
}

function normalizeColor(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback;
}

function compareByDateTime(left, right) {
  return `${left.date}${left.time || left.start || ""}`.localeCompare(
    `${right.date}${right.time || right.start || ""}`,
  );
}

function formatLongDate(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatShortDate(dateString, options = {}) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...options,
  });
}

function formatTime(timeString) {
  const [hours, minutes] = timeString.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function startOfMonth(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(1);
  return isoDate(date);
}

function offsetMonth(dateString, amount) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setMonth(date.getMonth() + amount, 1);
  return isoDate(date);
}

function offsetMonthPreserveDay(dateString, amount) {
  const date = new Date(`${dateString}T00:00:00`);
  const targetDay = date.getDate();
  const probe = new Date(date.getFullYear(), date.getMonth() + amount, 1);
  const targetMonth = probe.getMonth();
  const targetYear = probe.getFullYear();
  const candidate = new Date(targetYear, targetMonth, targetDay);

  if (candidate.getFullYear() !== targetYear || candidate.getMonth() !== targetMonth) {
    return null;
  }

  return isoDate(candidate);
}

function offsetDate(dateString, amount) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(date.getDate() + amount);
  return isoDate(date);
}

function todayString() {
  return isoDate(new Date());
}

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
