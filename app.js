/*
  LibrarySystem Web Version
  User-side + Admin-side single file version.
  Data storage: browser localStorage.
*/

const STORAGE_KEY = "library-system-state-v1";

const seedState = {
  users: [
    { userId: "S001", name: "Tom", password: "1234", role: "NORMAL", status: "ACTIVE" },
    { userId: "S002", name: "Amy", password: "1234", role: "VIP", status: "ACTIVE" },
    { userId: "B87654321", name: "陳怡君", password: "8c7d6e5f4a3b2c1d9e8f7a6b5c", role: "VIP", status: "ACTIVE" }
  ],
  books: [
    { bookId: 1, title: "Clean Code", isbn: "1000000001", author: "Robert C. Martin", subject: "Programming", publisher: "Prentice Hall", status: "AVAILABLE" },
    { bookId: 2, title: "Coding Online", isbn: "1000000002", author: "Clive Gifford", subject: "Programming", publisher: "Windmill Books", status: "AVAILABLE" },
    { bookId: 3, title: "Database System Concepts", isbn: "1000000003", author: "Silberschatz", subject: "Database", publisher: "McGraw-Hill", status: "BORROWED" },
    { bookId: 4, title: "Introduction to Algorithms", isbn: "1000000004", author: "CLRS", subject: "Algorithms", publisher: "MIT Press", status: "AVAILABLE" }
  ],
  records: [
    { recordId: 1, userId: "S002", bookId: 3, borrowDate: daysFromToday(-10), dueDate: daysFromToday(-3), returnDate: null, status: "OVERDUE" },
    { recordId: 2, userId: "S001", bookId: 2, borrowDate: "2026-04-20", dueDate: "2026-04-27", returnDate: "2026-04-25", status: "RETURNED" }
  ],
  admins: [
    { adminId: "A001", name: "Admin", password: "admin123", role: "ADMIN", status: "ACTIVE" }
  ],
  nextBookId: 5,
  nextRecordId: 3,
  currentUserId: null,
  currentAdminId: null,
  lastSearchField: "書名",
  lastSearchKeyword: "",
  lastAdminBookKeyword: "",
  lastAdminRecordFilter: "全部"
};

function daysFromToday(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return formatDate(d);
}

function formatDate(date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayStr() { return formatDate(new Date()); }
function clone(value) { return JSON.parse(JSON.stringify(value)); }

function normalizeState(data) {
  data.users ||= [];
  data.books ||= [];
  data.records ||= [];
  data.admins ||= [];

  if (!data.admins.length) {
    data.admins.push({ adminId: "A001", name: "Admin", password: "admin123", role: "ADMIN", status: "ACTIVE" });
  }

  data.users = data.users.map(user => ({
    userId: user.userId || user.student_no || "",
    name: user.name || "",
    password: user.password || "",
    role: user.role || user.role_level || "NORMAL",
    status: user.status || "ACTIVE"
  })).filter(user => user.userId);

  data.books = data.books.map(book => {
    const isbnFromList = Array.isArray(book["識別號"]) ? book["識別號"][0] : "";
    const authorFromList = Array.isArray(book["作者"]) ? book["作者"].join(", ") : book["作者"];
    const subjectFromList = Array.isArray(book["主題"]) ? book["主題"].join(", ") : book["主題"];

    return {
      bookId: Number(book.bookId) || 0,
      title: book.title || book["題名"] || "",
      isbn: book.isbn || isbnFromList || "",
      author: book.author || authorFromList || "",
      subject: book.subject || subjectFromList || "",
      publisher: book.publisher || book["出版者"] || "",
      status: book.status || "AVAILABLE"
    };
  });

  data.records = data.records.map(record => ({
    recordId: Number(record.recordId || record.record_id) || 0,
    userId: record.userId || record.user_id || "",
    bookId: Number(record.bookId || record.book_id) || 0,
    borrowDate: record.borrowDate || record.borrow_date || todayStr(),
    dueDate: record.dueDate || record.due_date || todayStr(),
    returnDate: record.returnDate ?? record.return_date ?? null,
    status: record.status || (record.returnDate || record.return_date ? "RETURNED" : "BORROWING")
  }));

  data.nextBookId ||= Math.max(0, ...data.books.map(book => Number(book.bookId) || 0)) + 1;
  data.nextRecordId ||= Math.max(0, ...data.records.map(record => Number(record.recordId) || 0)) + 1;
  data.currentUserId = null;
  data.currentAdminId ||= null;
  data.lastSearchField ||= "書名";
  data.lastSearchKeyword ||= "";
  data.lastAdminBookKeyword ||= "";
  data.lastAdminRecordFilter ||= "全部";
  return data;
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const fresh = normalizeState(clone(seedState));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }
  try {
    const parsed = normalizeState(JSON.parse(raw));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    return parsed;
  } catch {
    const fresh = normalizeState(clone(seedState));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }
}

let state = loadState();
state.currentUserId = null;
saveState();

const app = document.getElementById("app");

function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function currentUser() { return state.users.find(user => user.userId === state.currentUserId) || null; }
function currentAdmin() { return state.admins.find(admin => admin.adminId === state.currentAdminId) || null; }
function findBook(bookId) { return state.books.find(book => Number(book.bookId) === Number(bookId)) || null; }
function findUser(userId) { return state.users.find(user => user.userId === userId) || null; }

function updateOverdue() {
  const today = todayStr();
  state.records.forEach(record => {
    if (!record.returnDate && record.dueDate < today) record.status = "OVERDUE";
  });
  saveState();
}

function statusLabel(status) {
  switch (status) {
    case "AVAILABLE": return "可外借";
    case "BORROWED": return "借閱中";
    case "REMOVED": return "已下架";
    case "BORROWING": return "借閱中";
    case "OVERDUE": return "逾期";
    case "RETURNED": return "已歸還";
    case "ACTIVE": return "啟用";
    case "SUSPENDED": return "停權";
    case "NORMAL": return "一般";
    case "VIP": return "VIP";
    case "ADMIN": return "管理者";
    default: return status;
  }
}

function statusClass(status) {
  return {
    AVAILABLE: "available",
    BORROWED: "borrowed",
    REMOVED: "removed",
    BORROWING: "borrowing",
    OVERDUE: "overdue",
    RETURNED: "returned",
    ACTIVE: "available",
    SUSPENDED: "removed",
    VIP: "borrowing",
    ADMIN: "borrowing"
  }[status] || "";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
function escapeAttr(str) { return escapeHtml(str); }

function topbar(showBackHome = true, showLogout = false, mode = "user") {
  const user = currentUser();
  const admin = currentAdmin();
  return `
    <div class="topbar">
      <div class="topbar-left">
        ${showBackHome ? `<button class="btn" data-action="${mode === "admin" ? "admin-home" : "home"}">${mode === "admin" ? "回後台首頁" : "回首頁"}</button>` : ``}
      </div>
      <div class="topbar-right">
        ${mode === "admin" && admin ? `<span>管理者：${escapeHtml(admin.name)}</span>` : ``}
        ${mode !== "admin" && user ? `<span>目前登入者：${escapeHtml(user.name)}（${escapeHtml(user.role)}）</span>` : ``}
        ${showLogout ? `<button class="btn" data-action="${mode === "admin" ? "admin-logout" : "logout"}">登出</button>` : ``}
      </div>
    </div>
  `;
}

function layout({ title, body, showBackHome = true, showLogout = false, message = "", mode = "user" }) {
  return `
    <div class="page">
      ${topbar(showBackHome, showLogout, mode)}
      ${message ? `<div class="message">${message}</div>` : ``}
      <div class="page-body">
        ${title ? `<h1 class="page-title">${title}</h1>` : ``}
        ${body}
      </div>
    </div>
  `;
}

function renderStartPage() {
  app.innerHTML = layout({
    title: "圖書館借還書系統",
    showBackHome: false,
    body: `
      <div class="hero-grid">
        <button class="big-card-btn" data-action="goto-auth">一般使用者</button>
        <button class="big-card-btn" data-action="goto-admin">管理者</button>
      </div>
    `
  });
}

function renderAuthPage(mode = "register", message = "") {
  app.innerHTML = layout({
    showBackHome: true,
    title: "",
    message,
    body: `
      <div class="card auth-card">
        <div class="tab-row">
          <button class="tab-btn ${mode === "register" ? "active" : ""}" data-action="switch-auth" data-mode="register">使用者註冊</button>
          <button class="tab-btn ${mode === "login" ? "active" : ""}" data-action="switch-auth" data-mode="login">登入</button>
        </div>
        <form id="authForm">
          <div class="form-row">
            <label>學號</label>
            <input class="input" name="userId" required />
          </div>
          ${mode === "register" ? `
            <div class="form-row">
              <label>姓名</label>
              <input class="input" name="name" required />
            </div>
          ` : ``}
          <div class="form-row">
            <label>密碼</label>
            <input class="input" name="password" type="password" required />
          </div>
          ${mode === "register" ? `
            <div class="form-row">
              <label>權限</label>
              <div class="radio-row">
                <label><input type="radio" name="role" value="NORMAL" checked /> NORMAL</label>
                <label><input type="radio" name="role" value="VIP" /> VIP</label>
              </div>
            </div>
          ` : ``}
          <div class="center-row">
            <button class="btn primary" type="submit">${mode === "register" ? "註冊" : "登入"}</button>
          </div>
        </form>
      </div>
    `
  });

  document.getElementById("authForm").onsubmit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.target);
    const userId = (formData.get("userId") || "").toString().trim();
    const password = (formData.get("password") || "").toString().trim();
    const name = (formData.get("name") || "").toString().trim();

    if (mode === "register") {
      const role = (formData.get("role") || "NORMAL").toString();
      if (state.users.some(user => user.userId.toLowerCase() === userId.toLowerCase())) {
        renderAuthPage("register", "該學號已存在。");
        return;
      }
      state.users.push({ userId, name, password, role, status: "ACTIVE" });
      saveState();
      renderAuthPage("login", "註冊成功，請登入。");
      return;
    }

    const user = state.users.find(item =>
      item.userId.toLowerCase() === userId.toLowerCase() &&
      item.password === password &&
      item.status === "ACTIVE"
    );

    if (!user) {
      renderAuthPage("login", "登入失敗：帳號不存在、密碼錯誤，或帳號已被停權。");
      return;
    }

    state.currentUserId = user.userId;
    saveState();
    renderHomePage();
  };
}

function renderHomePage() {
  app.innerHTML = layout({
    title: "使用者首頁",
    showBackHome: true,
    showLogout: true,
    body: `
      <div class="hero-grid">
        <button class="big-card-btn" data-action="goto-search">館藏查詢</button>
        <button class="big-card-btn" data-action="goto-records">個人借閱紀錄</button>
      </div>
    `
  });
}

function searchBooks(field, keyword) {
  const key = (keyword || "").trim().toLowerCase();
  const visibleBooks = state.books.filter(book => book.status !== "REMOVED");
  if (!key) return [...visibleBooks];
  return visibleBooks.filter(book => {
    switch (field) {
      case "作者": return book.author.toLowerCase().includes(key);
      case "主題": return book.subject.toLowerCase().includes(key);
      case "ISBN": return book.isbn.toLowerCase().includes(key);
      default: return book.title.toLowerCase().includes(key);
    }
  });
}

function renderSearchPage(field = state.lastSearchField, keyword = state.lastSearchKeyword) {
  state.lastSearchField = field;
  state.lastSearchKeyword = keyword;
  saveState();
  const books = searchBooks(field, keyword);
  app.innerHTML = layout({
    title: "館藏查詢",
    showBackHome: true,
    showLogout: true,
    body: `
      <div class="toolbar">
        <label>查詢欄位</label>
        <select id="searchField" class="select" style="width:140px">
          ${["書名", "作者", "主題", "ISBN"].map(item => `<option value="${item}" ${item === field ? "selected" : ""}>${item}</option>`).join("")}
        </select>
        <label>關鍵字</label>
        <input id="searchKeyword" class="input" style="width:260px" value="${escapeAttr(keyword)}" />
        <button class="btn primary" data-action="do-search">查詢</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>書名</th><th>作者</th><th>主題</th><th>ISBN</th><th>狀態</th></tr></thead>
          <tbody>
            ${books.map(book => `
              <tr data-action="open-book" data-book-id="${book.bookId}">
                <td>${escapeHtml(book.title)}</td>
                <td>${escapeHtml(book.author)}</td>
                <td>${escapeHtml(book.subject)}</td>
                <td>${escapeHtml(book.isbn)}</td>
                <td><span class="badge ${statusClass(book.status)}">${statusLabel(book.status)}</span></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `
  });
}

function isDaysAllowed(role, days) {
  return role === "VIP" ? [30, 60, 90].includes(days) : [30, 60].includes(days);
}

function renderBookDetailPage(bookId, message = "") {
  const book = findBook(bookId);
  if (!book) { renderSearchPage(state.lastSearchField, state.lastSearchKeyword); return; }
  const user = currentUser();
  const dayOptions = user?.role === "VIP" ? [30, 60, 90] : [30, 60];
  app.innerHTML = layout({
    title: "書本資訊 / 借書",
    showBackHome: true,
    showLogout: true,
    message,
    body: `
      <div class="card">
        <div class="info-grid">
          <div class="info-item"><strong>書名：</strong>${escapeHtml(book.title)}</div>
          <div class="info-item"><strong>ISBN：</strong>${escapeHtml(book.isbn)}</div>
          <div class="info-item"><strong>作者：</strong>${escapeHtml(book.author)}</div>
          <div class="info-item"><strong>主題：</strong>${escapeHtml(book.subject)}</div>
          <div class="info-item"><strong>出版者：</strong>${escapeHtml(book.publisher)}</div>
          <div class="info-item"><strong>狀態：</strong><span class="badge ${statusClass(book.status)}">${statusLabel(book.status)}</span></div>
        </div>
      </div>
      <div class="action-row">
        <button class="btn" data-action="back-search">回到館藏查詢</button>
        <button class="btn" data-action="view-history" data-book-id="${book.bookId}">查看書籍借閱紀錄</button>
      </div>
      <div class="card" style="padding: 18px 20px;">
        <div class="borrow-row">
          <label for="borrowDays"><strong>選擇借閱期限</strong></label>
          <select id="borrowDays" class="select" style="width:140px">
            ${dayOptions.map(day => `<option value="${day}">${day}</option>`).join("")}
          </select>
          <button class="btn primary" data-action="borrow-book" data-book-id="${book.bookId}" ${book.status !== "AVAILABLE" ? "disabled" : ""}>借書</button>
        </div>
      </div>
    `
  });
}

function renderRecordsPage(message = "") {
  updateOverdue();
  const user = currentUser();
  const records = state.records.filter(record => record.userId === user.userId);
  app.innerHTML = layout({
    title: "個人借閱紀錄",
    showBackHome: true,
    showLogout: true,
    message,
    body: `
      <div class="table-wrap">
        <table>
          <thead><tr><th>書名</th><th>ISBN</th><th>狀態</th><th>借閱日</th><th>歸還日</th><th>操作</th></tr></thead>
          <tbody>
            ${records.map(record => {
              const book = findBook(record.bookId);
              const active = record.status === "BORROWING" || record.status === "OVERDUE";
              return `
                <tr class="no-click">
                  <td>${escapeHtml(book?.title || "-")}</td>
                  <td>${escapeHtml(book?.isbn || "-")}</td>
                  <td><span class="badge ${statusClass(record.status)}">${statusLabel(record.status)}</span></td>
                  <td>${escapeHtml(record.borrowDate)}</td>
                  <td>${escapeHtml(record.returnDate || "-")}</td>
                  <td>${active ? `<button class="btn" data-action="return-book" data-book-id="${record.bookId}">還書</button>` : "-"}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `
  });
}

function borrowBook(bookId, days) {
  const user = currentUser();
  const book = findBook(bookId);
  if (!user || !book || book.status !== "AVAILABLE" || !isDaysAllowed(user.role, days)) {
    renderBookDetailPage(bookId, "借書失敗。");
    return;
  }
  const today = todayStr();
  state.records.push({
    recordId: state.nextRecordId++,
    userId: user.userId,
    bookId,
    borrowDate: today,
    dueDate: addDays(today, days),
    returnDate: null,
    status: "BORROWING"
  });
  book.status = "BORROWED";
  saveState();
  renderBookDetailPage(bookId, `借書成功。到期日：${addDays(today, days)}`);
}

function addDays(dateStr, days) {
  const date = new Date(dateStr + "T00:00:00");
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

function returnBook(bookId) {
  const user = currentUser();
  const record = state.records.find(item =>
    item.bookId === bookId &&
    item.userId === user.userId &&
    (item.status === "BORROWING" || item.status === "OVERDUE")
  );
  if (!record) { renderRecordsPage("還書失敗。"); return; }
  record.returnDate = todayStr();
  record.status = "RETURNED";
  const book = findBook(bookId);
  if (book) book.status = "AVAILABLE";
  saveState();
  renderRecordsPage("還書成功。");
}

function openHistory(bookId) {
  updateOverdue();
  const history = state.records.filter(record => record.bookId === bookId);
  const historyContent = document.getElementById("historyContent");
  historyContent.innerHTML = history.length
    ? history.map(record => `
        <div class="history-item">
          <div><strong>借閱者：</strong>${escapeHtml(record.userId)}</div>
          <div><strong>借閱日：</strong>${escapeHtml(record.borrowDate)}</div>
          <div><strong>到期日：</strong>${escapeHtml(record.dueDate)}</div>
          <div><strong>歸還日：</strong>${escapeHtml(record.returnDate || "-")}</div>
          <div><strong>狀態：</strong><span class="badge ${statusClass(record.status)}">${statusLabel(record.status)}</span></div>
        </div>
      `).join("")
    : `<div class="history-item">目前沒有借閱紀錄。</div>`;
  document.getElementById("historyDialog").showModal();
}

/* ===================== Admin pages ===================== */

function renderAdminLogin(message = "") {
  app.innerHTML = layout({
    title: "管理者登入",
    showBackHome: true,
    mode: "admin",
    message,
    body: `
      <div class="card auth-card">
        <form id="adminLoginForm">
          <div class="form-row"><label>管理者帳號</label><input class="input" name="adminId" required /></div>
          <div class="form-row"><label>密碼</label><input class="input" name="password" type="password" required /></div>
          <div class="center-row"><button class="btn primary" type="submit">登入</button></div>
          <p class="small-text" style="text-align:center">測試帳號：A001 / admin123</p>
        </form>
      </div>
    `
  });
  document.getElementById("adminLoginForm").onsubmit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.target);
    const adminId = (formData.get("adminId") || "").toString().trim();
    const password = (formData.get("password") || "").toString().trim();
    const admin = state.admins.find(item =>
      item.adminId.toLowerCase() === adminId.toLowerCase() &&
      item.password === password &&
      item.status === "ACTIVE"
    );
    if (!admin) { renderAdminLogin("登入失敗：帳號不存在、密碼錯誤，或帳號未啟用。"); return; }
    state.currentAdminId = admin.adminId;
    saveState();
    renderAdminHome();
  };
}

function renderAdminHome(message = "") {
  if (!currentAdmin()) { renderAdminLogin(); return; }
  updateOverdue();
  const activeUsers = state.users.filter(user => user.status === "ACTIVE").length;
  const availableBooks = state.books.filter(book => book.status === "AVAILABLE").length;
  const activeRecords = state.records.filter(record => record.status === "BORROWING" || record.status === "OVERDUE").length;
  const overdueRecords = state.records.filter(record => record.status === "OVERDUE").length;
  app.innerHTML = layout({
    title: "管理者後台",
    showBackHome: false,
    showLogout: true,
    mode: "admin",
    message,
    body: `
      <div class="stat-grid">
        <div class="card stat-card"><div>啟用使用者</div><div class="stat-number">${activeUsers}</div></div>
        <div class="card stat-card"><div>可借書籍</div><div class="stat-number">${availableBooks}</div></div>
        <div class="card stat-card"><div>借閱中紀錄</div><div class="stat-number">${activeRecords}</div></div>
        <div class="card stat-card"><div>逾期紀錄</div><div class="stat-number">${overdueRecords}</div></div>
      </div>
      <div class="hero-grid">
        <button class="big-card-btn" data-action="admin-books">書籍管理</button>
        <button class="big-card-btn" data-action="admin-users">使用者管理</button>
        <button class="big-card-btn" data-action="admin-records">借還紀錄管理</button>
        <button class="big-card-btn" data-action="admin-database">資料庫管理</button>
      </div>
    `
  });
}

function adminBookResults() {
  const key = (state.lastAdminBookKeyword || "").trim().toLowerCase();
  if (!key) return [...state.books];
  return state.books.filter(book =>
    String(book.bookId).includes(key) ||
    book.title.toLowerCase().includes(key) ||
    book.author.toLowerCase().includes(key) ||
    book.subject.toLowerCase().includes(key) ||
    book.isbn.toLowerCase().includes(key)
  );
}

function renderAdminBooks(message = "") {
  if (!currentAdmin()) { renderAdminLogin(); return; }
  const books = adminBookResults();
  app.innerHTML = layout({
    title: "書籍管理",
    showBackHome: true,
    showLogout: true,
    mode: "admin",
    message,
    body: `
      <div class="toolbar">
        <label>關鍵字</label>
        <input id="adminBookKeyword" class="input" style="width:280px" value="${escapeAttr(state.lastAdminBookKeyword || "")}" placeholder="書名、作者、主題、ISBN 或編號" />
        <button class="btn primary" data-action="admin-book-search">查詢</button>
        <button class="btn primary" data-action="admin-add-book">新增書籍</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>編號</th><th>書名</th><th>作者</th><th>主題</th><th>ISBN</th><th>狀態</th><th>操作</th></tr></thead>
          <tbody>
            ${books.map(book => `
              <tr class="no-click">
                <td>${book.bookId}</td><td>${escapeHtml(book.title)}</td><td>${escapeHtml(book.author)}</td><td>${escapeHtml(book.subject)}</td><td>${escapeHtml(book.isbn)}</td>
                <td><span class="badge ${statusClass(book.status)}">${statusLabel(book.status)}</span></td>
                <td><div class="admin-actions">
                  ${book.status !== "REMOVED"
                    ? `<button class="btn" data-action="admin-remove-book" data-book-id="${book.bookId}">下架</button>`
                    : `<button class="btn" data-action="admin-restore-book" data-book-id="${book.bookId}">恢復</button>`}
                </div></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `
  });
}

function renderAdminUsers(message = "") {
  if (!currentAdmin()) { renderAdminLogin(); return; }
  app.innerHTML = layout({
    title: "使用者管理",
    showBackHome: true,
    showLogout: true,
    mode: "admin",
    message,
    body: `
      <div class="message">提示：點擊任一使用者資料列，可以查看該使用者的帳號與密碼。</div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>學號</th><th>姓名</th><th>權限</th><th>狀態</th><th>未歸還數</th><th>操作</th></tr></thead>
          <tbody>
            ${state.users.map(user => {
              const activeCount = state.records.filter(record =>
                record.userId === user.userId &&
                (record.status === "BORROWING" || record.status === "OVERDUE")
              ).length;
              return `
                <tr data-action="admin-show-user-credentials" data-user-id="${escapeAttr(user.userId)}">
                  <td>${escapeHtml(user.userId)}</td>
                  <td>${escapeHtml(user.name)}</td>
                  <td><span class="badge ${statusClass(user.role)}">${statusLabel(user.role)}</span></td>
                  <td><span class="badge ${statusClass(user.status)}">${statusLabel(user.status)}</span></td>
                  <td>${activeCount}</td>
                  <td><div class="admin-actions">
                    ${user.status === "ACTIVE"
                      ? `<button class="btn" data-action="admin-suspend-user" data-user-id="${escapeAttr(user.userId)}">停權</button>`
                      : `<button class="btn" data-action="admin-restore-user" data-user-id="${escapeAttr(user.userId)}">復權</button>`}
                    <button class="btn danger" data-action="admin-delete-user" data-user-id="${escapeAttr(user.userId)}">註銷帳號</button>
                  </div></td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `
  });
}

function showUserCredentials(userId) {
  const user = findUser(userId);
  if (!user) { alert("找不到該使用者。"); return; }
  alert(
    `使用者帳密\n\n` +
    `學號：${user.userId}\n` +
    `姓名：${user.name}\n` +
    `密碼：${user.password}\n` +
    `權限：${statusLabel(user.role)}\n` +
    `狀態：${statusLabel(user.status)}`
  );
}

function renderAdminRecords(message = "") {
  if (!currentAdmin()) { renderAdminLogin(); return; }
  updateOverdue();
  const filter = state.lastAdminRecordFilter || "全部";
  const records = state.records.filter(record => filter === "全部" || record.status === filter);
  app.innerHTML = layout({
    title: "借還紀錄管理",
    showBackHome: true,
    showLogout: true,
    mode: "admin",
    message,
    body: `
      <div class="toolbar">
        <label>狀態篩選</label>
        <select id="adminRecordFilter" class="select" style="width:150px">
          ${["全部", "BORROWING", "OVERDUE", "RETURNED"].map(item => `<option value="${item}" ${item === filter ? "selected" : ""}>${item === "全部" ? "全部" : statusLabel(item)}</option>`).join("")}
        </select>
        <button class="btn primary" data-action="admin-record-filter">篩選</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>紀錄</th><th>學號</th><th>姓名</th><th>書名</th><th>借閱日</th><th>到期日</th><th>歸還日</th><th>狀態</th></tr></thead>
          <tbody>
            ${records.map(record => {
              const user = findUser(record.userId);
              const book = findBook(record.bookId);
              return `
                <tr class="no-click">
                  <td>${record.recordId}</td><td>${escapeHtml(record.userId)}</td><td>${escapeHtml(user?.name || "-")}</td><td>${escapeHtml(book?.title || "-")}</td>
                  <td>${escapeHtml(record.borrowDate)}</td><td>${escapeHtml(record.dueDate)}</td><td>${escapeHtml(record.returnDate || "-")}</td>
                  <td><span class="badge ${statusClass(record.status)}">${statusLabel(record.status)}</span></td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `
  });
}

function renderDatabasePage(message = "") {
  if (!currentAdmin()) { renderAdminLogin(); return; }
  const size = new Blob([JSON.stringify(state)]).size;
  app.innerHTML = layout({
    title: "資料庫管理",
    showBackHome: true,
    showLogout: true,
    mode: "admin",
    message,
    body: `
      <div class="card" style="padding:20px;margin-bottom:20px">
        <h2 style="margin-top:0">localStorage 暫存資料庫</h2>
        <p>目前靜態網頁版本使用瀏覽器 <strong>localStorage</strong> 當作暫時資料庫。</p>
        <p class="small-text">Storage Key：${escapeHtml(STORAGE_KEY)}</p>
        <p class="small-text">資料大小：約 ${size} bytes</p>
      </div>
      <div class="stat-grid">
        <div class="card stat-card"><div>管理者</div><div class="stat-number">${state.admins.length}</div></div>
        <div class="card stat-card"><div>使用者</div><div class="stat-number">${state.users.length}</div></div>
        <div class="card stat-card"><div>書籍</div><div class="stat-number">${state.books.length}</div></div>
        <div class="card stat-card"><div>借還紀錄</div><div class="stat-number">${state.records.length}</div></div>
      </div>
      <div class="action-row">
        <button class="btn primary" data-action="export-db">匯出資料庫 JSON</button>
        <button class="btn" data-action="reset-db">重設示範資料</button>
      </div>
    `
  });
}

function addBookByPrompt() {
  const title = prompt("請輸入書名");
  if (!title) return;
  const author = prompt("請輸入作者") || "";
  const subject = prompt("請輸入主題") || "";
  const isbn = prompt("請輸入 ISBN") || "";
  const publisher = prompt("請輸入出版社") || "";
  state.books.push({ bookId: state.nextBookId++, title, isbn, author, subject, publisher, status: "AVAILABLE" });
  saveState();
  renderAdminBooks("新增書籍成功。");
}

function deleteUserAccount(userId) {
  const user = findUser(userId);
  if (!user) { renderAdminUsers("找不到該使用者。"); return; }
  const hasActiveBorrow = state.records.some(record =>
    record.userId === userId &&
    (record.status === "BORROWING" || record.status === "OVERDUE")
  );
  if (hasActiveBorrow) {
    alert("此使用者仍有未歸還書籍，不能註銷帳號。");
    return;
  }
  if (!confirm(`確定要註銷「${user.name}（${user.userId}）」的帳號嗎？\n\n註銷後會從使用者清單移除，但歷史借閱紀錄會保留。`)) return;
  state.users = state.users.filter(item => item.userId !== userId);
  saveState();
  renderAdminUsers("使用者帳號已註銷。");
}

function exportDatabase() {
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "library-system-database.json";
  a.click();
  URL.revokeObjectURL(url);
}

document.getElementById("closeHistoryBtn").onclick = () => {
  document.getElementById("historyDialog").close();
};

document.addEventListener("click", event => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;

  if (action === "home") currentUser() ? renderHomePage() : renderStartPage();
  else if (action === "goto-auth") renderAuthPage("register");
  else if (action === "goto-admin") renderAdminLogin();
  else if (action === "switch-auth") renderAuthPage(target.dataset.mode);
  else if (action === "logout") { state.currentUserId = null; saveState(); renderAuthPage("login"); }
  else if (action === "goto-search") renderSearchPage();
  else if (action === "goto-records") renderRecordsPage();
  else if (action === "do-search") renderSearchPage(document.getElementById("searchField").value, document.getElementById("searchKeyword").value);
  else if (action === "open-book") renderBookDetailPage(Number(target.dataset.bookId));
  else if (action === "back-search") renderSearchPage(state.lastSearchField, state.lastSearchKeyword);
  else if (action === "view-history") openHistory(Number(target.dataset.bookId));
  else if (action === "borrow-book") borrowBook(Number(target.dataset.bookId), Number(document.getElementById("borrowDays").value));
  else if (action === "return-book") returnBook(Number(target.dataset.bookId));

  else if (action === "admin-home") renderAdminHome();
  else if (action === "admin-logout") { state.currentAdminId = null; saveState(); renderAdminLogin("已登出。"); }
  else if (action === "admin-books") renderAdminBooks();
  else if (action === "admin-users") renderAdminUsers();
  else if (action === "admin-records") renderAdminRecords();
  else if (action === "admin-database") renderDatabasePage();
  else if (action === "admin-book-search") { state.lastAdminBookKeyword = document.getElementById("adminBookKeyword").value; saveState(); renderAdminBooks(); }
  else if (action === "admin-add-book") addBookByPrompt();
  else if (action === "admin-remove-book") {
    const book = findBook(target.dataset.bookId);
    if (book && confirm(`確定下架「${book.title}」嗎？`)) { book.status = "REMOVED"; saveState(); renderAdminBooks("書籍已下架。"); }
  }
  else if (action === "admin-restore-book") {
    const book = findBook(target.dataset.bookId);
    if (book) {
      const active = state.records.some(record => Number(record.bookId) === Number(book.bookId) && !record.returnDate);
      book.status = active ? "BORROWED" : "AVAILABLE";
      saveState();
      renderAdminBooks("書籍已恢復。");
    }
  }
  else if (action === "admin-show-user-credentials") showUserCredentials(target.dataset.userId);
  else if (action === "admin-suspend-user") {
    event.stopPropagation();
    const user = findUser(target.dataset.userId);
    if (user && confirm(`確定停權 ${user.name} 嗎？`)) { user.status = "SUSPENDED"; saveState(); renderAdminUsers("使用者已停權。"); }
  }
  else if (action === "admin-restore-user") {
    event.stopPropagation();
    const user = findUser(target.dataset.userId);
    if (user) { user.status = "ACTIVE"; saveState(); renderAdminUsers("使用者已復權。"); }
  }
  else if (action === "admin-delete-user") {
    event.stopPropagation();
    deleteUserAccount(target.dataset.userId);
  }
  else if (action === "admin-record-filter") { state.lastAdminRecordFilter = document.getElementById("adminRecordFilter").value; saveState(); renderAdminRecords(); }
  else if (action === "export-db") exportDatabase();
  else if (action === "reset-db") {
    if (confirm("確定要重設所有示範資料嗎？")) {
      state = normalizeState(clone(seedState));
      state.currentAdminId = "A001";
      saveState();
      renderDatabasePage("資料庫已重設。");
    }
  }
});

renderStartPage();
