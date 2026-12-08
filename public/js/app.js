
// __dsaRegisterRolePatch: ensure selected #reg-role is always sent during registration
(function () {
  const origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (url.includes('/auth/register') && init && typeof init.body === 'string') {
      try {
        const parsed = JSON.parse(init.body);
        const selRole = document.getElementById('reg-role')?.value;
        if (selRole && !parsed.role) {
          parsed.role = selRole;
          init = { ...init, body: JSON.stringify(parsed) };
        }
      } catch (_) {}
    }
    return origFetch(input, init);
  };
})();

function formatAttemptRule(policy) {
  if (policy === 'first') return '1 graded try (exam mode)';
  if (policy === 'latest') return 'Retries allowed (latest score counts)';
  return 'Unlimited retries (highest score counts)';
}

const state = {
  token: localStorage.getItem('dsa_token') || null,
  user: null,
  topics: [],
  topicProgress: [],
  selectedTopicId: null,
  dataset: [],
  vizSteps: [],
  vizIndex: 0,
  vizTimer: null,
  activeQuiz: null,
  activeClassQuiz: null,
  activeGame: null,
  activeArenaContext: 'classroom',
  swapArray: [],
  swapSelectedIdx: null,
  swapCount: 0,
  sandboxArray: [10, 20, 30, 40],
  sandboxStack: [5, 15, 25],
  sandboxQueue: [10, 20, 30],
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  const el = document.getElementById('global-toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add('hidden'), 3400);
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const res = await fetch(`/api${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

// Auth and registration
document.getElementById('show-login-tab').addEventListener('click', () => {
  document.getElementById('show-login-tab').classList.add('active');
  document.getElementById('show-register-tab').classList.remove('active');
  document.getElementById('login-form').classList.remove('hidden');
  document.getElementById('register-form').classList.add('hidden');
  document.getElementById('login-error').classList.add('hidden');
});

document.getElementById('show-register-tab').addEventListener('click', () => {
  document.getElementById('show-register-tab').classList.add('active');
  document.getElementById('show-login-tab').classList.remove('active');
  document.getElementById('register-form').classList.remove('hidden');
  document.getElementById('login-form').classList.add('hidden');
  document.getElementById('login-error').classList.add('hidden');
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('login-error');
  errBox.classList.add('hidden');
  try {
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    const res = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('dsa_token', res.token);
    enterApp();
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('hidden');
  }
});

document.getElementById('reg-role').addEventListener('change', (e) => {
  const isStaff = e.target.value === 'INSTRUCTOR' || e.target.value === 'ADMIN';
  document.getElementById('reg-joincode-wrap').classList.toggle('hidden', isStaff);
  document.getElementById('reg-submit-btn').textContent = isStaff
    ? 'Create Instructor Account'
    : 'Create Student Account';
});

document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('login-error');
  errBox.classList.add('hidden');
  try {
    const role = document.getElementById('reg-role').value;
    const name = document.getElementById('reg-name').value;
    const username = document.getElementById('reg-username').value;
    const password = document.getElementById('reg-password').value;
    const joinCode = role === 'STUDENT' ? document.getElementById('reg-joincode').value : '';

    const res = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ role, name, username, password, joinCode }),
    });
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('dsa_token', res.token);
    enterApp();
    if (res.joinedClass) {
      showToast(`Welcome! Enrolled in ${res.joinedClass.title}.`);
    } else if (res.user.role === 'ADMIN') {
      showToast('Instructor account created!');
    }
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('hidden');
  }
});

document.getElementById('logout-btn').addEventListener('click', () => {
  state.token = null;
  state.user = null;
  state.topicProgress = [];
  state.selectedTopicId = null;
  localStorage.removeItem('dsa_token');
  document.getElementById('app-shell').classList.add('hidden');
  document.getElementById('login-view').classList.remove('hidden');
});

async function initSession() {
  if (!state.token) return;
  try {
    const res = await api('/auth/me');
    state.user = res.user;
    enterApp();
  } catch {
    localStorage.removeItem('dsa_token');
    state.token = null;
  }
}

function enterApp() {
  document.getElementById('login-view').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');
  document.getElementById('role-pill').textContent =
    state.user.role === 'ADMIN'
      ? 'SYSTEM ADMIN'
      : state.user.role === 'INSTRUCTOR'
      ? 'INSTRUCTOR'
      : 'STUDENT';
  document.getElementById('user-display').textContent = state.user.name;

  buildNavTabs();
  renderSandbox();
  loadTopics();

  if (state.user.role === 'STUDENT') {
    document.getElementById('gamification-hud').classList.remove('hidden');
    loadAdventureHub();
    loadStudentClassroomAndGames();
    loadStudentProgress();
    loadAdventureQuizzes();
    switchTab('adventure');
  } else {
    document.getElementById('gamification-hud').classList.add('hidden');
    loadAdminConsole();
    switchTab('admin-classes');
  }
}

function buildNavTabs() {
  const nav = document.getElementById('nav-tabs');
  const tabs =
    state.user.role === 'ADMIN' || state.user.role === 'INSTRUCTOR'
      ? [
          { id: 'admin-classes', label: 'Classrooms & Gradebook' },
          { id: 'admin', label: 'Submissions & Users' },
          { id: 'lab', label: 'Algorithm Lab' },
        ]
      : [
          { id: 'adventure', label: 'Practice Mode' },
          { id: 'lab', label: 'Algorithm Lab' },
          { id: 'quizzes', label: 'Quizzes' },
          { id: 'classroom', label: 'Classrooms' },
        ];

  nav.innerHTML = tabs
    .map((t) => `<button class="nav-btn" data-tab="${t.id}">${t.label}</button>`)
    .join('');

  nav.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
  document.getElementById(`tab-${tabId}`).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tabId);
  });
}

function updateMarkCompleteButton() {
  const btn = document.getElementById('mark-complete-btn');
  if (!btn) return;
  if (!state.selectedTopicId || !state.user || state.user.role !== 'STUDENT') {
    btn.disabled = false;
    btn.textContent = 'Mark Completed (+20 XP)';
    return;
  }
  const prog = (state.topicProgress || []).find((p) => p.topicId === state.selectedTopicId);
  const isCompleted = prog && prog.status === 'COMPLETED';
  btn.disabled = Boolean(isCompleted);
  btn.textContent = isCompleted ? 'Completed' : 'Mark Completed (+20 XP)';
}

function updateHud(summary) {
  if (!summary) return;
  if (Array.isArray(summary.topicProgress)) {
    state.topicProgress = summary.topicProgress;
    updateMarkCompleteButton();
  }
  if (summary.adventure) {
    document.getElementById('hud-adv-level').textContent = summary.adventure.level;
    document.getElementById('hud-adv-rank').textContent = summary.adventure.rankTitle;
    document.getElementById('hud-adv-points').textContent = summary.adventure.points;

    const advHead = document.getElementById('adv-rank-heading');
    const advSub = document.getElementById('adv-rank-sub');
    if (advHead) {
      advHead.textContent = `Level ${summary.adventure.level} (${summary.adventure.rankTitle})`;
      advSub.textContent = `${summary.adventure.points} / ${summary.adventure.nextLevelPoints} XP to next level`;
    }
  }
  if (summary.classroom) {
    document.getElementById('hud-cls-level').textContent = summary.classroom.level;
    document.getElementById('hud-cls-rank').textContent = summary.classroom.rankTitle;
    document.getElementById('hud-cls-points').textContent = summary.classroom.points;
  }
  if (Array.isArray(summary.badges)) {
    const badgesEl = document.getElementById('adv-badges-list');
    if (badgesEl) {
      badgesEl.innerHTML =
        summary.badges.length === 0
          ? '<span class="muted">Complete topics or challenges to earn badges.</span>'
          : summary.badges
              .map(
                (b) => `
              <div class="badge-chip" title="${b.badge_desc}">
                <strong>${b.badge_title}</strong>
                <span class="muted">${b.badge_desc}</span>
              </div>`
              )
              .join('');
    }
  }
}

// Practice challenges and leaderboard
async function loadAdventureHub() {
  try {
    const [advGames, leaderboard] = await Promise.all([
      api('/games/adventure'),
      api('/adventure/leaderboard'),
    ]);

    const gamesEl = document.getElementById('adventure-games-list');
    gamesEl.innerHTML =
      advGames.length === 0
        ? '<p class="muted">No practice challenges available yet.</p>'
        : advGames
            .map(
              (g) => `
            <div class="game-card">
              <div>
                <span class="pill ${g.completed ? '' : 'pill-purple'}">${
                g.completed ? 'COMPLETED' : `+${g.pointsReward} XP`
              }</span>
                <span class="muted" style="margin-left:0.4rem;">${g.topicTitle}</span>
                <h4 style="margin-top:0.45rem;">${g.title}</h4>
                <p class="muted">${g.promptText}</p>
              </div>
              <button class="btn btn-primary btn-sm play-adv-game-btn" data-id="${g.gameId}">
                ${g.completed ? 'Play Again' : 'Start'}
              </button>
            </div>`
            )
            .join('');

    gamesEl.querySelectorAll('.play-adv-game-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gameObj = advGames.find((item) => item.gameId === Number(btn.dataset.id));
        if (gameObj) openGameArena(gameObj, 'adventure');
      });
    });

    const lbEl = document.getElementById('adventure-leaderboard-list');
    lbEl.innerHTML =
      leaderboard.length === 0
        ? '<p class="muted">No scores recorded yet.</p>'
        : leaderboard
            .map(
              (entry) => `
            <div class="list-item">
              <div>
                <strong>#${entry.rank} ${entry.name}</strong> (<code>${entry.username}</code>)
                <div class="muted">Lv.${entry.level} ${entry.rankTitle} • ${entry.badgeCount} badge(s) • ${entry.questsCompleted} topic(s) completed</div>
              </div>
              <span class="pill pill-purple">${entry.adventurePoints} XP</span>
            </div>`
            )
            .join('');
  } catch (err) {
    showToast(err.message);
  }
}

document.getElementById('close-adv-arena-btn').addEventListener('click', () => {
  document.getElementById('adv-arena-card').classList.add('hidden');
  state.activeGame = null;
});

// Student classrooms and coursework
document.getElementById('join-class-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const joinCode = document.getElementById('join-code-input').value;
    const res = await api('/classes/join', {
      method: 'POST',
      body: JSON.stringify({ joinCode }),
    });
    document.getElementById('join-code-input').value = '';
    showToast(res.message);
    loadStudentClassroomAndGames();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('close-class-lb-btn').addEventListener('click', () => {
  document.getElementById('class-leaderboard-card').classList.add('hidden');
});

async function openClassLeaderboard(classroomId) {
  try {
    const data = await api(`/classes/${classroomId}/leaderboard`);
    const card = document.getElementById('class-leaderboard-card');
    card.classList.remove('hidden');
    document.getElementById('class-lb-title').textContent = `${data.classroom.title} (${data.classroom.section})`;

    document.getElementById('class-leaderboard-list').innerHTML =
      data.leaderboard.length === 0
        ? '<p class="muted">No students enrolled yet.</p>'
        : data.leaderboard
            .map(
              (s) => `
            <div class="list-item">
              <div>
                <strong>#${s.rank} ${s.name}</strong> (<code>${s.username}</code>)
                <div class="muted">Course Rank: Lv.${s.courseLevel} ${s.courseRankTitle} • Missions: ${s.missionGradePct}% • Quizzes: ${s.quizGradePct}%</div>
              </div>
              <div class="inline-controls">
                <span class="pill">${s.overallGradePct}% Course Grade</span>
                <span class="pill pill-warn">${s.classroomPoints} Class XP</span>
              </div>
            </div>`
            )
            .join('');

    card.scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    showToast(err.message);
  }
}

function renderStudentClassroomFilteredView() {
  const esc =
    typeof escapeHtml === 'function'
      ? escapeHtml
      : (v) =>
          String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const data = state.studentClassData || { classes: [], games: [], classQuizzes: [] };
  const filter = state.studentClassFilter || { classroomId: 'ALL', search: '', status: 'ALL' };
  const { classes, games, classQuizzes } = data;

  const classGrid = document.getElementById('student-classes-grid');
  if (!classGrid) return;

  // Inject filter bar once above #student-classes-grid
  let filterBar = document.getElementById('student-multi-class-bar');
  if (!filterBar) {
    filterBar = document.createElement('div');
    filterBar.id = 'student-multi-class-bar';
    filterBar.className = 'panel';
    filterBar.style.cssText = 'margin-bottom:1rem; padding:0.85rem 1rem;';
    filterBar.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.6rem;">
        <div>
          <strong id="student-enrolled-summary">Enrolled Classrooms</strong>
          <span class="muted" style="margin-left:0.5rem; font-size:0.84rem;">Click a classroom card or select a section to filter missions &amp; quizzes</span>
        </div>
        <div class="inline-controls" style="flex-wrap:wrap; gap:0.5rem;">
          <input type="text" id="student-class-search" placeholder="Search course, section, or code..." style="min-width:200px;" />
          <select id="student-class-select" style="min-width:210px;">
            <option value="ALL">All Enrolled Classrooms</option>
          </select>
          <select id="student-work-status">
            <option value="ALL">All Assignments</option>
            <option value="PENDING">Pending / Unsubmitted</option>
            <option value="COMPLETED">Completed Only</option>
          </select>
          <button type="button" id="student-class-reset-btn" class="btn btn-ghost btn-sm hidden">Show All</button>
        </div>
      </div>
    `;
    classGrid.parentElement?.insertBefore(filterBar, classGrid);

    document.getElementById('student-class-search')?.addEventListener('input', (e) => {
      state.studentClassFilter.search = e.target.value;
      renderStudentClassroomFilteredView();
    });
    document.getElementById('student-class-select')?.addEventListener('change', (e) => {
      state.studentClassFilter.classroomId = e.target.value;
      renderStudentClassroomFilteredView();
    });
    document.getElementById('student-work-status')?.addEventListener('change', (e) => {
      state.studentClassFilter.status = e.target.value;
      renderStudentClassroomFilteredView();
    });
    document.getElementById('student-class-reset-btn')?.addEventListener('click', () => {
      state.studentClassFilter = { classroomId: 'ALL', search: '', status: 'ALL' };
      const sInp = document.getElementById('student-class-search');
      const cSel = document.getElementById('student-class-select');
      const wSel = document.getElementById('student-work-status');
      if (sInp) sInp.value = '';
      if (cSel) cSel.value = 'ALL';
      if (wSel) wSel.value = 'ALL';
      renderStudentClassroomFilteredView();
    });
  }

  filterBar.style.display = classes.length === 0 ? 'none' : '';
  if (filter.classroomId !== 'ALL' && !classes.some((c) => String(c.classroom_id) === String(filter.classroomId))) {
    filter.classroomId = 'ALL';
  }

  const summaryEl = document.getElementById('student-enrolled-summary');
  if (summaryEl) {
    summaryEl.textContent = `Enrolled Classrooms (${classes.length})`;
  }

  const classSelect = document.getElementById('student-class-select');
  if (classSelect) {
    classSelect.innerHTML =
      `<option value="ALL">All Enrolled Classrooms (${classes.length})</option>` +
      classes
        .map((c) => `<option value="${c.classroom_id}">${esc(c.title)} (${esc(c.section)})</option>`)
        .join('');
    classSelect.value = String(filter.classroomId);
  }

  const resetBtn = document.getElementById('student-class-reset-btn');
  if (resetBtn) {
    const isFiltered = filter.classroomId !== 'ALL' || filter.search.trim() !== '' || filter.status !== 'ALL';
    resetBtn.classList.toggle('hidden', !isFiltered);
  }

  const q = filter.search.trim().toLowerCase();
  const visibleClasses = classes.filter(
    (c) =>
      !q ||
      `${c.title} ${c.section} ${c.join_code} ${c.instructor_name}`.toLowerCase().includes(q)
  );

  classGrid.innerHTML =
    classes.length === 0
      ? '<p class="muted">You have not joined any classrooms yet. Enter a class code above.</p>'
      : visibleClasses.length === 0
      ? '<p class="muted">No enrolled classrooms match your search.</p>'
      : visibleClasses
          .map((c) => {
            const gs = c.gradeSummary || { missionGradePct: 0, quizGradePct: 0, overallGradePct: 0 };
            const isFocused = String(filter.classroomId) === String(c.classroom_id);
            return `
          <div class="class-card" data-focus-class="${c.classroom_id}" style="cursor:pointer; border:${isFocused ? '2px solid var(--primary)' : ''};">
            <div>
              <div class="inline-controls" style="justify-content:space-between;">
                <div><span class="pill">${esc(c.section)}</span> <code>${esc(c.join_code)}</code></div>
                <span class="pill pill-warn">${c.classroom_points} Class XP</span>
              </div>
              <h3 style="margin-top:0.45rem;">${esc(c.title)}</h3>
              <p class="muted">${esc(c.description || '')}</p>
            </div>
            <div class="grade-box">
              <div>
                <div class="muted" style="font-size:0.78rem;">Current Course Grade (${c.mission_weight}% Missions / ${c.quiz_weight}% Quizzes)</div>
                <strong style="font-size:1.1rem;color:var(--secondary);">${gs.overallGradePct}%</strong>
                <span class="muted" style="font-size:0.8rem;"> (Missions: ${gs.missionGradePct}% • Quizzes: ${gs.quizGradePct}%)</span>
              </div>
              <button type="button" class="btn btn-ghost btn-sm view-class-lb-btn" data-id="${c.classroom_id}">Class Standings</button>
            </div>
            <div class="muted">Instructor: <strong>${esc(c.instructor_name)}</strong> • ${c.game_count} mission(s) • ${c.quiz_count} quiz(zes)</div>
          </div>`;
          })
          .join('');

  classGrid.querySelectorAll('.view-class-lb-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openClassLeaderboard(Number(btn.dataset.id));
    });
  });

  classGrid.querySelectorAll('[data-focus-class]').forEach((card) => {
    card.addEventListener('click', () => {
      const cid = card.getAttribute('data-focus-class');
      state.studentClassFilter.classroomId = String(state.studentClassFilter.classroomId) === String(cid) ? 'ALL' : cid;
      renderStudentClassroomFilteredView();
    });
  });

  const matchingClassIds = new Set(visibleClasses.map((c) => String(c.classroom_id)));
  const matchesSectionAndStatus = (itemClassId, isDone) => {
    const cid = String(itemClassId);
    if (filter.classroomId !== 'ALL' && cid !== String(filter.classroomId)) return false;
    if (q && !matchingClassIds.has(cid)) return false;
    if (filter.status === 'PENDING' && isDone) return false;
    if (filter.status === 'COMPLETED' && !isDone) return false;
    return true;
  };

  const filteredGames = games.filter((g) => matchesSectionAndStatus(g.classroomId, Boolean(g.completed)));
  const gamesList = document.getElementById('student-games-list');
  const gamesHeader = gamesList?.parentElement?.querySelector('.panel-header h3');
  if (gamesHeader) {
    gamesHeader.textContent =
      filteredGames.length === games.length
        ? `Assigned Missions (${games.length})`
        : `Assigned Missions (${filteredGames.length} of ${games.length})`;
  }

  gamesList.innerHTML =
    games.length === 0
      ? '<p class="muted">No missions assigned yet.</p>'
      : filteredGames.length === 0
      ? '<p class="muted">No missions match the selected classroom or status filter.</p>'
      : filteredGames
          .map(
            (g) => `
          <div class="list-item">
            <div style="flex:1;">
              <div>
                <span class="pill ${g.completed ? '' : 'pill-warn'}">${
              g.completed ? `SCORE: ${g.bestScore}/${g.maxPoints}` : `UNSUBMITTED (${g.maxPoints} pts)`
            }</span>
                <span class="muted" style="margin-left:0.4rem;">${esc(g.classroomTitle)} • Policy: <code>${esc(g.gradingPolicy)}</code> • +${g.pointsReward} Class XP</span>
              </div>
              <h4 style="margin-top:0.4rem;">${esc(g.title)}</h4>
              <p class="muted">${esc(g.promptText)}</p>
              ${
                g.instructorNote
                  ? `<div class="instructor-note"><strong>Instructor Note:</strong> ${esc(g.instructorNote)}</div>`
                  : ''
              }
            </div>
            <button class="btn btn-primary btn-sm play-game-btn" data-id="${g.gameId}">
              ${g.completed ? 'Retry Mission' : 'Start Mission'}
            </button>
          </div>`
          )
          .join('');

  gamesList.querySelectorAll('.play-game-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const gameObj = games.find((item) => item.gameId === Number(btn.dataset.id));
      if (gameObj) openGameArena(gameObj, 'classroom');
    });
  });

  const filteredQuizzes = classQuizzes.filter((qz) => matchesSectionAndStatus(qz.classroom_id, qz.best_score !== null));
  const cQuizzesEl = document.getElementById('student-class-quizzes-list');
  const quizzesHeader = cQuizzesEl?.parentElement?.querySelector('.panel-header h3');
  if (quizzesHeader) {
    quizzesHeader.textContent =
      filteredQuizzes.length === classQuizzes.length
        ? `Assigned Quizzes (${classQuizzes.length})`
        : `Assigned Quizzes (${filteredQuizzes.length} of ${classQuizzes.length})`;
  }

  cQuizzesEl.innerHTML =
    classQuizzes.length === 0
      ? '<p class="muted">No quizzes assigned yet.</p>'
      : filteredQuizzes.length === 0
      ? '<p class="muted">No quizzes match the selected classroom or status filter.</p>'
      : filteredQuizzes
          .map(
            (qz) => `
          <div class="list-item">
            <div style="flex:1;">
              <div>
                <span class="pill ${qz.best_score !== null ? '' : 'pill-warn'}">${
              qz.best_score !== null ? `SCORE: ${qz.best_score}%` : `UNATTEMPTED (${qz.max_points} pts)`
            }</span>
                <span class="muted" style="margin-left:0.4rem;">${esc(qz.classroom_title)} • Policy: <code>${esc(qz.grading_policy)}</code> • ${qz.question_count} Qs</span>
              </div>
              <h4 style="margin-top:0.4rem;">${esc(qz.title)}</h4>
              <div class="muted">Topic: ${esc(qz.topic_title)}</div>
              ${
                qz.latest_instructor_note
                  ? `<div class="instructor-note"><strong>Instructor Note:</strong> ${esc(qz.latest_instructor_note)}</div>`
                  : ''
              }
            </div>
            <button class="btn btn-secondary btn-sm start-class-quiz-btn" data-id="${qz.quiz_id}">
              ${qz.best_score !== null ? 'Retake Quiz' : 'Start Quiz'}
            </button>
          </div>`
          )
          .join('');

  cQuizzesEl.querySelectorAll('.start-class-quiz-btn').forEach((btn) => {
    btn.addEventListener('click', () => startClassQuiz(Number(btn.dataset.id)));
  });
}

async function loadStudentClassroomAndGames() {
  try {
    const [classes, games, classQuizzes] = await Promise.all([
      api('/classes/me'),
      api('/games/classroom'),
      api('/quizzes?mode=classroom'),
    ]);

    state.studentClassData = { classes, games, classQuizzes };
    if (!state.studentClassFilter) {
      state.studentClassFilter = { classroomId: 'ALL', search: '', status: 'ALL' };
    }
    renderStudentClassroomFilteredView();
  } catch (err) {
    showToast(err.message);
  }
}

// Shared interactive challenge runner
document.getElementById('close-arena-btn').addEventListener('click', () => {
  document.getElementById('game-arena-card').classList.add('hidden');
  state.activeGame = null;
});

function openGameArena(game, context = 'classroom') {
  state.activeGame = game;
  state.activeArenaContext = context;

  const isAdv = context === 'adventure';
  const arena = document.getElementById(isAdv ? 'adv-arena-card' : 'game-arena-card');
  const fb = document.getElementById(isAdv ? 'adv-arena-feedback' : 'arena-feedback');
  fb.classList.add('hidden');
  arena.classList.remove('hidden');

  document.getElementById(isAdv ? 'adv-arena-badge' : 'arena-badge').textContent = isAdv
    ? `${game.algorithmName} • +${game.pointsReward} XP`
    : `${game.algorithmName} • ${game.maxPoints} pts • +${game.pointsReward} Class XP`;
  document.getElementById(isAdv ? 'adv-arena-title' : 'arena-title').textContent = game.title;
  document.getElementById(isAdv ? 'adv-arena-prompt' : 'arena-prompt').textContent = game.promptText;

  const body = document.getElementById(isAdv ? 'adv-arena-body' : 'arena-body');

  if (game.gameType === 'PREDICT_NEXT_STEP') {
    const cellsHtml = game.dataset
      .map((val, idx) => `<div class="ds-cell"><strong>${val}</strong><small>[${idx}]</small></div>`)
      .join('');

    const choicesHtml = game.choices
      .map(
        (c) => `<button type="button" class="btn btn-ghost arena-choice-btn" data-val="${c}">Inspect: ${c}</button>`
      )
      .join('');

    body.innerHTML = `
      <div class="sub-box">
        <div class="muted">Dataset ${game.targetValue !== null ? `(Target: ${game.targetValue})` : ''}:</div>
        <div class="ds-cells">${cellsHtml}</div>
        <div class="choice-grid">${choicesHtml}</div>
      </div>`;

    body.querySelectorAll('.arena-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => submitGameAnswer(btn.dataset.val));
    });
  } else if (game.gameType === 'SORT_BUILDER') {
    state.swapArray = [...game.dataset];
    state.swapSelectedIdx = null;
    state.swapCount = 0;
    renderSwapPuzzle();
  } else if (game.gameType === 'COMPLEXITY_ARENA') {
    const choicesHtml = game.choices
      .map(
        (algo) =>
          `<button type="button" class="btn btn-ghost arena-choice-btn" data-val="${algo}">Run ${algo}</button>`
      )
      .join('');

    body.innerHTML = `
      <div class="sub-box">
        <div class="muted">Input Size: <strong>${game.datasetSize.toLocaleString()} random integers</strong> • Time Budget: <strong>${game.timeLimitMs} ms</strong></div>
        <div class="choice-grid">${choicesHtml}</div>
      </div>`;

    body.querySelectorAll('.arena-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => submitGameAnswer(btn.dataset.val));
    });
  }

  arena.scrollIntoView({ behavior: 'smooth' });
}

function renderSwapPuzzle() {
  const isAdv = state.activeArenaContext === 'adventure';
  const body = document.getElementById(isAdv ? 'adv-arena-body' : 'arena-body');
  const tilesHtml = state.swapArray
    .map(
      (val, idx) => `
      <div class="ds-cell swap-tile ${state.swapSelectedIdx === idx ? 'selected' : ''}" data-idx="${idx}">
        <strong>${val}</strong>
        <small>[${idx}]</small>
      </div>`
    )
    .join('');

  body.innerHTML = `
    <div class="sub-box">
      <div class="muted">Click one tile, then click another tile to swap them. Swaps made: <strong>${state.swapCount}</strong></div>
      <div class="ds-cells">${tilesHtml}</div>
      <div class="inline-controls" style="margin-top:0.85rem;">
        <button type="button" id="submit-swap-btn" class="btn btn-secondary btn-sm">Check Sorted Order</button>
        <button type="button" id="reset-swap-btn" class="btn btn-ghost btn-sm">Reset Tiles</button>
      </div>
    </div>`;

  body.querySelectorAll('.swap-tile').forEach((tile) => {
    tile.addEventListener('click', () => {
      const idx = Number(tile.dataset.idx);
      if (state.swapSelectedIdx === null) {
        state.swapSelectedIdx = idx;
      } else if (state.swapSelectedIdx === idx) {
        state.swapSelectedIdx = null;
      } else {
        const tmp = state.swapArray[state.swapSelectedIdx];
        state.swapArray[state.swapSelectedIdx] = state.swapArray[idx];
        state.swapArray[idx] = tmp;
        state.swapSelectedIdx = null;
        state.swapCount++;
      }
      renderSwapPuzzle();
    });
  });

  document.getElementById('reset-swap-btn').addEventListener('click', () => {
    state.swapArray = [...state.activeGame.dataset];
    state.swapSelectedIdx = null;
    state.swapCount = 0;
    renderSwapPuzzle();
  });

  document.getElementById('submit-swap-btn').addEventListener('click', () => {
    submitGameAnswer(state.swapArray);
  });
}

async function submitGameAnswer(answer) {
  if (!state.activeGame) return;
  try {
    const res = await api(`/games/${state.activeGame.gameId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    });

    const isAdv = state.activeArenaContext === 'adventure';
    const fb = document.getElementById(isAdv ? 'adv-arena-feedback' : 'arena-feedback');
    fb.className = `alert ${res.isCorrect ? 'alert-success' : 'alert-error'}`;
    const xpLabel = isAdv ? 'XP' : 'Class XP';
    const gradeNote = !isAdv && res.isCorrect ? ` • Score: ${res.score}/${res.maxPoints}` : '';
    fb.textContent =
      res.feedbackMessage +
      (res.pointsAwarded > 0 ? ` (+${res.pointsAwarded} ${xpLabel}!)` : '') +
      gradeNote;
    fb.classList.remove('hidden');

    if (res.progressSummary) updateHud(res.progressSummary);
    loadAdventureHub();
    loadStudentClassroomAndGames();
    loadStudentProgress();
  } catch (err) {
    showToast(err.message);
  }
}

// Course quiz runner
document.getElementById('close-class-quiz-btn').addEventListener('click', () => {
  document.getElementById('class-quiz-runner').classList.add('hidden');
  state.activeClassQuiz = null;
});

async function startClassQuiz(quizId) {
  try {
    const data = await api(`/quizzes/${quizId}`);
    state.activeClassQuiz = data;
    const runner = document.getElementById('class-quiz-runner');
    document.getElementById('class-quiz-result').classList.add('hidden');
    runner.classList.remove('hidden');
    document.getElementById('class-quiz-title').textContent = data.quiz.title;

    const form = document.getElementById('class-quiz-form');
    form.classList.remove('hidden');
    form.innerHTML =
      data.questions
        .map((q, idx) => {
          if (Array.isArray(q.options) && q.options.length > 0) {
            const radios = q.options
              .map(
                (opt) => `
                <label class="radio-option">
                  <input type="radio" name="cq_${q.questionId}" value="${opt}" required />
                  <span>${opt}</span>
                </label>`
              )
              .join('');
            return `<div><div class="muted" style="margin-bottom:0.35rem;">${idx + 1}. ${q.questionText}</div>${radios}</div>`;
          }
          return `
            <label>
              <span>${idx + 1}. ${q.questionText}</span>
              <input type="text" name="cq_${q.questionId}" placeholder="Type your answer" required />
            </label>`;
        })
        .join('') + `<button type="submit" class="btn btn-secondary">Submit Course Quiz</button>`;

    runner.scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    showToast(err.message);
  }
}

document.getElementById('class-quiz-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.activeClassQuiz) return;

  const answers = {};
  state.activeClassQuiz.questions.forEach((q) => {
    const checkedRadio = e.target.querySelector(`input[name="cq_${q.questionId}"]:checked`);
    const textInput = e.target.querySelector(`input[type="text"][name="cq_${q.questionId}"]`);
    answers[q.questionId] = checkedRadio ? checkedRadio.value : textInput ? textInput.value : '';
  });

  try {
    const res = await api(`/quizzes/${state.activeClassQuiz.quiz.quizId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    });

    e.target.classList.add('hidden');
    const resBox = document.getElementById('class-quiz-result');
    resBox.classList.remove('hidden');
    resBox.innerHTML = `
      <h4>Course Quiz Score: ${res.score}% (${res.correctCount}/${res.totalQuestions}) ${
      res.pointsEarned > 0 ? `• +${res.pointsEarned} Classroom XP` : ''
    }</h4>
      <div class="item-list" style="margin-top:0.6rem;">
        ${res.breakdown
          .map(
            (b) => `
          <div class="list-item">
            <div>
              <strong>${b.questionText}</strong>
              <div class="muted">Your answer: ${b.userAnswer} | Expected: ${b.correctAnswer}</div>
            </div>
            <span class="pill">${b.isCorrect ? 'CORRECT' : 'INCORRECT'}</span>
          </div>`
          )
          .join('')}
      </div>`;

    if (res.progressSummary) updateHud(res.progressSummary);
    loadStudentClassroomAndGames();
    loadStudentProgress();
    showToast(`Course Quiz submitted! Recorded ${res.score}%.`);
  } catch (err) {
    showToast(err.message);
  }
});

// Topics and data structures
async function loadTopics() {
  try {
    state.topics = await api('/topics');
    const grid = document.getElementById('topics-grid');
    grid.innerHTML = state.topics
      .map(
        (t) => `
        <div class="topic-card" data-id="${t.topicId}">
          <h3>${t.title}</h3>
          <p class="muted" style="margin-top:0.4rem;">${t.description}</p>
        </div>`
      )
      .join('');

    grid.querySelectorAll('.topic-card').forEach((card) => {
      card.addEventListener('click', () => openTopicDetails(Number(card.dataset.id)));
    });
  } catch (err) {
    showToast(err.message);
  }
}

async function openTopicDetails(topicId) {
  try {
    state.selectedTopicId = topicId;
    updateMarkCompleteButton();
    const data = await api(`/topics/${topicId}`);
    document.getElementById('topic-detail-card').classList.remove('hidden');
    document.getElementById('detail-topic-title').textContent = data.topic.title;
    document.getElementById('detail-topic-desc').textContent = data.topic.description;

    document.getElementById('detail-ds-list').innerHTML =
      data.dataStructures.length === 0
        ? '<p class="muted">No data structures listed under this topic.</p>'
        : data.dataStructures
            .map(
              (ds) => `
            <div class="list-item">
              <div>
                <strong>${ds.name}</strong>
                <div class="muted">${ds.description}</div>
                <code>${ds.complexity}</code>
              </div>
            </div>`
            )
            .join('');

    document.getElementById('detail-algo-list').innerHTML =
      data.algorithms.length === 0
        ? '<p class="muted">No algorithms listed under this topic.</p>'
        : data.algorithms
            .map(
              (al) => `
            <div class="list-item">
              <div style="width:100%;">
                <strong>${escapeHtml(al.name)}</strong> <span class="pill">${escapeHtml(al.category)}</span>
                <div class="muted">${escapeHtml(al.description)}</div>
                <div><code>${escapeHtml(al.complexity)}</code></div>
                <small class="muted" style="display:block;margin-top:0.25rem;">Requirement: ${escapeHtml(al.requirements)}</small>
                ${
                  al.useCase
                    ? `<small class="muted" style="display:block;margin-top:0.25rem;"><strong>When to use:</strong> ${escapeHtml(al.useCase)}</small>`
                    : ''
                }
                ${
                  al.pseudocode
                    ? `<details class="algo-pseudocode"><summary>View Pseudocode</summary><pre class="mono-note">${escapeHtml(al.pseudocode)}</pre></details>`
                    : ''
                }
              </div>
            </div>`
            )
            .join('');
  } catch (err) {
    showToast(err.message);
  }
}

document.getElementById('mark-complete-btn').addEventListener('click', async () => {
  const btn = document.getElementById('mark-complete-btn');
  if (!state.selectedTopicId || state.user.role !== 'STUDENT' || btn.disabled) return;
  try {
    const summary = await api('/progress', {
      method: 'PATCH',
      body: JSON.stringify({
        topicId: state.selectedTopicId,
        status: 'COMPLETED',
      }),
    });
    updateHud(summary);
    loadStudentProgress();
    loadAdventureHub();
    showToast(
      summary.pointsAwarded > 0
        ? `Topic marked complete (+${summary.pointsAwarded} Adventure XP).`
        : 'Topic already completed.'
    );
  } catch (err) {
    showToast(err.message);
  }
});

// Interactive Array, Stack & Queue Sandboxes
function renderSandbox() {
  document.getElementById('array-visual').innerHTML = state.sandboxArray
    .map((v, i) => `<div class="ds-cell"><strong>${v}</strong><small>[${i}]</small></div>`)
    .join('');

  document.getElementById('stack-visual').innerHTML = state.sandboxStack
    .map(
      (v, i) =>
        `<div class="ds-cell"><strong>${v}</strong><small>${
          i === state.sandboxStack.length - 1 ? 'TOP' : i
        }</small></div>`
    )
    .join('');

  document.getElementById('queue-visual').innerHTML = state.sandboxQueue
    .map((v, i, arr) => {
      let label = i;
      if (arr.length === 1) label = 'FRONT / REAR';
      else if (i === 0) label = 'FRONT';
      else if (i === arr.length - 1) label = 'REAR';
      return `<div class="ds-cell"><strong>${v}</strong><small>${label}</small></div>`;
    })
    .join('');
}

document.getElementById('array-insert-btn').addEventListener('click', () => {
  const val = Number(document.getElementById('array-val-input').value);
  const idxRaw = document.getElementById('array-idx-input').value;
  if (Number.isNaN(val)) return showToast('Enter a number to insert.');
  const idx = idxRaw === '' ? state.sandboxArray.length : Math.max(0, Math.min(state.sandboxArray.length, Number(idxRaw)));
  state.sandboxArray.splice(idx, 0, val);
  renderSandbox();
  document.getElementById('array-log').textContent = `Inserted ${val} at index ${idx}. Length: ${state.sandboxArray.length}`;
});

document.getElementById('array-remove-btn').addEventListener('click', () => {
  const idxRaw = document.getElementById('array-idx-input').value;
  const idx = idxRaw === '' ? state.sandboxArray.length - 1 : Number(idxRaw);
  if (idx < 0 || idx >= state.sandboxArray.length) return showToast('Invalid array index.');
  const [removed] = state.sandboxArray.splice(idx, 1);
  renderSandbox();
  document.getElementById('array-log').textContent = `Removed ${removed} from index ${idx}.`;
});

document.getElementById('stack-push-btn').addEventListener('click', () => {
  const val = Number(document.getElementById('stack-val-input').value);
  if (Number.isNaN(val)) return showToast('Enter a number to push.');
  state.sandboxStack.push(val);
  renderSandbox();
  document.getElementById('stack-log').textContent = `Pushed ${val} onto Stack (LIFO).`;
});

document.getElementById('stack-pop-btn').addEventListener('click', () => {
  if (state.sandboxStack.length === 0) return showToast('Stack underflow: stack is empty.');
  const popped = state.sandboxStack.pop();
  renderSandbox();
  document.getElementById('stack-log').textContent = `Popped ${popped} from top of Stack.`;
});

document.getElementById('stack-peek-btn').addEventListener('click', () => {
  if (state.sandboxStack.length === 0) return showToast('Stack is empty.');
  const top = state.sandboxStack[state.sandboxStack.length - 1];
  document.getElementById('stack-log').textContent = `Peek top element: ${top}`;
});

document.getElementById('queue-enqueue-btn').addEventListener('click', () => {
  const raw = document.getElementById('queue-val-input').value;
  const val = Number(raw);
  if (raw.trim() === '' || Number.isNaN(val)) return showToast('Enter a number to enqueue.');
  state.sandboxQueue.push(val);
  renderSandbox();
  document.getElementById('queue-log').textContent = `Enqueued ${val} at rear of Queue (FIFO).`;
});

document.getElementById('queue-dequeue-btn').addEventListener('click', () => {
  if (state.sandboxQueue.length === 0) return showToast('Queue underflow: queue is empty.');
  const dequeued = state.sandboxQueue.shift();
  renderSandbox();
  document.getElementById('queue-log').textContent = `Dequeued ${dequeued} from front of Queue.`;
});

document.getElementById('queue-peek-btn').addEventListener('click', () => {
  if (state.sandboxQueue.length === 0) return showToast('Queue is empty.');
  const front = state.sandboxQueue[0];
  document.getElementById('queue-log').textContent = `Peek front element: ${front}`;
});

// Algorithm lab
document.getElementById('ds-type').addEventListener('change', (e) => {
  const isManual = e.target.value === 'manual';
  document.getElementById('ds-manual-wrap').classList.toggle('hidden', !isManual);
  document.getElementById('ds-size-wrap').classList.toggle('hidden', isManual);
});

document.getElementById('generate-ds-btn').addEventListener('click', async () => {
  try {
    const type = document.getElementById('ds-type').value;
    const size = Number(document.getElementById('ds-size').value);
    const manualInput = document.getElementById('ds-manual-input').value;

    const res = await api('/datasets/generate', {
      method: 'POST',
      body: JSON.stringify({ type, size, min: 5, max: 100, manualInput }),
    });
    state.dataset = res.dataset;
    const preview =
      res.dataset.length <= 40
        ? `[${res.dataset.join(', ')}]`
        : `[${res.dataset.slice(0, 25).join(', ')}, ... (${res.dataset.length.toLocaleString()} total elements)]`;
    document.getElementById('dataset-preview').textContent = preview;
    showToast(`Prepared ${res.dataset.length.toLocaleString()} elements (${type}).`);
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('run-viz-btn').addEventListener('click', async () => {
  try {
    if (state.dataset.length === 0) return showToast('Prepare a dataset first.');
    const algorithmName = document.getElementById('viz-algo').value;
    const target = Number(document.getElementById('viz-target').value);

    const res = await api('/algorithms/visualize', {
      method: 'POST',
      body: JSON.stringify({
        algorithmName,
        dataset: state.dataset,
        target,
        topicId: state.selectedTopicId,
      }),
    });

    state.vizSteps = res.steps;
    state.vizIndex = 0;
    renderVizStep();
    if (state.user.role === 'STUDENT') {
      if (res.progressSummary) updateHud(res.progressSummary);
      loadStudentProgress();
      loadAdventureHub();
      showToast(
        res.pointsAwarded > 0
          ? `Trace ready (+${res.pointsAwarded} Adventure XP).`
          : 'Trace ready.'
      );
    }
  } catch (err) {
    showToast(err.message);
  }
});

function renderVizStep() {
  const step = state.vizSteps[state.vizIndex];
  if (!step) return;

  const maxVal = Math.max(...step.array, 1);
  const barsEl = document.getElementById('viz-bars');
  barsEl.innerHTML = step.array
    .map((val, idx) => {
      const pct = Math.max(8, Math.round((val / maxVal) * 100));
      let cls = 'viz-bar';
      if (step.foundIndex === idx) cls += ' found';
      else if (step.activeIndices && step.activeIndices.includes(idx)) cls += ' active';
      return `<div class="${cls}" style="height:${pct}%" title="[${idx}] = ${val}"></div>`;
    })
    .join('');

  document.getElementById('viz-step-msg').textContent = step.message;
  document.getElementById('viz-counter').textContent = `Step ${state.vizIndex + 1} / ${state.vizSteps.length}`;

  document.getElementById('viz-prev-btn').disabled = state.vizIndex <= 0;
  document.getElementById('viz-next-btn').disabled = state.vizIndex >= state.vizSteps.length - 1;
  document.getElementById('viz-play-btn').disabled = state.vizSteps.length <= 1;
}

document.getElementById('viz-prev-btn').addEventListener('click', () => {
  if (state.vizIndex > 0) {
    state.vizIndex--;
    renderVizStep();
  }
});

document.getElementById('viz-next-btn').addEventListener('click', () => {
  if (state.vizIndex < state.vizSteps.length - 1) {
    state.vizIndex++;
    renderVizStep();
  }
});

document.getElementById('viz-play-btn').addEventListener('click', () => {
  if (state.vizTimer) {
    clearInterval(state.vizTimer);
    state.vizTimer = null;
    document.getElementById('viz-play-btn').textContent = '▶ Play';
    return;
  }
  document.getElementById('viz-play-btn').textContent = '⏸ Pause';
  state.vizTimer = setInterval(() => {
    if (state.vizIndex < state.vizSteps.length - 1) {
      state.vizIndex++;
      renderVizStep();
    } else {
      clearInterval(state.vizTimer);
      state.vizTimer = null;
      document.getElementById('viz-play-btn').textContent = '▶ Play';
    }
  }, 300);
});

document.getElementById('run-perf-btn').addEventListener('click', async () => {
  try {
    if (state.dataset.length === 0) return showToast('Prepare a dataset first.');
    const selected = Array.from(document.querySelectorAll('.perf-algo-cb:checked')).map((cb) => cb.value);
    const target = Number(document.getElementById('perf-target').value);

    const res = await api('/algorithms/performance', {
      method: 'POST',
      body: JSON.stringify({ algorithms: selected, dataset: state.dataset, target }),
    });

    const tbody = document.getElementById('perf-results-body');
    tbody.innerHTML = res.results
      .map((r) => {
        const ops = Object.entries(r.metrics)
          .map(([k, v]) => `${k}: ${Number(v).toLocaleString()}`)
          .join(' | ');
        return `
          <tr>
            <td><strong>${r.algorithm}</strong></td>
            <td>${r.datasetSize.toLocaleString()}</td>
            <td><code>${r.executionTimeMs} ms</code></td>
            <td>${ops}</td>
            <td>${r.result}</td>
          </tr>`;
      })
      .join('');
  } catch (err) {
    showToast(err.message);
  }
});

// Practice quizzes, progress, and feedback
async function loadStudentProgress() {
  try {
    const [summary, attempts] = await Promise.all([api('/progress'), api('/quiz-attempts/me')]);
    updateHud(summary);

    document.getElementById('progress-list').innerHTML = summary.topicProgress
      .map(
        (p) => `
        <div class="list-item">
          <div>
            <strong>${p.topicTitle}</strong>
            <div class="muted">Practice XP: ${p.points}</div>
          </div>
          <span class="pill">${p.status}</span>
        </div>`
      )
      .join('');

    document.getElementById('attempts-list').innerHTML =
      attempts.length === 0
        ? '<p class="muted">No quiz attempts yet.</p>'
        : attempts
            .map(
              (a) => `
            <div class="list-item">
              <div>
                <strong>${a.quiz_title}</strong>
                <span class="pill ${a.mode === 'classroom' ? '' : 'pill-purple'}" style="margin-left:0.35rem;">${a.mode.toUpperCase()}</span>
                <div class="muted">${new Date(a.date_taken).toLocaleString()}</div>
                ${a.instructor_note ? `<div class="instructor-note"><strong>Note:</strong> ${a.instructor_note}</div>` : ''}
              </div>
              <span class="pill">${a.instructor_override_score !== null ? `${a.instructor_override_score}% (Override)` : `${a.score}%`}</span>
            </div>`
            )
            .join('');
  } catch (err) {
    showToast(err.message);
  }
}

async function loadAdventureQuizzes() {
  try {
    const quizzes = await api('/quizzes?mode=adventure');
    document.getElementById('quizzes-list').innerHTML =
      quizzes.length === 0
        ? '<p class="muted">No practice quizzes available.</p>'
        : quizzes
            .map(
              (q) => `
            <div class="list-item">
              <div>
                <strong>${q.title}</strong>
                <div class="muted">Topic: ${q.topic_title} (${q.question_count} questions)${
                q.best_score !== null ? ` • Best: ${q.best_score}%` : ''
              }</div>
              </div>
              <button class="btn btn-primary btn-sm start-quiz-btn" data-id="${q.quiz_id}">Start Quiz</button>
            </div>`
            )
            .join('');

    document.querySelectorAll('.start-quiz-btn').forEach((btn) => {
      btn.addEventListener('click', () => startAdventureQuiz(Number(btn.dataset.id)));
    });
  } catch (err) {
    showToast(err.message);
  }
}

async function startAdventureQuiz(quizId) {
  try {
    const data = await api(`/quizzes/${quizId}`);
    state.activeQuiz = data;
    document.getElementById('quiz-result-box').classList.add('hidden');
    document.getElementById('active-quiz-box').classList.remove('hidden');
    document.getElementById('active-quiz-title').textContent = data.quiz.title;

    const form = document.getElementById('quiz-submit-form');
    form.innerHTML =
      data.questions
        .map((q, idx) => {
          if (Array.isArray(q.options) && q.options.length > 0) {
            const radios = q.options
              .map(
                (opt) => `
                <label class="radio-option">
                  <input type="radio" name="q_${q.questionId}" value="${opt}" required />
                  <span>${opt}</span>
                </label>`
              )
              .join('');
            return `<div><div class="muted" style="margin-bottom:0.35rem;">${idx + 1}. ${q.questionText}</div>${radios}</div>`;
          }
          return `
            <label>
              <span>${idx + 1}. ${q.questionText}</span>
              <input type="text" name="q_${q.questionId}" placeholder="Type your answer" required />
            </label>`;
        })
        .join('') + `<button type="submit" class="btn btn-secondary">Submit Answers</button>`;
  } catch (err) {
    showToast(err.message);
  }
}

document.getElementById('quiz-submit-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.activeQuiz) return;

  const answers = {};
  state.activeQuiz.questions.forEach((q) => {
    const checkedRadio = e.target.querySelector(`input[name="q_${q.questionId}"]:checked`);
    const textInput = e.target.querySelector(`input[type="text"][name="q_${q.questionId}"]`);
    answers[q.questionId] = checkedRadio ? checkedRadio.value : textInput ? textInput.value : '';
  });

  try {
    const res = await api(`/quizzes/${state.activeQuiz.quiz.quizId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    });

    document.getElementById('active-quiz-box').classList.add('hidden');
    const resBox = document.getElementById('quiz-result-box');
    resBox.classList.remove('hidden');
    resBox.innerHTML = `
      <h4>Score: ${res.score}% (${res.correctCount}/${res.totalQuestions}) (+${res.pointsEarned} XP)</h4>
      <div class="item-list" style="margin-top:0.6rem;">
        ${res.breakdown
          .map(
            (b) => `
          <div class="list-item">
            <div>
              <strong>${b.questionText}</strong>
              <div class="muted">Your answer: ${b.userAnswer} | Expected: ${b.correctAnswer}</div>
            </div>
            <span class="pill">${b.isCorrect ? 'CORRECT' : 'INCORRECT'}</span>
          </div>`
          )
          .join('')}
      </div>`;

    updateHud(res.progressSummary);
    loadStudentProgress();
    loadAdventureQuizzes();
    loadAdventureHub();
    showToast(`Quiz submitted (+${res.pointsEarned} XP).`);
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('feedback-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const rating = Number(document.getElementById('fb-rating').value);
    const comment = document.getElementById('fb-comment').value;
    await api('/feedback', {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    });
    document.getElementById('fb-comment').value = '';
    showToast('Thank you! Feedback saved.');
  } catch (err) {
    showToast(err.message);
  }
});

// Instructor console
document.getElementById('admin-game-mode').addEventListener('change', (e) => {
  document.getElementById('admin-game-class-wrap').classList.toggle('hidden', e.target.value !== 'classroom');
});

document.getElementById('admin-quiz-mode').addEventListener('change', (e) => {
  document.getElementById('admin-quiz-class-wrap').classList.toggle('hidden', e.target.value !== 'classroom');
});

document.getElementById('gradebook-class-select').addEventListener('change', (e) => {
  if (e.target.value) loadGradebook(Number(e.target.value));
});

document.getElementById('save-weights-btn').addEventListener('click', async () => {
  try {
    const classroomId = Number(document.getElementById('gradebook-class-select').value);
    if (!classroomId) return;
    const missionWeight = Number(document.getElementById('gb-mission-weight').value);
    const quizWeight = Number(document.getElementById('gb-quiz-weight').value);
    await api(`/admin/classes/${classroomId}/weights`, {
      method: 'PATCH',
      body: JSON.stringify({ missionWeight, quizWeight }),
    });
    showToast('Classroom grade weights updated!');
    loadGradebook(classroomId);
    loadAdminConsole();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('export-gradebook-csv-btn').addEventListener('click', async () => {
  try {
    const classroomId = Number(document.getElementById('gradebook-class-select').value);
    if (!classroomId) return showToast('Select a classroom first.');

    const res = await fetch(`/api/admin/classes/${classroomId}/gradebook.csv`, {
      headers: { Authorization: `Bearer ${state.token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || data.message || 'Failed to export gradebook CSV.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `classroom-${classroomId}-gradebook.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Gradebook CSV downloaded!');
  } catch (err) {
    showToast(err.message);
  }
});

async function loadGradebook(classroomId) {
  try {
    const gb = await api(`/admin/classes/${classroomId}/gradebook`);
    document.getElementById('gb-mission-weight').value = gb.classroom.missionWeight;
    document.getElementById('gb-quiz-weight').value = gb.classroom.quizWeight;

    const tbody = document.getElementById('gradebook-tbody');
    tbody.innerHTML =
      gb.students.length === 0
        ? '<tr><td colspan="8" class="muted">No students enrolled in this classroom yet.</td></tr>'
        : gb.students
            .map(
              (s) => `
            <tr>
              <td><strong>${s.name}</strong><br/><small class="muted">@${s.username}</small></td>
              <td><code>${s.classroomPoints} XP</code></td>
              <td>${s.missionsCompleted} / ${s.totalMissions}</td>
              <td><strong>${s.missionGradePct}%</strong> <small class="muted">(${s.missionPointsEarned}/${s.missionPointsPossible})</small></td>
              <td>${s.quizzesCompleted} / ${s.totalQuizzes}</td>
              <td><strong>${s.quizGradePct}%</strong></td>
              <td><span class="pill">${s.overallGradePct}%</span></td>
              <td><span class="pill pill-purple" title="Non-graded self-study indicator">${s.extraPracticeAdventureXp} XP</span></td>
            </tr>`
            )
            .join('');
  } catch (err) {
    showToast(err.message);
  }
}

async function loadAdminConsole() {
  try {
    const [classes, games, topics, quizzes, users, reports] = await Promise.all([
      api('/admin/classes'),
      api('/admin/games'),
      api('/topics'),
      api('/quizzes'),
      api('/admin/users'),
      api('/admin/reports'),
    ]);

    const classOptionsHtml = classes
      .map((c) => `<option value="${c.classroom_id}">${c.title} (${c.section} • ${c.join_code})</option>`)
      .join('');
    document.getElementById('admin-game-class').innerHTML = classOptionsHtml;
    document.getElementById('admin-quiz-class').innerHTML = classOptionsHtml;

    const gbSelect = document.getElementById('gradebook-class-select');
    const prevSelectedGb = gbSelect.value;
    gbSelect.innerHTML = classOptionsHtml;
    if (prevSelectedGb && classes.some((c) => String(c.classroom_id) === prevSelectedGb)) {
      gbSelect.value = prevSelectedGb;
    }
    if (gbSelect.value) {
      loadGradebook(Number(gbSelect.value));
    } else {
      document.getElementById('gradebook-tbody').innerHTML =
        '<tr><td colspan="8" class="muted">No classrooms yet. Create one below to view its gradebook.</td></tr>';
    }

    document.getElementById('admin-classes-list').innerHTML = classes
      .map(
        (c) => `
        <div class="list-item">
          <div>
            <strong>${c.title}</strong> (${c.section}) • Code: <code>${c.join_code}</code>
            <div class="muted">${c.student_count} student(s) • Weights: ${c.mission_weight}% Missions / ${c.quiz_weight}% Quizzes</div>
          </div>
          <button class="btn btn-danger btn-sm del-class-btn" data-id="${c.classroom_id}">Delete</button>
        </div>`
      )
      .join('');

    document.querySelectorAll('.del-class-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/admin/classes/${btn.dataset.id}`, { method: 'DELETE' });
          showToast('Classroom deleted.');
          loadAdminConsole();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    // Published Games list with section filter, search & Copy to Section
    const gamesListEl = document.getElementById('admin-games-list');
    if (gamesListEl && !document.getElementById('admin-games-filter-bar')) {
      const gBar = document.createElement('div');
      gBar.id = 'admin-games-filter-bar';
      gBar.className = 'inline-controls';
      gBar.style.cssText = 'margin:0.5rem 0; gap:0.5rem; flex-wrap:wrap;';
      gBar.innerHTML = `
        <input type="text" id="admin-games-search" placeholder="Search games by title or algorithm..." style="min-width:200px;" />
        <select id="admin-games-class-filter" style="min-width:190px;">
          <option value="ALL">All Sections</option>
        </select>
      `;
      gamesListEl.parentElement?.insertBefore(gBar, gamesListEl);
    }

    const gClassFilterEl = document.getElementById('admin-games-class-filter');
    if (gClassFilterEl) {
      const prevGClass = gClassFilterEl.value || 'ALL';
      gClassFilterEl.innerHTML =
        '<option value="ALL">All Sections</option>' +
        classes.map((c) => `<option value="${c.classroom_id}">${escapeHtml(c.title)} (${escapeHtml(c.section)})</option>`).join('');
      gClassFilterEl.value = prevGClass;
    }

    const renderFilteredAdminGames = () => {
      const q = (document.getElementById('admin-games-search')?.value || '').trim().toLowerCase();
      const cid = document.getElementById('admin-games-class-filter')?.value || 'ALL';
      const visibleGames = games.filter((g) => {
        const matchClass = cid === 'ALL' || String(g.classroom_id) === String(cid);
        const matchText = !q || `${g.title} ${g.algorithm_name || ''} ${g.game_type || ''} ${g.classroom_title || ''}`.toLowerCase().includes(q);
        return matchClass && matchText;
      });

      const otherClasses = (excludeId) =>
        classes.filter((c) => String(c.classroom_id) !== String(excludeId));

      gamesListEl.innerHTML =
        visibleGames.length === 0
          ? '<p class="muted">No games match the current filter.</p>'
          : visibleGames
              .map((g) => {
                const cloneTargets = otherClasses(g.classroom_id);
                const copySelectHtml =
                  g.mode === 'classroom' && cloneTargets.length > 0
                    ? `<select class="copy-game-target" data-id="${g.game_id}" style="max-width:165px;">
                        <option value="">Copy to section...</option>
                        ${cloneTargets.map((c) => `<option value="${c.classroom_id}">${escapeHtml(c.title)} (${escapeHtml(c.section)})</option>`).join('')}
                      </select>`
                    : '';
                return `
              <div class="list-item">
                <div>
                  <strong>${escapeHtml(g.title)}</strong>
                  <span class="pill ${g.mode === 'classroom' ? '' : 'pill-purple'}">${g.mode.toUpperCase()}</span>
                  <span class="pill">${escapeHtml(g.algorithm_name || '')}</span>
                  <div class="muted">${
                    g.mode === 'classroom'
                      ? `Class: ${escapeHtml(g.classroom_title)} (<code>${escapeHtml(g.join_code)}</code>) • Max: ${g.max_points} pts • Policy: ${g.grading_policy}`
                      : `Practice • +${g.points_reward} XP`
                  } • ${g.clear_count} clear(s)</div>
                </div>
                <div class="inline-controls" style="flex-wrap:wrap;">
                  ${copySelectHtml}
                  <button class="btn btn-danger btn-sm del-game-btn" data-id="${g.game_id}">Delete</button>
                </div>
              </div>`;
              })
              .join('');

      gamesListEl.querySelectorAll('.copy-game-target').forEach((sel) => {
        sel.addEventListener('change', async () => {
          const targetClassId = Number(sel.value);
          if (!targetClassId) return;
          const src = games.find((item) => item.game_id === Number(sel.dataset.id));
          if (!src) return;
          try {
            const rawDs = Array.isArray(src.dataset_json)
              ? (src.game_type === 'COMPLEXITY_ARENA' ? String(src.dataset_json[0] || 50000) : src.dataset_json.join(', '))
              : '10, 20, 30, 40, 50';
            await api('/admin/games', {
              method: 'POST',
              body: JSON.stringify({
                mode: 'classroom',
                classroomId: targetClassId,
                topicId: src.topic_id,
                gradingPolicy: src.grading_policy,
                title: src.title,
                gameType: src.game_type,
                algorithmName: src.algorithm_name,
                datasetRaw: rawDs,
                targetValue: src.target_value,
                pointsReward: src.points_reward,
                maxPoints: src.max_points,
                promptText: src.prompt_text,
              }),
            });
            showToast(`Copied "${src.title}" to target section!`);
            loadAdminConsole();
          } catch (err) {
            showToast(err.message);
            sel.value = '';
          }
        });
      });

      gamesListEl.querySelectorAll('.del-game-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api(`/admin/games/${btn.dataset.id}`, { method: 'DELETE' });
            showToast('Game removed.');
            loadAdminConsole();
          } catch (err) {
            showToast(err.message);
          }
        });
      });
    };

    const gSearchEl = document.getElementById('admin-games-search');
    if (gSearchEl && !gSearchEl.dataset.bound) {
      gSearchEl.dataset.bound = '1';
      gSearchEl.addEventListener('input', renderFilteredAdminGames);
    }
    if (gClassFilterEl && !gClassFilterEl.dataset.bound) {
      gClassFilterEl.dataset.bound = '1';
      gClassFilterEl.addEventListener('change', renderFilteredAdminGames);
    }
    renderFilteredAdminGames();

    // Topics dropdowns & list
    const topicOptionsHtml = topics.map((t) => `<option value="${t.topicId}">${t.title}</option>`).join('');
    document.getElementById('admin-quiz-topic').innerHTML = topicOptionsHtml;
    document.getElementById('admin-game-topic').innerHTML = topicOptionsHtml;

    document.getElementById('admin-topics-list').innerHTML = topics
      .map(
        (t) => `
        <div class="list-item">
          <div>
            <strong>${t.title}</strong>
            <div class="muted">${t.description}</div>
          </div>
          <div class="inline-controls">
            <button class="btn btn-ghost btn-sm edit-topic-btn" data-id="${t.topicId}" data-title="${t.title}" data-desc="${t.description}">Edit</button>
            <button class="btn btn-danger btn-sm del-topic-btn" data-id="${t.topicId}">Delete</button>
          </div>
        </div>`
      )
      .join('');

    document.querySelectorAll('.edit-topic-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const topicForm = document.getElementById('admin-topic-form');
        const topicToggle = document.getElementById('admin-topic-form-toggle');
        if (topicForm) topicForm.style.display = '';
        if (topicToggle) topicToggle.textContent = 'Hide Form';
        document.getElementById('edit-topic-id').value = btn.dataset.id;
        document.getElementById('admin-topic-title').value = btn.dataset.title;
        document.getElementById('admin-topic-desc').value = btn.dataset.desc;
        document.getElementById('cancel-topic-edit').classList.remove('hidden');
      });
    });

    document.querySelectorAll('.del-topic-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/admin/topics/${btn.dataset.id}`, { method: 'DELETE' });
          showToast('Topic deleted.');
          loadAdminConsole();
          loadTopics();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    // Quizzes (scope to Instructor's own classrooms when role === INSTRUCTOR)
    const ownedClassIds = new Set(classes.map((c) => Number(c.classroom_id ?? c.classroomId)));
    const scopedQuizzes =
      state.user?.role === 'INSTRUCTOR'
        ? quizzes.filter((q) => q.mode === 'classroom' && ownedClassIds.has(Number(q.classroom_id)))
        : quizzes;

    document.getElementById('admin-question-quiz').innerHTML = scopedQuizzes
      .map((q) => `<option value="${q.quiz_id}">${q.title} (${q.mode})</option>`)
      .join('');

    const quizzesListEl = document.getElementById('admin-quizzes-list');
    if (quizzesListEl && !document.getElementById('admin-quizzes-filter-bar')) {
      const qBar = document.createElement('div');
      qBar.id = 'admin-quizzes-filter-bar';
      qBar.className = 'inline-controls';
      qBar.style.cssText = 'margin:0.65rem 0; gap:0.5rem; flex-wrap:wrap;';
      qBar.innerHTML = `
        <input type="text" id="admin-quizzes-search" placeholder="Search quizzes by title or topic..." style="min-width:210px;" />
        <select id="admin-quizzes-class-filter" style="min-width:200px;">
          <option value="ALL">All Sections</option>
        </select>
      `;
      quizzesListEl.parentElement?.insertBefore(qBar, quizzesListEl);
    }

    const qClassFilterEl = document.getElementById('admin-quizzes-class-filter');
    if (qClassFilterEl) {
      const prevQClass = qClassFilterEl.value || 'ALL';
      qClassFilterEl.innerHTML =
        '<option value="ALL">All Sections</option>' +
        classes.map((c) => `<option value="${c.classroom_id}">${escapeHtml(c.title)} (${escapeHtml(c.section)})</option>`).join('');
      qClassFilterEl.value = prevQClass;
    }

    const renderFilteredAdminQuizzes = () => {
      const q = (document.getElementById('admin-quizzes-search')?.value || '').trim().toLowerCase();
      const cid = document.getElementById('admin-quizzes-class-filter')?.value || 'ALL';
      const visibleQuizzes = scopedQuizzes.filter((qz) => {
        const matchClass = cid === 'ALL' || String(qz.classroom_id) === String(cid);
        const matchText = !q || `${qz.title} ${qz.topic_title || ''} ${qz.classroom_title || ''}`.toLowerCase().includes(q);
        return matchClass && matchText;
      });

      quizzesListEl.innerHTML =
        visibleQuizzes.length === 0
          ? '<p class="muted">No quizzes match the current filter.</p>'
          : visibleQuizzes
              .map((qz) => {
                const qCount = Number(qz.question_count || 0);
                const otherSections = classes.filter((c) => String(c.classroom_id) !== String(qz.classroom_id));
                const copyQuizHtml =
                  qz.mode === 'classroom' && otherSections.length > 0
                    ? `<select class="copy-quiz-target" data-id="${qz.quiz_id}" style="max-width:165px;">
                        <option value="">Copy to section...</option>
                        ${otherSections.map((c) => `<option value="${c.classroom_id}">${escapeHtml(c.title)} (${escapeHtml(c.section)})</option>`).join('')}
                      </select>`
                    : '';
                return `
              <div class="list-item">
                <div>
                  <strong>${escapeHtml(qz.title)}</strong>
                  <span class="pill ${qz.mode === 'classroom' ? '' : 'pill-purple'}">${qz.mode.toUpperCase()}</span>
                  ${qCount === 0 ? '<span class="pill pill-warn">0 Questions (Needs Questions)</span>' : `<span class="pill">${qCount} Qs</span>`}
                  <div class="muted">${
                    qz.mode === 'classroom' ? `Class: ${escapeHtml(qz.classroom_title)} • Policy: ${qz.grading_policy} • ` : ''
                  }Topic: ${escapeHtml(qz.topic_title)}</div>
                </div>
                <div class="inline-controls" style="flex-wrap:wrap;">
                  <button type="button" class="btn btn-ghost btn-sm quick-add-q-btn" data-id="${qz.quiz_id}">+ Question</button>
                  ${copyQuizHtml}
                  <button class="btn btn-danger btn-sm del-quiz-btn" data-id="${qz.quiz_id}">Delete</button>
                </div>
              </div>`;
              })
              .join('');

      quizzesListEl.querySelectorAll('.quick-add-q-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const qForm = document.getElementById('admin-question-form');
          const qToggle = document.getElementById('admin-question-form-toggle');
          const targetSel = document.getElementById('admin-question-quiz');
          if (qForm) qForm.style.display = '';
          if (qToggle) qToggle.textContent = 'Hide Form';
          if (targetSel) targetSel.value = btn.dataset.id;
          document.getElementById('admin-question-text')?.focus();
        });
      });

      quizzesListEl.querySelectorAll('.copy-quiz-target').forEach((sel) => {
        sel.addEventListener('change', async () => {
          const targetClassId = Number(sel.value);
          if (!targetClassId) return;
          try {
            const res = await api(`/admin/quizzes/${sel.dataset.id}/duplicate`, {
              method: 'POST',
              body: JSON.stringify({ classroomId: targetClassId }),
            });
            showToast(`Copied quiz with ${res.copiedQuestions} question(s) to target section!`);
            loadAdminConsole();
          } catch (err) {
            showToast(err.message);
            sel.value = '';
          }
        });
      });

      quizzesListEl.querySelectorAll('.del-quiz-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api(`/admin/quizzes/${btn.dataset.id}`, { method: 'DELETE' });
            showToast('Quiz deleted.');
            loadAdminConsole();
          } catch (err) {
            showToast(err.message);
          }
        });
      });
    };

    const qSearchEl = document.getElementById('admin-quizzes-search');
    if (qSearchEl && !qSearchEl.dataset.bound) {
      qSearchEl.dataset.bound = '1';
      qSearchEl.addEventListener('input', renderFilteredAdminQuizzes);
    }
    if (qClassFilterEl && !qClassFilterEl.dataset.bound) {
      qClassFilterEl.dataset.bound = '1';
      qClassFilterEl.addEventListener('change', renderFilteredAdminQuizzes);
    }
    renderFilteredAdminQuizzes();

    // Users
    document.getElementById('admin-users-list').innerHTML = users
      .map((u) => {
        const uid = u.user_id ?? u.userId;
        const active = u.is_active ?? u.isActive;
        const roleLabel =
          u.role === 'ADMIN' ? 'SYSTEM ADMIN' : u.role === 'INSTRUCTOR' ? 'INSTRUCTOR' : 'STUDENT';
        return `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(u.name)}</strong> (<code>${escapeHtml(u.username)}</code>) • <span class="pill ${u.role === 'INSTRUCTOR' ? 'pill-purple' : ''}">${roleLabel}</span>
            <div class="muted">Status: ${active ? 'Active' : 'Inactive'}</div>
          </div>
          <div class="inline-controls">
            <select class="change-user-role-select" data-id="${uid}" aria-label="Role for ${escapeHtml(u.username)}">
              <option value="STUDENT" ${u.role === 'STUDENT' ? 'selected' : ''}>Student</option>
              <option value="INSTRUCTOR" ${u.role === 'INSTRUCTOR' ? 'selected' : ''}>Instructor</option>
              <option value="ADMIN" ${u.role === 'ADMIN' ? 'selected' : ''}>System Admin</option>
            </select>
            <button class="btn btn-ghost btn-sm toggle-user-btn" data-id="${uid}" data-active="${active}">
              ${active ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        </div>`;
      })
      .join('');

    document.querySelectorAll('.change-user-role-select').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await api(`/admin/users/${sel.dataset.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ role: sel.value }),
          });
          showToast(`User role updated to ${sel.value}.`);
          loadAdminConsole();
        } catch (err) {
          showToast(err.message);
          loadAdminConsole();
        }
      });
    });

    document.querySelectorAll('.toggle-user-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const nextActive = btn.dataset.active !== 'true';
          await api(`/admin/users/${btn.dataset.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ isActive: nextActive }),
          });
          showToast('User status updated.');
          loadAdminConsole();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    // Platform & User Statistics (System Admin) or Student Overview
    const progListEl = document.getElementById('admin-progress-list');
    const progHeading = progListEl?.parentElement?.querySelector('h3');
    if (state.user?.role === 'ADMIN') {
      if (progHeading) progHeading.textContent = 'Platform & User Statistics';
      const studentCount = users.filter((u) => u.role === 'STUDENT').length;
      const instructorCount = users.filter((u) => u.role === 'INSTRUCTOR').length;
      const adminCount = users.filter((u) => u.role === 'ADMIN').length;
      const activeCount = users.filter((u) => (u.is_active ?? u.isActive) !== false).length;
      const inactiveCount = users.length - activeCount;
      const practiceGamesCount = games.filter((g) => g.mode === 'adventure').length;
      const practiceQuizzesCount = quizzes.filter((q) => q.mode === 'adventure').length;

      progListEl.innerHTML = `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:0.65rem; margin-bottom:0.75rem;">
          <div class="list-item" style="flex-direction:column; align-items:flex-start;">
            <small class="muted">Total Accounts</small>
            <strong style="font-size:1.25rem;">${users.length}</strong>
            <small class="muted">${activeCount} active · ${inactiveCount} inactive</small>
          </div>
          <div class="list-item" style="flex-direction:column; align-items:flex-start;">
            <small class="muted">Students</small>
            <strong style="font-size:1.25rem;">${studentCount}</strong>
            <small class="muted">Role: STUDENT</small>
          </div>
          <div class="list-item" style="flex-direction:column; align-items:flex-start;">
            <small class="muted">Instructors</small>
            <strong style="font-size:1.25rem;">${instructorCount}</strong>
            <small class="muted">Role: INSTRUCTOR</small>
          </div>
          <div class="list-item" style="flex-direction:column; align-items:flex-start;">
            <small class="muted">System Admins</small>
            <strong style="font-size:1.25rem;">${adminCount}</strong>
            <small class="muted">Role: ADMIN</small>
          </div>
        </div>
        <div class="list-item">
          <div>
            <strong>Curriculum &amp; Practice Library</strong>
            <div class="muted">${topics.length} Topic(s) · ${practiceGamesCount} Practice Challenge(s) · ${practiceQuizzesCount} Practice Quiz(zes)</div>
          </div>
          <span class="pill pill-purple">${classes.length} Active Classroom(s)</span>
        </div>
      `;
    } else {
      if (progHeading) progHeading.textContent = 'Student Progress';
      progListEl.innerHTML =
        reports.studentProgress.length === 0
          ? '<p class="muted">No student progress recorded yet.</p>'
          : reports.studentProgress
              .map(
                (s) => `
                <div class="list-item">
                  <div>
                    <strong>${escapeHtml(s.name)}</strong> (<code>${escapeHtml(s.username)}</code>)
                    <div class="muted">${s.completed_topics} topic(s) completed</div>
                  </div>
                  <div class="inline-controls">
                    <span class="pill">Class: ${s.classroom_points} XP</span>
                    <span class="pill pill-purple">Practice: ${s.adventure_points} XP</span>
                  </div>
                </div>`
              )
              .join('');
    }

    // Reviewable Game Submissions
    document.getElementById('admin-gamesubs-list').innerHTML =
      reports.gameSubmissions.length === 0
        ? '<p class="muted">No game submissions yet.</p>'
        : reports.gameSubmissions
            .map((gs) => {
              const isOverridden = gs.instructor_override_score !== null && gs.instructor_override_score !== undefined;
              const statusTag = isOverridden ? 'OVERRIDDEN' : gs.is_correct ? 'PASSED' : 'NEEDS_REVIEW';
              const sectionLabel = gs.classroom_title
                ? `${escapeHtml(gs.classroom_title)}${gs.section ? ` (${escapeHtml(gs.section)})` : ''}`
                : 'Practice Mode';
              return `
            <div class="review-card" data-classroom-id="${gs.classroom_id ?? 'PRACTICE'}" data-review-status="${statusTag}">
              <div class="inline-controls" style="justify-content:space-between;">
                <div>
                  <strong>${escapeHtml(gs.student_name)}</strong> • ${escapeHtml(gs.game_title)}
                  <span class="pill ${gs.mode === 'classroom' ? '' : 'pill-purple'}">${sectionLabel}</span>
                </div>
                <span class="pill ${gs.is_correct || isOverridden ? '' : 'pill-warn'}">Auto: ${gs.score}/${gs.max_points}${isOverridden ? ` • Override: ${gs.instructor_override_score}` : ''}</span>
              </div>
              <div class="muted">Submitted: <code>${escapeHtml(gs.student_answer)}</code></div>
              <div class="inline-controls">
                <input type="number" class="gs-override-input" data-id="${gs.submission_id}" placeholder="Override score" value="${
                gs.instructor_override_score ?? ''
              }" style="width:130px;" />
                <input type="text" class="gs-note-input" data-id="${gs.submission_id}" placeholder="Instructor review note..." value="${
                escapeHtml(gs.instructor_note ?? '')
              }" style="flex:1;" />
                <button type="button" class="btn btn-secondary btn-sm save-gs-review-btn" data-id="${gs.submission_id}">Save</button>
              </div>
            </div>`;
            })
            .join('');

    document.querySelectorAll('.save-gs-review-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const id = btn.dataset.id;
          const overrideScore = document.querySelector(`.gs-override-input[data-id="${id}"]`).value;
          const instructorNote = document.querySelector(`.gs-note-input[data-id="${id}"]`).value;
          await api(`/admin/game-submissions/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ overrideScore, instructorNote }),
          });
          showToast('Submission review & override saved!');
          loadAdminConsole();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    // Reviewable Quiz Attempts
    document.getElementById('admin-attempts-list').innerHTML =
      reports.attempts.length === 0
        ? '<p class="muted">No quiz attempts recorded yet.</p>'
        : reports.attempts
            .map((a) => {
              const isOverridden = a.instructor_override_score !== null && a.instructor_override_score !== undefined;
              const statusTag = isOverridden ? 'OVERRIDDEN' : Number(a.score) >= 75 ? 'PASSED' : 'NEEDS_REVIEW';
              const sectionLabel = a.classroom_title
                ? `${escapeHtml(a.classroom_title)}${a.section ? ` (${escapeHtml(a.section)})` : ''}`
                : 'Practice Mode';
              return `
            <div class="review-card" data-classroom-id="${a.classroom_id ?? 'PRACTICE'}" data-review-status="${statusTag}">
              <div class="inline-controls" style="justify-content:space-between;">
                <div>
                  <strong>${escapeHtml(a.student_name)}</strong> • ${escapeHtml(a.quiz_title)}
                  <span class="pill ${a.mode === 'classroom' ? '' : 'pill-purple'}">${sectionLabel}</span>
                </div>
                <span class="pill ${Number(a.score) >= 75 || isOverridden ? '' : 'pill-warn'}">Auto: ${a.score}%${isOverridden ? ` • Override: ${a.instructor_override_score}%` : ''}</span>
              </div>
              <div class="inline-controls">
                <input type="number" class="qa-override-input" data-id="${a.attempt_id}" placeholder="Override %" value="${
                a.instructor_override_score ?? ''
              }" style="width:130px;" />
                <input type="text" class="qa-note-input" data-id="${a.attempt_id}" placeholder="Instructor note..." value="${
                escapeHtml(a.instructor_note ?? '')
              }" style="flex:1;" />
                <button type="button" class="btn btn-secondary btn-sm save-qa-review-btn" data-id="${a.attempt_id}">Save</button>
              </div>
            </div>`;
            })
            .join('');

    if (typeof window.applyAdminReviewFilters === 'function') {
      window.applyAdminReviewFilters();
    }

    document.querySelectorAll('.save-qa-review-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const id = btn.dataset.id;
          const overrideScore = document.querySelector(`.qa-override-input[data-id="${id}"]`).value;
          const instructorNote = document.querySelector(`.qa-note-input[data-id="${id}"]`).value;
          await api(`/admin/quiz-attempts/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ overrideScore, instructorNote }),
          });
          showToast('Quiz attempt override & note saved!');
          loadAdminConsole();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    // Feedback
    document.getElementById('admin-feedback-list').innerHTML =
      reports.feedback.length === 0
        ? '<p class="muted">No feedback submitted yet.</p>'
        : reports.feedback
            .map(
              (f) => `
            <div class="list-item">
              <div>
                <strong>${f.name}</strong> • Rating: ${f.rating}/5
                <div class="muted">${f.comment || '(No comment)'}</div>
              </div>
              <button class="btn btn-danger btn-sm del-fb-btn" data-id="${f.feedback_id}">Delete</button>
            </div>`
            )
            .join('');

    document.querySelectorAll('.del-fb-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/admin/feedback/${btn.dataset.id}`, { method: 'DELETE' });
          showToast('Feedback deleted.');
          loadAdminConsole();
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  } catch (err) {
    showToast(err.message);
  }
}

document.getElementById('admin-class-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const title = document.getElementById('admin-class-title').value;
    const section = document.getElementById('admin-class-section').value;
    const joinCode = document.getElementById('admin-class-code').value;
    const missionWeight = Number(document.getElementById('admin-class-mweight').value);
    const quizWeight = Number(document.getElementById('admin-class-qweight').value);
    const description = document.getElementById('admin-class-desc').value;

    const created = await api('/admin/classes', {
      method: 'POST',
      body: JSON.stringify({ title, section, joinCode, missionWeight, quizWeight, description }),
    });
    e.target.reset();
    document.getElementById('admin-class-mweight').value = 50;
    document.getElementById('admin-class-qweight').value = 50;
    showToast(`Classroom created! Join Code: ${created.joinCode}`);
    loadAdminConsole();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('admin-game-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const selectedGameMode = document.getElementById('admin-game-mode').value;
    const payload = {
      mode: selectedGameMode,
      classroomId: selectedGameMode === 'classroom' ? Number(document.getElementById('admin-game-class').value) : null,
      topicId: Number(document.getElementById('admin-game-topic').value),
      gradingPolicy: document.getElementById('admin-game-policy').value,
      title: document.getElementById('admin-game-title').value,
      gameType: document.getElementById('admin-game-type').value,
      algorithmName: document.getElementById('admin-game-algo').value,
      datasetRaw: document.getElementById('admin-game-dataset').value,
      targetValue: document.getElementById('admin-game-target').value,
      pointsReward: Number(document.getElementById('admin-game-points').value),
      maxPoints: Number(document.getElementById('admin-game-maxpts').value),
      promptText: document.getElementById('admin-game-prompt').value,
    };
    await api('/admin/games', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    document.getElementById('admin-game-title').value = '';
    document.getElementById('admin-game-prompt').value = '';
    showToast('Algorithm game published!');
    loadAdminConsole();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('admin-topic-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const id = document.getElementById('edit-topic-id').value;
    const title = document.getElementById('admin-topic-title').value;
    const description = document.getElementById('admin-topic-desc').value;

    if (id) {
      await api(`/admin/topics/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ title, description }),
      });
      showToast('Topic updated.');
    } else {
      await api('/admin/topics', {
        method: 'POST',
        body: JSON.stringify({ title, description }),
      });
      showToast('Topic created.');
    }

    document.getElementById('edit-topic-id').value = '';
    document.getElementById('admin-topic-title').value = '';
    document.getElementById('admin-topic-desc').value = '';
    document.getElementById('cancel-topic-edit').classList.add('hidden');
    loadAdminConsole();
    loadTopics();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('cancel-topic-edit').addEventListener('click', () => {
  document.getElementById('edit-topic-id').value = '';
  document.getElementById('admin-topic-title').value = '';
  document.getElementById('admin-topic-desc').value = '';
  document.getElementById('cancel-topic-edit').classList.add('hidden');
});

document.getElementById('admin-quiz-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const mode = document.getElementById('admin-quiz-mode').value;
    const classroomId = mode === 'classroom' ? Number(document.getElementById('admin-quiz-class').value) : null;
    const topicId = Number(document.getElementById('admin-quiz-topic').value);
    const gradingPolicy = document.getElementById('admin-quiz-policy').value;
    const maxPoints = Number(document.getElementById('admin-quiz-maxpts').value);
    const title = document.getElementById('admin-quiz-title').value;

    await api('/admin/quizzes', {
      method: 'POST',
      body: JSON.stringify({ mode, classroomId, topicId, gradingPolicy, maxPoints, title }),
    });
    document.getElementById('admin-quiz-title').value = '';
    showToast('Quiz created.');
    loadAdminConsole();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('admin-question-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const quizId = Number(document.getElementById('admin-question-quiz').value);
    const questionText = document.getElementById('admin-question-text').value;
    const optionsText = document.getElementById('admin-question-options').value;
    const correctAnswer = document.getElementById('admin-question-answer').value;
    await api('/admin/questions', {
      method: 'POST',
      body: JSON.stringify({ quizId, questionText, optionsText, correctAnswer }),
    });
    document.getElementById('admin-question-text').value = '';
    document.getElementById('admin-question-options').value = '';
    document.getElementById('admin-question-answer').value = '';
    showToast('Question added.');
    loadAdminConsole();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('admin-user-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const name = document.getElementById('admin-user-name').value;
    const username = document.getElementById('admin-user-username').value;
    const password = document.getElementById('admin-user-pass').value;
    const role = document.getElementById('admin-user-role').value;
    await api('/admin/users', {
      method: 'POST',
      body: JSON.stringify({ name, username, password, role, isActive: true }),
    });
    e.target.reset();
    showToast('User created.');
    loadAdminConsole();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('admin-reset-activity-btn').addEventListener('click', async () => {
  if (!window.confirm('Reset all student progress, badges, quiz attempts, submissions, and XP back to 0?')) return;
  try {
    const res = await api('/admin/maintenance/reset-activity', { method: 'POST' });
    showToast(res.message);
    loadAdminConsole();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('admin-clean-slate-btn').addEventListener('click', async () => {
  if (!window.confirm('Remove all student accounts, classrooms, and coursework while keeping the core DSA curriculum and admin accounts?')) return;
  try {
    const res = await api('/admin/maintenance/clean-slate', { method: 'POST' });
    showToast(res.message);
    loadAdminConsole();
  } catch (err) {
    showToast(err.message);
  }
});

initSession();


// Auto-clear sandbox number inputs after insert/push/enqueue
['array-insert-btn', 'stack-push-btn', 'queue-enqueue-btn'].forEach((btnId) => {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.addEventListener('click', () => {
    setTimeout(() => {
      ['array-val-input', 'array-idx-input', 'stack-val-input', 'queue-val-input'].forEach((inpId) => {
        const inp = document.getElementById(inpId);
        if (inp) inp.value = '';
      });
    }, 0);
  });
});

// Unified Instructor & System Admin Workspaces, Scoreboard, Search, Filters & Enrollment (Exact HTML IDs)
(function initUnifiedRoleWorkspaces() {
  let activeUserKey = null;

  const syncRegRoleFields = () => {
    const roleSel = document.getElementById('reg-role');
    const joinInput = document.getElementById('reg-joincode');
    if (!roleSel || !joinInput) return;
    const isInstructor = roleSel.value === 'INSTRUCTOR';
    joinInput.style.display = isInstructor ? 'none' : '';
    if (isInstructor) joinInput.value = '';
  };

  document.addEventListener('change', (e) => {
    if (e.target && e.target.id === 'reg-role') syncRegRoleFields();
  });

  // Find the nearest card wrapper around an element without grabbing an outer section#tab-*
  const getCardContainer = (elId) => {
    const el = document.getElementById(elId);
    if (!el) return null;
    let cur = el.parentElement;
    while (cur && cur !== document.body) {
      if (cur.id && cur.id.startsWith('tab-')) break;
      if (
        (cur.classList.contains('panel') || cur.classList.contains('card')) &&
        !cur.classList.contains('two-col') &&
        !cur.classList.contains('grid')
      ) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return el.parentElement && !(el.parentElement.id || '').startsWith('tab-') ? el.parentElement : el;
  };

  const makeFormCollapsible = (formId, buttonLabel) => {
    const form = document.getElementById(formId);
    const card = getCardContainer(formId);
    if (!form || !card || form.dataset.collapsibleReady) return;
    form.dataset.collapsibleReady = '1';
    form.style.display = 'none';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'btn btn-secondary btn-sm';
    toggle.id = `${formId}-toggle`;
    toggle.textContent = buttonLabel;

    const header = card.querySelector('h2, h3, h4');
    const singleFormInCard = card.querySelectorAll('form').length === 1;
    if (header && singleFormInCard) {
      header.style.display = 'flex';
      header.style.justifyContent = 'space-between';
      header.style.alignItems = 'center';
      header.style.gap = '0.5rem';
      header.appendChild(toggle);
    } else {
      const bar = document.createElement('div');
      bar.style.cssText = 'display:flex; justify-content:flex-end; margin-bottom:0.5rem;';
      bar.appendChild(toggle);
      form.parentElement?.insertBefore(bar, form);
    }

    toggle.addEventListener('click', () => {
      const opening = form.style.display === 'none';
      form.style.display = opening ? '' : 'none';
      toggle.textContent = opening ? 'Hide Form' : buttonLabel;
    });
  };

  const initGradebookEnhancements = () => {
    const tbody = document.getElementById('gradebook-tbody');
    const classSelect = document.getElementById('gradebook-class-select');
    const gbCard = getCardContainer('gradebook-tbody');
    if (!tbody || !classSelect || !gbCard || document.getElementById('instructor-tools-bar')) return;

    // 1. Multi-Class Teaching Hub above the Gradebook card
    const hub = document.createElement('div');
    hub.id = 'multi-class-hub';
    hub.className = 'panel';
    hub.style.cssText = 'margin-bottom:1rem; padding:1rem; background:var(--surface-alt);';
    hub.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.75rem;">
        <div>
          <strong>Teaching Sections Overview</strong>
          <span class="muted" style="margin-left:0.5rem; font-size:0.85rem;">Click a class card to open its scoreboard and gradebook</span>
        </div>
        <div class="inline-controls" style="gap:0.5rem; flex-wrap:wrap;">
          <input type="text" id="multi-class-search" placeholder="Filter classes by name, section, or code..." style="min-width:220px;" />
          <select id="multi-class-sort">
            <option value="NEWEST">Sort: Newest First</option>
            <option value="NAME">Sort: Title / Section (A-Z)</option>
            <option value="STUDENTS">Sort: Most Students</option>
            <option value="AVG_DESC">Sort: Highest Class Average</option>
            <option value="AVG_ASC">Sort: Lowest Class Average</option>
          </select>
        </div>
      </div>
      <div id="multi-class-cards" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:0.75rem;"></div>
    `;
    gbCard.parentElement?.insertBefore(hub, gbCard);

    // 2. Class Scoreboard Card inside Gradebook card
    const scoreboard = document.createElement('div');
    scoreboard.id = 'class-scoreboard-card';
    scoreboard.style.cssText = 'margin:0.75rem 0; padding:0.85rem; border:1px solid var(--border); border-radius:8px; background:var(--bg);';

    // 3. Search, Standing Filter, Single & Bulk Student Enrollment Controls
    const toolsBar = document.createElement('div');
    toolsBar.id = 'instructor-tools-bar';
    toolsBar.className = 'inline-controls';
    toolsBar.style.cssText = 'margin:0.75rem 0; flex-wrap:wrap; gap:0.5rem;';
    toolsBar.innerHTML = `
      <input type="text" id="gb-student-search" placeholder="Search student by name or username..." style="min-width:210px;" />
      <select id="gb-standing-filter">
        <option value="ALL">All Class Standings</option>
        <option value="EXCELLENT">Excellent (90%+)</option>
        <option value="PASSING">Passing (75% - 89%)</option>
        <option value="NEEDS_ATTENTION">Needs Attention (&lt; 75%)</option>
        <option value="NO_GRADES">No Grades Yet</option>
      </select>
      <select id="gb-enroll-student-select" style="min-width:210px;">
        <option value="">Select student to enroll or remove...</option>
      </select>
      <button type="button" id="gb-enroll-student-btn" class="btn btn-primary btn-sm">Add to Classroom</button>
      <button type="button" id="gb-unenroll-student-btn" class="btn btn-danger btn-sm">Remove from Class</button>
      <button type="button" id="gb-bulk-enroll-toggle" class="btn btn-secondary btn-sm">Bulk Enroll...</button>
    `;

    // 4. Bulk Enroll Drawer
    const drawer = document.createElement('div');
    drawer.id = 'gb-bulk-enroll-drawer';
    drawer.style.cssText =
      'display:none; margin:0.5rem 0 1rem 0; padding:0.9rem; border:1px solid var(--border); border-radius:8px; background:var(--surface-alt);';
    drawer.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.65rem;">
        <strong>Select Multiple Students to Enroll</strong>
        <div class="inline-controls" style="gap:0.4rem; flex-wrap:wrap;">
          <input type="text" id="bulk-enroll-search" placeholder="Filter students..." style="min-width:190px;" />
          <button type="button" id="bulk-select-all-btn" class="btn btn-secondary btn-sm">Select All Unenrolled</button>
          <button type="button" id="bulk-clear-btn" class="btn btn-secondary btn-sm">Clear</button>
        </div>
      </div>
      <div id="bulk-enroll-list" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:0.45rem; max-height:220px; overflow-y:auto; padding:0.25rem 0;"></div>
      <div style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:0.75rem;">
        <button type="button" id="bulk-cancel-btn" class="btn btn-secondary btn-sm">Close</button>
        <button type="button" id="bulk-submit-btn" class="btn btn-primary btn-sm">Enroll Selected Students</button>
      </div>
    `;

    const tableEl = tbody.closest('table');
    if (tableEl) {
      tableEl.parentElement.insertBefore(scoreboard, tableEl);
      tableEl.parentElement.insertBefore(toolsBar, tableEl);
      tableEl.parentElement.insertBefore(drawer, tableEl);
    } else {
      gbCard.appendChild(scoreboard);
      gbCard.appendChild(toolsBar);
      gbCard.appendChild(drawer);
    }

    let cachedOverview = [];

    const filterGradebookRows = () => {
      const q = (document.getElementById('gb-student-search')?.value || '').trim().toLowerCase();
      const cat = document.getElementById('gb-standing-filter')?.value || 'ALL';
      tbody.querySelectorAll('tr').forEach((tr) => {
        const text = tr.textContent.toLowerCase();
        const matchesQuery = !q || text.includes(q);
        const pctMatch = tr.textContent.match(/(\d+(?:\.\d+)?)%/g);
        const lastPct = pctMatch ? parseFloat(pctMatch[pctMatch.length - 1]) : null;
        let matchesCat = true;
        if (cat === 'EXCELLENT') matchesCat = lastPct !== null && lastPct >= 90;
        else if (cat === 'PASSING') matchesCat = lastPct !== null && lastPct >= 75 && lastPct < 90;
        else if (cat === 'NEEDS_ATTENTION') matchesCat = lastPct !== null && lastPct < 75;
        else if (cat === 'NO_GRADES') matchesCat = lastPct === null || text.includes('n/a') || text.includes('no grades');
        tr.style.display = matchesQuery && matchesCat ? '' : 'none';
      });
    };

    document.getElementById('gb-student-search')?.addEventListener('input', filterGradebookRows);
    document.getElementById('gb-standing-filter')?.addEventListener('change', filterGradebookRows);

    const renderClassCards = () => {
      const cardsEl = document.getElementById('multi-class-cards');
      if (!cardsEl) return;
      const q = (document.getElementById('multi-class-search')?.value || '').trim().toLowerCase();
      const sortBy = document.getElementById('multi-class-sort')?.value || 'NEWEST';
      const activeId = String(classSelect.value || '');

      let list = cachedOverview.filter((c) => !q || `${c.title} ${c.section} ${c.joinCode}`.toLowerCase().includes(q));
      if (sortBy === 'NAME') list.sort((a, b) => `${a.title} ${a.section}`.localeCompare(`${b.title} ${b.section}`));
      else if (sortBy === 'STUDENTS') list.sort((a, b) => b.enrolledCount - a.enrolledCount);
      else if (sortBy === 'AVG_DESC') list.sort((a, b) => (b.classAverage ?? -1) - (a.classAverage ?? -1));
      else if (sortBy === 'AVG_ASC') list.sort((a, b) => (a.classAverage ?? 999) - (b.classAverage ?? 999));

      if (list.length === 0) {
        cardsEl.innerHTML = '<p class="muted" style="margin:0;">No classrooms yet. Click <strong>+ New Classroom</strong> below to create one.</p>';
        return;
      }

      cardsEl.innerHTML = list
        .map((c) => {
          const isSelected = String(c.classroomId) === activeId;
          const avgText = c.classAverage !== null ? `${c.classAverage}%` : 'No Grades Yet';
          return `
            <div class="list-item" data-switch-class="${c.classroomId}" style="cursor:pointer; flex-direction:column; align-items:flex-start; gap:0.4rem; border:${isSelected ? '2px solid var(--primary)' : '1px solid var(--border)'};">
              <div style="display:flex; justify-content:space-between; width:100%; align-items:center; gap:0.4rem;">
                <strong>${c.title}</strong>
                <span class="pill">${c.section}</span>
              </div>
              <div style="display:flex; flex-wrap:wrap; gap:0.4rem; font-size:0.82rem;">
                <span class="pill pill-purple">Avg: ${avgText}</span>
                <span class="pill">${c.enrolledCount} Students</span>
                <span class="pill">Code: <code>${c.joinCode}</code></span>
              </div>
              <div style="display:flex; justify-content:space-between; width:100%; align-items:center; margin-top:0.2rem;">
                <small class="muted">${c.missionWeight}% Missions / ${c.quizWeight}% Quizzes</small>
                <button type="button" class="btn btn-secondary btn-sm" data-copy-code="${c.joinCode}">Copy Code</button>
              </div>
            </div>
          `;
        })
        .join('');

      cardsEl.querySelectorAll('[data-copy-code]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const code = btn.getAttribute('data-copy-code');
          navigator.clipboard?.writeText(code);
          showToast(`Copied join code ${code}`);
        });
      });

      cardsEl.querySelectorAll('[data-switch-class]').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.getAttribute('data-switch-class');
          if (classSelect.value !== id) {
            classSelect.value = id;
            classSelect.dispatchEvent(new Event('change'));
          }
          renderClassCards();
        });
      });
    };

    const renderScoreboardAndRoster = async () => {
      const classroomId = classSelect.value;
      if (!classroomId) {
        scoreboard.innerHTML = '<p class="muted" style="margin:0;">Create or select a classroom to view its scoreboard and roster.</p>';
        return;
      }
      try {
        const [gb, allUsers] = await Promise.all([
          api(`/admin/classes/${classroomId}/gradebook`),
          api('/admin/users').catch(() => []),
        ]);
        const students = gb.students || gb.rows || [];
        const enrolledIds = new Set(students.map((s) => Number(s.studentId ?? s.userId ?? s.user_id)));

        const enrollSel = document.getElementById('gb-enroll-student-select');
        if (enrollSel && Array.isArray(allUsers)) {
          const activeStudents = allUsers.filter((u) => u.role === 'STUDENT' && u.isActive !== false && u.is_active !== false);
          enrollSel.innerHTML =
            '<option value="">Select student to enroll or remove...</option>' +
            activeStudents
              .map((s) => {
                const uid = Number(s.studentId ?? s.userId ?? s.user_id);
                const tag = enrolledIds.has(uid) ? ' [Enrolled]' : '';
                return `<option value="${uid}">${s.name} (@${s.username})${tag}</option>`;
              })
              .join('');
        }

        const graded = students.filter((s) => s.overallGrade !== null && s.overallGrade !== undefined);
        const avg =
          graded.length > 0
            ? (graded.reduce((sum, s) => sum + Number(s.overallGrade), 0) / graded.length).toFixed(1) + '%'
            : 'No Grades Yet';
        const excCount = graded.filter((s) => Number(s.overallGrade) >= 90).length;
        const passCount = graded.filter((s) => Number(s.overallGrade) >= 75 && Number(s.overallGrade) < 90).length;
        const riskCount = graded.filter((s) => Number(s.overallGrade) < 75).length;
        const top3 = graded.slice(0, 3);

        const podiumHtml =
          top3.length === 0
            ? '<span class="muted">No graded submissions yet in this section.</span>'
            : top3
                .map(
                  (s, i) =>
                    `<span class="pill ${i === 0 ? 'pill-purple' : ''}" style="margin-right:0.4rem;">#${i + 1} ${s.name}: <strong>${s.overallGrade}%</strong> (${s.standingLabel || 'Ranked'})</span>`
                )
                .join('');

        scoreboard.innerHTML = `
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:0.75rem; margin-bottom:0.75rem;">
            <div class="list-item" style="flex-direction:column; align-items:flex-start;">
              <small class="muted">Class Average</small>
              <strong style="font-size:1.15rem;">${avg}</strong>
            </div>
            <div class="list-item" style="flex-direction:column; align-items:flex-start;">
              <small class="muted">Enrolled Roster</small>
              <strong style="font-size:1.15rem;">${students.length} Students (${graded.length} Graded)</strong>
            </div>
            <div class="list-item" style="flex-direction:column; align-items:flex-start;">
              <small class="muted">Standing Breakdown</small>
              <span style="font-size:0.88rem;"><strong>${excCount}</strong> Excellent · <strong>${passCount}</strong> Passing · <strong>${riskCount}</strong> Needs Attention</span>
            </div>
            <div class="list-item" style="flex-direction:column; align-items:flex-start;">
              <small class="muted">Assigned Work</small>
              <span style="font-size:0.88rem;"><strong>${(gb.games || []).length}</strong> Missions · <strong>${(gb.quizzes || []).length}</strong> Quizzes</span>
            </div>
          </div>
          <div style="display:flex; align-items:center; flex-wrap:wrap; gap:0.4rem;">
            <strong style="font-size:0.9rem; margin-right:0.35rem;">Class Scoreboard Top 3:</strong>
            ${podiumHtml}
          </div>
        `;
      } catch (_) {}
    };

    const refreshHub = async () => {
      try {
        cachedOverview = await api('/admin/classes/overview');
        renderClassCards();
        await renderScoreboardAndRoster();
      } catch (_) {}
    };

    document.getElementById('multi-class-search')?.addEventListener('input', renderClassCards);
    document.getElementById('multi-class-sort')?.addEventListener('change', renderClassCards);
    classSelect.addEventListener('change', () => {
      renderClassCards();
      renderScoreboardAndRoster();
    });

    document.getElementById('gb-enroll-student-btn')?.addEventListener('click', async () => {
      const classroomId = classSelect.value;
      const userId = document.getElementById('gb-enroll-student-select')?.value;
      if (!classroomId) return showToast('Select a classroom first.');
      if (!userId) return showToast('Select a student to enroll.');
      try {
        const res = await api(`/admin/classes/${classroomId}/enroll`, {
          method: 'POST',
          body: JSON.stringify({ userId: Number(userId) }),
        });
        showToast(res.message || 'Student enrolled.');
        classSelect.dispatchEvent(new Event('change'));
        refreshHub();
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('gb-unenroll-student-btn')?.addEventListener('click', async () => {
      const classroomId = classSelect.value;
      const userId = document.getElementById('gb-enroll-student-select')?.value;
      if (!classroomId) return showToast('Select a classroom first.');
      if (!userId) return showToast('Select a student to remove.');
      try {
        const res = await api(`/admin/classes/${classroomId}/enroll/${userId}`, { method: 'DELETE' });
        showToast(res.message || 'Student removed.');
        classSelect.dispatchEvent(new Event('change'));
        refreshHub();
      } catch (err) {
        showToast(err.message);
      }
    });

    // Bulk Enroll handlers
    const renderBulkChecklist = async () => {
      const classroomId = classSelect.value;
      const listEl = document.getElementById('bulk-enroll-list');
      if (!listEl) return;
      if (!classroomId) {
        listEl.innerHTML = '<p class="muted">Select a classroom first.</p>';
        return;
      }
      try {
        const [users, gb] = await Promise.all([api('/admin/users'), api(`/admin/classes/${classroomId}/gradebook`)]);
        const enrolledIds = new Set((gb.students || gb.rows || []).map((s) => Number(s.studentId ?? s.userId ?? s.user_id)));
        const students = (Array.isArray(users) ? users : []).filter(
          (u) => u.role === 'STUDENT' && u.isActive !== false && u.is_active !== false
        );
        if (students.length === 0) {
          listEl.innerHTML = '<p class="muted">No student accounts registered yet.</p>';
          return;
        }
        listEl.innerHTML = students
          .map((s) => {
            const uid = Number(s.studentId ?? s.userId ?? s.user_id);
            const already = enrolledIds.has(uid);
            return `
              <label class="list-item" data-student-label="${(s.name + ' ' + s.username).toLowerCase()}" style="cursor:${already ? 'default' : 'pointer'}; gap:0.5rem; justify-content:flex-start; opacity:${already ? '0.65' : '1'};">
                <input type="checkbox" class="bulk-student-cb" value="${uid}" ${already ? 'checked disabled' : ''} />
                <span><strong>${s.name}</strong> <small class="muted">(@${s.username})</small>${already ? ' <span class="pill">Enrolled</span>' : ''}</span>
              </label>
            `;
          })
          .join('');
      } catch (err) {
        listEl.innerHTML = `<p class="muted">${err.message}</p>`;
      }
    };

    document.getElementById('gb-bulk-enroll-toggle')?.addEventListener('click', () => {
      const opening = drawer.style.display === 'none';
      drawer.style.display = opening ? 'block' : 'none';
      if (opening) renderBulkChecklist();
    });
    document.getElementById('bulk-cancel-btn')?.addEventListener('click', () => { drawer.style.display = 'none'; });
    document.getElementById('bulk-enroll-search')?.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      drawer.querySelectorAll('[data-student-label]').forEach((lbl) => {
        lbl.style.display = !q || lbl.getAttribute('data-student-label').includes(q) ? '' : 'none';
      });
    });
    document.getElementById('bulk-select-all-btn')?.addEventListener('click', () => {
      drawer.querySelectorAll('.bulk-student-cb:not(:disabled)').forEach((cb) => {
        if (cb.closest('label')?.style.display !== 'none') cb.checked = true;
      });
    });
    document.getElementById('bulk-clear-btn')?.addEventListener('click', () => {
      drawer.querySelectorAll('.bulk-student-cb:not(:disabled)').forEach((cb) => { cb.checked = false; });
    });
    document.getElementById('bulk-submit-btn')?.addEventListener('click', async () => {
      const classroomId = classSelect.value;
      const selectedIds = Array.from(drawer.querySelectorAll('.bulk-student-cb:checked:not(:disabled)')).map((cb) => Number(cb.value));
      if (!classroomId) return showToast('Select a classroom first.');
      if (selectedIds.length === 0) return showToast('Check at least one unenrolled student.');
      try {
        const res = await api(`/admin/classes/${classroomId}/enroll`, {
          method: 'POST',
          body: JSON.stringify({ userIds: selectedIds }),
        });
        showToast(res.message || 'Students enrolled.');
        drawer.style.display = 'none';
        classSelect.dispatchEvent(new Event('change'));
        refreshHub();
      } catch (err) {
        showToast(err.message);
      }
    });

    // Refresh hub automatically after creating a new classroom
    document.getElementById('admin-class-form')?.addEventListener('submit', () => {
      setTimeout(refreshHub, 500);
    });

    refreshHub();
  };

  const initUserSearchAndSubmissionFilter = () => {
    const usersList = document.getElementById('admin-users-list');
    if (usersList && !document.getElementById('admin-user-search')) {
      const uBar = document.createElement('div');
      uBar.className = 'inline-controls';
      uBar.style.cssText = 'margin-bottom:0.75rem; gap:0.5rem; flex-wrap:wrap;';
      uBar.innerHTML = `
        <input type="text" id="admin-user-search" placeholder="Search users by name or username..." style="min-width:220px;" />
        <select id="admin-user-role-filter">
          <option value="ALL">All Roles</option>
          <option value="STUDENT">Students Only</option>
          <option value="INSTRUCTOR">Instructors Only</option>
          <option value="ADMIN">System Admins Only</option>
        </select>
      `;
      usersList.parentElement?.insertBefore(uBar, usersList);

      const filterUsers = () => {
        const q = (document.getElementById('admin-user-search')?.value || '').trim().toLowerCase();
        const role = document.getElementById('admin-user-role-filter')?.value || 'ALL';
        Array.from(usersList.children).forEach((item) => {
          const text = item.textContent.toLowerCase();
          const matchText = !q || text.includes(q);
          const matchRole =
            role === 'ALL' ||
            (role === 'STUDENT' && text.includes('student')) ||
            (role === 'INSTRUCTOR' && text.includes('instructor')) ||
            (role === 'ADMIN' && text.includes('admin'));
          item.style.display = matchText && matchRole ? '' : 'none';
        });
      };

      document.getElementById('admin-user-search')?.addEventListener('input', filterUsers);
      document.getElementById('admin-user-role-filter')?.addEventListener('change', filterUsers);
    }

    const subList = document.getElementById('admin-gamesubs-list');
    const attList = document.getElementById('admin-attempts-list');
    if ((subList || attList) && !document.getElementById('admin-submission-class-filter')) {
      const targetGrid = (subList || attList).closest('.two-col') || (subList || attList).parentElement;
      const filterWrap = document.createElement('div');
      filterWrap.className = 'panel';
      filterWrap.style.cssText = 'margin-bottom:0.85rem; padding:0.75rem 1rem;';
      filterWrap.innerHTML = `
        <div class="inline-controls" style="gap:0.5rem; flex-wrap:wrap; justify-content:space-between;">
          <div class="inline-controls" style="gap:0.5rem; flex-wrap:wrap;">
            <input type="text" id="admin-submission-search" placeholder="Search student or assignment..." style="min-width:200px;" />
            <select id="admin-submission-class-filter" style="min-width:210px;">
              <option value="ALL">All Sections</option>
            </select>
            <select id="admin-submission-status-filter">
              <option value="ALL">All Statuses</option>
              <option value="NEEDS_REVIEW">Needs Review / &lt; 75%</option>
              <option value="OVERRIDDEN">Overridden</option>
              <option value="PASSED">Passed</option>
            </select>
          </div>
          <button type="button" id="admin-next-unreviewed-btn" class="btn btn-ghost btn-sm">Next Needs Review</button>
        </div>
      `;
      targetGrid?.parentElement?.insertBefore(filterWrap, targetGrid);

      window.applyAdminReviewFilters = () => {
        const classVal = document.getElementById('admin-submission-class-filter')?.value || 'ALL';
        const statusVal = document.getElementById('admin-submission-status-filter')?.value || 'ALL';
        const q = (document.getElementById('admin-submission-search')?.value || '').trim().toLowerCase();

        [subList, attList].forEach((container) => {
          if (!container) return;
          Array.from(container.children).forEach((card) => {
            if (!card.classList.contains('review-card')) return;
            const cId = card.getAttribute('data-classroom-id') || '';
            const st = card.getAttribute('data-review-status') || '';
            const matchClass = classVal === 'ALL' || cId === classVal;
            const matchStatus = statusVal === 'ALL' || st === statusVal;
            const matchText = !q || card.textContent.toLowerCase().includes(q);
            card.style.display = matchClass && matchStatus && matchText ? '' : 'none';
          });
        });
      };

      api('/admin/classes/overview')
        .then((classes) => {
          const sel = document.getElementById('admin-submission-class-filter');
          if (!sel || !Array.isArray(classes)) return;
          sel.innerHTML =
            '<option value="ALL">All Sections</option>' +
            classes.map((c) => `<option value="${c.classroomId}">${c.title} (${c.section})</option>`).join('');
        })
        .catch(() => {});

      document.getElementById('admin-submission-class-filter')?.addEventListener('change', window.applyAdminReviewFilters);
      document.getElementById('admin-submission-status-filter')?.addEventListener('change', window.applyAdminReviewFilters);
      document.getElementById('admin-submission-search')?.addEventListener('input', window.applyAdminReviewFilters);
      document.getElementById('admin-next-unreviewed-btn')?.addEventListener('click', () => {
        const nextCard = document.querySelector('.review-card[data-review-status="NEEDS_REVIEW"]:not([style*="display: none"])');
        if (!nextCard) return showToast('No visible unreviewed items found.');
        nextCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        nextCard.querySelector('input')?.focus();
      });
    }
  };

  const resetRoleWorkspace = () => {
    document.getElementById('role-workspace-subnav')?.remove();
    document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => { btn.style.display = ''; });
    document.querySelectorAll('section[id^="tab-"], .panel, .card').forEach((el) => { el.style.display = ''; });
    ['tab-admin', 'tab-admin-classes'].forEach((id) => {
      document.getElementById(id)?.classList.add('hidden');
    });
  };

  const applyWorkspace = () => {
    syncRegRoleFields();
    const user = typeof state !== 'undefined' ? state?.user : null;

    if (!user) {
      if (activeUserKey !== null) {
        activeUserKey = null;
        resetRoleWorkspace();
      }
      return;
    }

    const key = `${user.userId || user.username}:${user.role}`;
    if (user.role === 'STUDENT') {
      if (activeUserKey === key) return;
      activeUserKey = key;
      resetRoleWorkspace();
      const firstStudentBtn =
        document.querySelector('.nav-btn[data-tab="adventure"]') ||
        Array.from(document.querySelectorAll('.nav-btn[data-tab]')).find(
          (b) => !(b.getAttribute('data-tab') || '').includes('admin')
        );
      if (firstStudentBtn) firstStudentBtn.click();
      return;
    }

    if (activeUserKey === key && document.getElementById('role-workspace-subnav')) return;
    activeUserKey = key;
    resetRoleWorkspace();

    if (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') return;

    // Trigger existing admin tab click handlers once so all admin lists populate immediately
    document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
      const tab = (btn.getAttribute('data-tab') || '').toLowerCase();
      if (tab.includes('admin')) {
        btn.style.display = '';
        btn.classList.remove('hidden');
        btn.click();
      }
    });

    // Reveal admin-only wrappers and hide top nav tabs replaced by our clean sub-navigation
    document.querySelectorAll('[data-role="ADMIN"], .admin-only').forEach((el) => {
      el.style.display = '';
      el.classList.remove('hidden');
    });
    document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
      btn.style.display = 'none';
    });

    // Collapse creation forms using their exact HTML IDs
    makeFormCollapsible('admin-class-form', '+ New Classroom');
    makeFormCollapsible('admin-game-form', '+ New Challenge');
    makeFormCollapsible('admin-quiz-form', '+ New Quiz');
    makeFormCollapsible('admin-question-form', '+ Add Question');
    makeFormCollapsible('admin-topic-form', '+ New Topic');
    makeFormCollapsible('admin-user-form', '+ New User');

    initGradebookEnhancements();
    initUserSearchAndSubmissionFilter();

    [
      { modeId: 'admin-game-mode', wrapId: 'admin-game-class-wrap' },
      { modeId: 'admin-quiz-mode', wrapId: 'admin-quiz-class-wrap' },
    ].forEach(({ modeId, wrapId }) => {
      const sel = document.getElementById(modeId);
      const wrap = document.getElementById(wrapId);
      if (!sel) return;
      if (!sel.dataset.wrapBound) {
        sel.dataset.wrapBound = '1';
        sel.addEventListener('change', () => {
          if (wrap) wrap.style.display = sel.value === 'adventure' ? 'none' : '';
        });
      }
      Array.from(sel.options).forEach((opt) => {
        if (opt.value === 'adventure') opt.disabled = user.role === 'INSTRUCTOR';
      });
      sel.value = user.role === 'INSTRUCTOR' ? 'classroom' : 'adventure';
      sel.dispatchEvent(new Event('change'));
    });

    const subnav = document.createElement('div');
    subnav.id = 'role-workspace-subnav';
    subnav.className = 'panel';
    subnav.style.cssText =
      'display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:1rem; padding:0.75rem 1rem;';

    const badgeTitle = user.role === 'INSTRUCTOR' ? 'Instructor Workspace' : 'System Admin Console';
    const views =
      user.role === 'INSTRUCTOR'
        ? [
            { id: 'inst-classes', label: '1. Classes & Gradebook' },
            { id: 'inst-work', label: '2. Missions & Quizzes' },
            { id: 'inst-reviews', label: '3. Review Submissions' },
          ]
        : [
            { id: 'adm-users', label: '1. Users & Roles' },
            { id: 'adm-curriculum', label: '2. Curriculum & Practice' },
            { id: 'adm-maintenance', label: '3. Feedback & Maintenance' },
          ];

    subnav.innerHTML = `
      <div>
        <strong>${badgeTitle}</strong>
        <span class="pill ${user.role === 'INSTRUCTOR' ? 'pill-purple' : ''}" style="margin-left:0.4rem;">${user.role}</span>
      </div>
      <div class="inline-controls" style="gap:0.45rem; flex-wrap:wrap;">
        ${views
          .map(
            (v, i) =>
              `<button type="button" class="btn ${i === 0 ? 'btn-primary' : 'btn-secondary'} btn-sm" data-subview="${v.id}">${v.label}</button>`
          )
          .join('')}
      </div>
    `;

    const tabAdminClasses = document.getElementById('tab-admin-classes');
    const tabAdmin = document.getElementById('tab-admin');
    const anchorTab = tabAdminClasses || tabAdmin;
    if (anchorTab?.parentElement) {
      anchorTab.parentElement.insertBefore(subnav, anchorTab);
    }

    const setCardVisible = (elId, visible) => {
      const card = getCardContainer(elId);
      if (card && !(card.id || '').startsWith('tab-')) {
        card.style.display = visible ? '' : 'none';
      }
    };

    const activateSubView = (viewId) => {
      subnav.querySelectorAll('[data-subview]').forEach((b) => {
        const active = b.getAttribute('data-subview') === viewId;
        b.classList.toggle('btn-primary', active);
        b.classList.toggle('btn-secondary', !active);
      });

      // Hide all student sections; show admin sections that contain active sub-view cards
      document.querySelectorAll('section[id^="tab-"]').forEach((sec) => {
        const isAdminSec = sec.id === 'tab-admin-classes' || sec.id === 'tab-admin';
        sec.style.display = isAdminSec ? 'block' : 'none';
        if (isAdminSec) sec.classList.remove('hidden');
      });

      if (user.role === 'INSTRUCTOR') {
        const classesHeader = tabAdminClasses?.querySelector('.section-header');
        if (classesHeader) classesHeader.style.display = '';
        const classesHeaderTitle = tabAdminClasses?.querySelector('.section-header h2');
        if (classesHeaderTitle) {
          classesHeaderTitle.textContent = viewId === 'inst-classes' ? 'Classrooms & Gradebook' : 'Missions & Quizzes';
        }
        const adminHeaderTitle = tabAdmin?.querySelector('.section-header h2');
        if (adminHeaderTitle) adminHeaderTitle.textContent = 'Review Student Submissions';
        const isClasses = viewId === 'inst-classes';
        const isWork = viewId === 'inst-work';
        const isReviews = viewId === 'inst-reviews';

        if (tabAdminClasses) tabAdminClasses.style.display = isClasses || isWork ? 'block' : 'none';
        if (tabAdmin) tabAdmin.style.display = isReviews ? 'block' : 'none';

        const hub = document.getElementById('multi-class-hub');
        if (hub) hub.style.display = isClasses ? '' : 'none';
        setCardVisible('gradebook-tbody', isClasses);
        setCardVisible('admin-class-form', isClasses);
        setCardVisible('admin-classes-list', isClasses);

        setCardVisible('admin-game-form', isWork);
        setCardVisible('admin-games-list', isWork);
        setCardVisible('admin-quiz-form', isWork);
        setCardVisible('admin-quizzes-list', isWork);
        setCardVisible('admin-question-form', isWork);

        setCardVisible('admin-gamesubs-list', isReviews);
        setCardVisible('admin-attempts-list', isReviews);

        // Hide System Admin cards from Instructor
        setCardVisible('admin-topic-form', false);
        setCardVisible('admin-topics-list', false);
        setCardVisible('admin-user-form', false);
        setCardVisible('admin-users-list', false);
        setCardVisible('admin-progress-list', false);
        setCardVisible('admin-feedback-list', false);
        setCardVisible('admin-reset-activity-btn', false);
        setCardVisible('admin-clean-slate-btn', false);
        document.querySelectorAll('#tab-admin .two-col, #tab-admin-classes .two-col').forEach((grid) => {
          const hasVisibleChild = Array.from(grid.children).some((ch) => ch.style.display !== 'none');
          grid.style.display = hasVisibleChild ? '' : 'none';
        });
      } else {
        const isUsers = viewId === 'adm-users';
        const isCurr = viewId === 'adm-curriculum';
        const isMaint = viewId === 'adm-maintenance';

        if (tabAdminClasses) tabAdminClasses.style.display = isCurr ? 'block' : 'none';
        if (tabAdmin) tabAdmin.style.display = isUsers || isCurr || isMaint ? 'block' : 'none';

        const classesHeader = tabAdminClasses?.querySelector('.section-header');
        if (classesHeader) classesHeader.style.display = 'none';
        const adminHeaderTitle = tabAdmin?.querySelector('.section-header h2');
        if (adminHeaderTitle) {
          adminHeaderTitle.textContent = isUsers
            ? 'Users, Roles & Platform Statistics'
            : isCurr
            ? 'Curriculum & Practice Library'
            : 'Feedback & System Maintenance';
        }

        // 1. Users & Roles
        setCardVisible('admin-user-form', isUsers);
        setCardVisible('admin-users-list', isUsers);
        setCardVisible('admin-progress-list', isUsers);

        // 2. Curriculum & Practice
        setCardVisible('admin-topic-form', isCurr);
        setCardVisible('admin-topics-list', isCurr);
        setCardVisible('admin-game-form', isCurr);
        setCardVisible('admin-games-list', isCurr);
        setCardVisible('admin-quiz-form', isCurr);
        setCardVisible('admin-quizzes-list', isCurr);
        setCardVisible('admin-question-form', isCurr);

        // 3. Feedback & Maintenance
        setCardVisible('admin-feedback-list', isMaint);
        setCardVisible('admin-reset-activity-btn', isMaint);
        setCardVisible('admin-clean-slate-btn', isMaint);

        // Collapse any two-col wrapper whose child cards are all hidden on the active sub-tab
        document.querySelectorAll('#tab-admin .two-col, #tab-admin-classes .two-col').forEach((grid) => {
          const hasVisibleChild = Array.from(grid.children).some((ch) => ch.style.display !== 'none');
          grid.style.display = hasVisibleChild ? '' : 'none';
        });

        // Hide Classroom Gradebook & Submission grading cards from System Admin
        const hub = document.getElementById('multi-class-hub');
        if (hub) hub.style.display = 'none';
        setCardVisible('gradebook-tbody', false);
        setCardVisible('admin-class-form', false);
        setCardVisible('admin-classes-list', false);
        setCardVisible('admin-gamesubs-list', false);
        setCardVisible('admin-attempts-list', false);
      }
    };

    subnav.querySelectorAll('[data-subview]').forEach((btn) => {
      btn.addEventListener('click', () => activateSubView(btn.getAttribute('data-subview')));
    });

    activateSubView(views[0].id);
  };

  setInterval(applyWorkspace, 300);
  document.addEventListener('DOMContentLoaded', applyWorkspace);
})();
