/* ============================================
   STUDYQUEST AI — APPLICATION LOGIC
   Full gamification + simulated AI engine
   ============================================ */

// ══════════════════════════════════════════
// STATE MANAGEMENT
// ══════════════════════════════════════════
const STATE_KEY = 'studyquest_v2';

let state = loadState() || {
  username:        'Scholar',
  xp:              0,
  level:           1,
  streak:          0,
  lastVisit:       null,
  tasksCompleted:  0,
  missionsData:    [],
  achievementsData:[],
  weeklyActivity:  [0,0,0,0,0,0,0],
  chatHistory:     [],
  currentTask:     null,
  emojiInventory:  {},
  redeemedRewards: [],
  friends:         [],
  inviteCode:      null,
  schedule:        [],
  taskDeadlines:   [],
};

function saveState() {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}
function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

// ══════════════════════════════════════════
// LEVEL SYSTEM
// ══════════════════════════════════════════
const LEVELS = [
  { level:1,  title:'Novice Scholar',    xp:0,    next:200  },
  { level:2,  title:'Apprentice',        xp:200,  next:500  },
  { level:3,  title:'Knowledge Seeker',  xp:500,  next:1000 },
  { level:4,  title:'Logic Master',      xp:1000, next:1800 },
  { level:5,  title:'Data Wizard',       xp:1800, next:3000 },
  { level:6,  title:'Quantum Scholar',   xp:3000, next:5000 },
  { level:7,  title:'Elite Researcher',  xp:5000, next:8000 },
  { level:8,  title:'Grand Professor',   xp:8000, next:12000},
  { level:9,  title:'Sage of Knowledge', xp:12000,next:18000},
  { level:10, title:'Omniscient',        xp:18000,next:99999},
];

function getCurrentLevel() {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (state.xp >= LEVELS[i].xp) return LEVELS[i];
  }
  return LEVELS[0];
}
function getNextLevel() {
  const cur = getCurrentLevel();
  return LEVELS.find(l => l.level === cur.level + 1) || cur;
}

// ══════════════════════════════════════════
// ACHIEVEMENTS DATA
// ══════════════════════════════════════════
const ACHIEVEMENTS = [
  { id:'first_task',   icon:'⚡', name:'First Spark',     desc:'Complete your first task',           req: s => s.tasksCompleted >= 1  },
  { id:'ten_tasks',    icon:'🔟', name:'Ten Strong',       desc:'Complete 10 tasks',                  req: s => s.tasksCompleted >= 10 },
  { id:'streak3',      icon:'🔥', name:'On Fire',          desc:'Achieve a 3-day streak',             req: s => s.streak >= 3          },
  { id:'streak7',      icon:'🌋', name:'Unstoppable',      desc:'Achieve a 7-day streak',             req: s => s.streak >= 7          },
  { id:'level3',       icon:'🏅', name:'Rising Scholar',   desc:'Reach Level 3',                      req: s => s.level >= 3           },
  { id:'level5',       icon:'🥇', name:'Knowledge Master', desc:'Reach Level 5',                      req: s => s.level >= 5           },
  { id:'xp500',        icon:'💎', name:'XP Hoarder',       desc:'Earn 500+ total XP',                 req: s => s.xp >= 500            },
  { id:'xp2000',       icon:'👑', name:'XP Royalty',       desc:'Earn 2000+ total XP',                req: s => s.xp >= 2000           },
  { id:'hard_done',    icon:'🎯', name:'Hard Boiled',       desc:'Complete a Hard difficulty task',    req: s => s.hardCompleted        },
  { id:'speed_run',    icon:'⚡', name:'Speed Runner',      desc:'Complete 3 tasks in one session',    req: s => s.sessionTasks >= 3    },
];

// ══════════════════════════════════════════
// MISSIONS DATA
// ══════════════════════════════════════════
const DEFAULT_MISSIONS = [
  {
    id:'m1', icon:'📐', title:'Math Warm-Up',
    desc:'Solve 3 calculus problems on derivatives and limits.',
    diff:'easy', xp:75, complete:false,
  },
  {
    id:'m2', icon:'⚗️', title:'Chemistry Sprint',
    desc:'Identify 5 functional groups in organic chemistry compounds.',
    diff:'medium', xp:150, complete:false,
  },
  {
    id:'m3', icon:'💻', title:'Code Challenge',
    desc:'Implement a binary search algorithm from scratch.',
    diff:'hard', xp:250, complete:false,
  },
  {
    id:'m4', icon:'📖', title:'Reading Comprehension',
    desc:'Summarize the key themes in your assigned reading passage.',
    diff:'easy', xp:50, complete:false,
  },
  {
    id:'m5', icon:'🌍', title:'Geography Master',
    desc:'Name all EU countries and their capitals. Time limit: 5 min.',
    diff:'medium', xp:120, complete:false,
  },
  {
    id:'m6', icon:'🧬', title:'Biology Deep Dive',
    desc:'Draw and label the stages of mitosis from memory.',
    diff:'hard', xp:200, complete:false,
  },
];

// ══════════════════════════════════════════
// AI TASK GENERATION — SIMULATED
// ══════════════════════════════════════════

/*
  PROMPT ENGINEERING ARCHITECTURE:
  Each generated task follows a structured prompt template:

  System: "You are an adaptive academic tutor specializing in {topic}.
           Generate personalized study tasks based on the student's level and performance history."

  User:   "Topic: {topic}
           Difficulty: {difficulty}
           Student XP Level: {xpLevel}
           Tasks Completed: {tasksCount}
           Recent performance: {performanceRate}%

           Create a study task with:
           1. Clear, specific question
           2. Educational objective
           3. Helpful hint (not the answer)
           4. Estimated time
           5. XP reward

           Adapt complexity based on student level."

  DIFFICULTY ADAPTATION:
  - easy  → conceptual recall, definitions, basic application
  - medium → problem solving, analysis, multi-step reasoning
  - hard  → synthesis, critical evaluation, time-pressured
*/

const TASK_DB = {
  calculus: {
    easy: [
      { q: "What is the derivative of f(x) = x³ + 5x² - 3x + 7? Show your step-by-step working.", hint:"Use the power rule: d/dx[xⁿ] = nxⁿ⁻¹ for each term.", type:"📝 STEP-BY-STEP", xp:50 },
      { q: "Find the limit: lim(x→2) of (x² - 4)/(x - 2). Simplify before substituting.", hint:"Try factoring the numerator first.", type:"📐 LIMITS", xp:50 },
    ],
    medium: [
      { q: "A particle moves with position s(t) = t³ - 6t² + 9t. Find all times when the particle is at rest and determine whether each is a local min or max.", hint:"The particle is at rest when velocity v(t) = s'(t) = 0. Use the second derivative test.", type:"🚀 APPLIED CALCULUS", xp:100 },
      { q: "Use integration by parts to evaluate ∫x·eˣ dx. Show every step clearly.", hint:"Let u = x and dv = eˣ dx. Apply the formula ∫u dv = uv - ∫v du.", type:"∫ INTEGRATION", xp:120 },
    ],
    hard: [
      { q: "Evaluate the improper integral ∫₁^∞ (1/x²) dx. Prove whether it converges or diverges, then find the exact value.", hint:"Replace the ∞ limit with a variable b, evaluate, then take the limit as b→∞.", type:"♾️ ADVANCED", xp:200 },
    ],
  },
  chemistry: {
    easy: [
      { q: "Define electronegativity and explain the periodic trend. Which element has the highest electronegativity and why?", hint:"Consider how nuclear charge and atomic radius change across a period.", type:"📝 CONCEPT", xp:50 },
    ],
    medium: [
      { q: "Balance this redox reaction in acidic solution: MnO₄⁻ + Fe²⁺ → Mn²⁺ + Fe³⁺. Show the half-reactions.", hint:"Split into oxidation and reduction half-reactions, balance atoms then electrons.", type:"⚗️ REDOX", xp:100 },
    ],
    hard: [
      { q: "A buffer solution contains 0.25 M acetic acid (pKa = 4.74) and 0.40 M sodium acetate. Calculate the pH, then determine the new pH after adding 0.01 mol HCl to 1L of this buffer.", hint:"Use Henderson-Hasselbalch equation. For part 2, update concentrations after the acid reacts.", type:"🧪 BUFFER CALC", xp:200 },
    ],
  },
  'data structures': {
    easy: [
      { q: "What is the time complexity of searching in a balanced Binary Search Tree? Explain why, comparing best, average and worst cases.", hint:"Think about how the height of a BST relates to the number of nodes n.", type:"💻 CS THEORY", xp:50 },
    ],
    medium: [
      { q: "Implement a stack using only two queues. Describe the push, pop and peek operations and their time complexities.", hint:"One approach: make push O(1) and pop O(n). Another makes push O(n) and pop O(1).", type:"⚙️ DATA STRUCTURES", xp:110 },
    ],
    hard: [
      { q: "Design a data structure that supports insert, delete, getRandom() in O(1) average time. Explain your approach and trade-offs.", hint:"Combine a hash map with a dynamic array. The key insight is maintaining index mappings.", type:"🏗️ DESIGN", xp:220 },
    ],
  },
};

const GENERIC_TASKS = {
  easy: [
    { q:"Explain the main concept of your current study topic in 5 bullet points. Be specific and use precise terminology.", hint:"Think: what are the 5 things a beginner absolutely must know?", type:"📝 SUMMARY", xp:50 },
    { q:"Create a mind map outline (text format) connecting the last 3 topics you studied. Show at least 2 relationships between each topic.", hint:"Look for cause-effect, comparison, or hierarchical relationships.", type:"🗺️ MIND MAP", xp:60 },
  ],
  medium: [
    { q:"Compare and contrast two major theories or approaches in your current subject. Use at least 3 criteria for comparison and give an example for each.", hint:"Use a structured table format: Criteria | Theory A | Theory B.", type:"⚖️ ANALYSIS", xp:100 },
    { q:"Design a 10-question quiz on your current topic. Include answer keys and mark each question as Easy/Medium/Hard.", hint:"Mix factual recall (easy), application (medium), and synthesis questions (hard).", type:"📋 QUIZ DESIGN", xp:120 },
  ],
  hard: [
    { q:"Write a critical evaluation of the most controversial idea in your field. Argue both sides with evidence, then state your informed position.", hint:"Structure: Claim → Evidence for → Evidence against → Your reasoned conclusion.", type:"🔬 CRITICAL ANALYSIS", xp:200 },
    { q:"Solve a complex multi-step problem from your subject, then teach the solution as if explaining to a peer who has never seen this topic. Identify common mistakes to avoid.", hint:"The best way to test your understanding is to teach it. If you can't explain it simply, study it more.", type:"🎓 TEACH-BACK", xp:220 },
  ],
};

function getTask(topic, difficulty) {
  // Simulate AI prompt engineering — match topic to knowledge base
  const topicKey = Object.keys(TASK_DB).find(k =>
    topic.toLowerCase().includes(k)
  );

  let pool;
  if (topicKey && TASK_DB[topicKey][difficulty]) {
    pool = TASK_DB[topicKey][difficulty];
  } else {
    pool = GENERIC_TASKS[difficulty];
  }

  // Simulate personalization: prefer tasks student hasn't seen
  const task = pool[Math.floor(Math.random() * pool.length)];
  return { ...task, topic: topic || 'General Study' };
}

// ══════════════════════════════════════════
// AI FEEDBACK ENGINE — SIMULATED
// ══════════════════════════════════════════

/*
  FEEDBACK PROMPT TEMPLATE:
  System: "You are an encouraging, expert academic coach.
           Your feedback is specific, constructive, and motivating."

  User:   "Student completed task: {taskQuestion}
           Task difficulty: {difficulty}
           Student level: {level}
           Feedback style: acknowledge → correct → deepen → encourage"
*/

const FEEDBACK_RESPONSES = [
  "Excellent work completing that task! 🎉 Your consistency is building real expertise. The key insight here is applying systematic thinking — keep that up and you'll find harder problems feel more manageable. For deeper mastery, try explaining this concept to someone else without notes.",
  "Great job pushing through! 💪 Completing this task shows you're serious about your goals. One thing to explore further: try finding real-world applications of this concept — it solidifies memory dramatically. You're on the right trajectory!",
  "Strong effort on this one! ⚡ The fact that you completed it means your foundational understanding is solid. To level up further, challenge yourself by doing a similar problem without looking at any hints first. That's when real learning happens.",
  "Impressive dedication! 🏆 Each completed task is a neuron pathway being strengthened in your brain. This topic connects to several other areas you'll encounter — stay curious about those connections. Your XP reflects real intellectual growth!",
  "You're building momentum! 🚀 Academic success is about consistent small wins — and this is exactly that. Focus next on the 'why' behind the method, not just the 'how'. Understanding the underlying principle unlocks solutions to problems you've never seen before.",
];

function getAIFeedback() {
  return FEEDBACK_RESPONSES[Math.floor(Math.random() * FEEDBACK_RESPONSES.length)];
}

// ══════════════════════════════════════════
// AI CHAT ENGINE — SIMULATED
// ══════════════════════════════════════════

/*
  CHAT PROMPT ARCHITECTURE:
  System: "You are StudyQuest AI — a friendly, expert academic tutor.
           You are enthusiastic, precise, and adaptive.
           Student profile: {level}, {xp}, {completedTopics}
           Current session context: {chatHistory}"

  The AI adapts tone and depth based on student level:
  - Low level  → simpler language, more encouragement
  - High level → technical depth, peer-level discussion
*/

const AI_RESPONSES = {
  greet: [
    "Hey {name}! Let's make this study session count. What subject are we conquering today?",
    "Welcome back, {name}! Your streak is looking great. Ready to level up your knowledge?",
  ],
  task: [
    "Here's a task tailored for you based on your current level:\n\n**{topic} Challenge:**\n{taskQuestion}\n\n💡 Hint: {hint}\n\nComplete this and earn **+{xp} XP**! You've got this.",
  ],
  explain: {
    'integration by parts': "**Integration by Parts** is a technique derived from the product rule of differentiation.\n\nThe formula: ∫u dv = uv - ∫v du\n\n**The LIATE rule** helps choose u:\n🔹 L — Logarithmic functions\n🔹 I — Inverse trig functions\n🔹 A — Algebraic (polynomials)\n🔹 T — Trigonometric functions\n🔹 E — Exponential functions\n\nPick u as whichever comes first in LIATE. Would you like a worked example? 📐",
    'data structures': "**Core Data Structures** you need to know:\n\n📦 **Array** — O(1) access, O(n) insert/delete\n🔗 **Linked List** — O(n) access, O(1) insert at head\n🌳 **BST** — O(log n) average for all operations\n🔑 **Hash Map** — O(1) average for all operations\n📚 **Stack/Queue** — O(1) push/pop\n\nThe key is knowing *when* to use each one. What problem are you trying to solve?",
    'organic chemistry': "**Organic Chemistry Fundamentals:**\n\n🔹 Carbon forms 4 bonds — this is everything\n🔹 Functional groups determine reactivity (OH, COOH, NH₂, C=O)\n🔹 Electronegativity drives reaction mechanisms\n🔹 Arrow pushing = electron movement\n\n**Key reaction types:**\nAddition | Substitution | Elimination | Rearrangement\n\nWhich functional group or reaction are you struggling with most?",
  },
  tips: "**Proven Study Techniques for Maximum Retention:**\n\n⚡ **Spaced Repetition** — Review material at increasing intervals (1 day → 3 days → 1 week → 1 month)\n\n🧠 **Active Recall** — Test yourself without looking at notes. This is 3x more effective than re-reading.\n\n✍️ **The Feynman Technique** — Explain the concept in simple language. If you can't, you don't really understand it.\n\n🎯 **Pomodoro Method** — 25 min focused study + 5 min break. Your brain needs recovery.\n\n📊 **Interleaving** — Mix different topics rather than blocking. Harder but more effective.\n\nYour current streak shows you've already mastered consistency — the hardest part! 🔥",
  quiz: "Let me quiz you! Here's a rapid-fire set:\n\n**1.** What is the time complexity of quicksort in the average case?\n**2.** Define the difference between accuracy and precision.\n**3.** What does the chain rule calculate in calculus?\n**4.** Name 3 functional groups and one reaction they undergo.\n**5.** What is the Henderson-Hasselbalch equation used for?\n\nReply with your answers and I'll give detailed feedback on each one! 📝",
  default: [
    "That's a great question! Based on your current level, I'd approach this by breaking it into smaller chunks. Want me to generate a specific task on this topic to practice?",
    "Excellent focus area! This is a high-yield topic for exams. Let me know your specific question and I'll give you a targeted explanation with an example.",
    "I love your curiosity here! This topic has a lot of depth. The most important thing to understand is the underlying principle, not just memorizing steps. Want a task on this?",
    "Smart choice studying this! Here's my advice: don't just read — actively recall and apply. Should I generate a practice task to test your understanding right now?",
  ],
};

function getAIResponse(message) {
  const msg = message.toLowerCase();

  // Pattern matching for intelligent simulation
  if (msg.includes('quiz') || msg.includes('test me') || msg.includes('test my')) return AI_RESPONSES.quiz;
  if (msg.includes('tip') || msg.includes('habit') || msg.includes('improve') || msg.includes('study technique')) return AI_RESPONSES.tips;
  if (msg.includes('integration by parts')) return AI_RESPONSES.explain['integration by parts'];
  if (msg.includes('data structure')) return AI_RESPONSES.explain['data structures'];
  if (msg.includes('organic') || msg.includes('chemistry')) return AI_RESPONSES.explain['organic chemistry'];

  // Task generation from chat
  if (msg.includes('give me') || msg.includes('generate') || msg.includes('task') || msg.includes('challenge')) {
    const difficulty = msg.includes('hard') ? 'hard' : msg.includes('easy') ? 'easy' : 'medium';
    const topics = ['calculus','chemistry','data structures','physics','biology','history','literature'];
    const foundTopic = topics.find(t => msg.includes(t)) || 'General Study';
    const task = getTask(foundTopic, difficulty);
    return `Here's a ${difficulty} task for you:\n\n**${task.type} — ${foundTopic.toUpperCase()}**\n\n${task.q}\n\n💡 Hint: ${task.hint}\n\n⚡ Earn +${task.xp} XP by completing it in the Mission Generator tab!`;
  }

  // Explain requests
  if (msg.includes('explain') || msg.includes('what is') || msg.includes('how does')) {
    return AI_RESPONSES.default[Math.floor(Math.random() * AI_RESPONSES.default.length)];
  }

  return AI_RESPONSES.default[Math.floor(Math.random() * AI_RESPONSES.default.length)];
}

// ══════════════════════════════════════════
// PARTICLE SYSTEM
// ══════════════════════════════════════════
function initParticles() {
  const container = document.getElementById('particles');
  const count = 50;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size   = Math.random() * 2 + 1;
    const colors = ['var(--cyan)', 'var(--violet)', 'var(--green)'];
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      width: ${size}px;
      height: ${size}px;
      background: ${colors[Math.floor(Math.random() * colors.length)]};
      animation-duration: ${Math.random() * 10 + 8}s;
      animation-delay: ${Math.random() * 8}s;
    `;
    container.appendChild(p);
  }
}

// ══════════════════════════════════════════
// LANDING — START JOURNEY
// ══════════════════════════════════════════
function startJourney() {
  const input = document.getElementById('username-input');
  const name  = input.value.trim() || 'Scholar';
  state.username = name;

  // Check/update streak
  const today = new Date().toDateString();
  if (state.lastVisit !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (state.lastVisit === yesterday.toDateString()) {
      state.streak++;
    } else if (state.lastVisit !== null) {
      state.streak = 1; // Reset streak if missed a day
    } else {
      state.streak = 1; // First visit
    }
    state.lastVisit = today;
  }

  // Init missions if first run
  if (state.missionsData.length === 0) {
    state.missionsData = JSON.parse(JSON.stringify(DEFAULT_MISSIONS));
    // Add deadlines to default missions
    state.missionsData.forEach((m, idx) => {
      const deadline = new Date();
      deadline.setDate(deadline.getDate() + (idx % 5) + 2); // 2-6 days from now
      deadline.setHours(23, 59, 0, 0);
      m.deadline = deadline.toISOString();
    });
  }
  // Init achievements
  if (state.achievementsData.length === 0) {
    state.achievementsData = ACHIEVEMENTS.map(a => ({ id: a.id, unlocked: false }));
  }

  saveState();

  // Switch to dashboard
  document.getElementById('landing').classList.remove('active');
  document.getElementById('dashboard').classList.add('active');

  refreshDashboard();
}

function goBack() {
  document.getElementById('dashboard').classList.remove('active');
  document.getElementById('landing').classList.add('active');
}

// ══════════════════════════════════════════
// DASHBOARD RENDERING
// ══════════════════════════════════════════
function refreshDashboard() {
  const lvl = getCurrentLevel();
  const nextLvl = getNextLevel();

  // Update state level
  state.level = lvl.level;

  // Check expired deadlines
  checkExpiredDeadlines();

  // Sidebar
  document.getElementById('sidebar-avatar').textContent = state.username.charAt(0).toUpperCase();
  document.getElementById('sidebar-name').textContent   = state.username;
  document.getElementById('sidebar-level').textContent  = `LVL ${state.level}`;

  // Greet
  document.getElementById('greet-name').textContent = state.username;

  // Streak
  document.getElementById('streak-count').textContent = state.streak;

  // Level card
  document.getElementById('level-orb').textContent = state.level;
  document.getElementById('level-title').textContent = lvl.title;
  document.getElementById('level-sub-text').textContent = `Next: ${nextLvl.title}`;
  document.getElementById('current-xp').textContent = state.xp;
  document.getElementById('next-xp').textContent    = lvl.next;

  const pct = Math.min(100, Math.round(((state.xp - lvl.xp) / (lvl.next - lvl.xp)) * 100));
  document.getElementById('xp-bar').style.width  = pct + '%';
  document.getElementById('xp-pct').textContent  = pct + '%';

  // Stats
  document.getElementById('stat-xp').textContent = state.xp;
  document.getElementById('stat-tasks').textContent = state.tasksCompleted;
  document.getElementById('stat-streak').textContent = state.streak;
  const unlockedCount = state.achievementsData.filter(a => a.unlocked).length;
  document.getElementById('stat-badges').textContent = unlockedCount;

  document.getElementById('stat-xp-bar').style.width     = Math.min(100, state.xp / 50) + '%';
  document.getElementById('stat-tasks-bar').style.width   = Math.min(100, state.tasksCompleted * 5) + '%';
  document.getElementById('stat-streak-bar').style.width  = Math.min(100, state.streak * 14.3) + '%';
  document.getElementById('stat-badges-bar').style.width  = Math.min(100, unlockedCount / ACHIEVEMENTS.length * 100) + '%';

  renderMissionsPreview();
  renderMissionsGrid();
  renderAchievements();
  renderActivity();
  checkAchievements();
}

// ── MISSIONS PREVIEW ──
function renderMissionsPreview() {
  const container = document.getElementById('missions-preview');
  checkExpiredDeadlines();
  const active = state.missionsData.filter(m => !m.complete).slice(0, 3);
  container.innerHTML = active.map(m => {
    const deadlineText = m.deadline ? `<div style="font-size:0.75rem;color:var(--orange);margin-top:0.5rem">⏰ Due: ${formatDeadline(m.deadline)}</div>` : '';
    return `
    <div class="mission-card" onclick="switchTab(document.querySelector('[data-section=dash-missions]'),'dash-missions')">
      <div class="mission-top">
        <span class="mission-icon">${m.icon}</span>
        <span class="mission-xp">+${m.xp} XP</span>
      </div>
      <div class="mission-title">${m.title}</div>
      <div class="mission-desc">${m.desc}</div>
      <span class="mission-diff diff-${m.diff}">${m.diff.toUpperCase()}</span>
      ${deadlineText}
    </div>
  `;
  }).join('') || '<p style="color:var(--text-dim)">All missions complete! 🎉 New missions coming soon.</p>';
}

// ── MISSIONS GRID ──
let currentFilter = 'all';
function renderMissionsGrid(filter) {
  if (filter) currentFilter = filter;
  const container = document.getElementById('missions-grid');
  checkExpiredDeadlines();
  let missions = state.missionsData;
  if (currentFilter === 'active')   missions = missions.filter(m => !m.complete);
  if (currentFilter === 'complete') missions = missions.filter(m => m.complete);

  container.innerHTML = missions.map(m => {
    const deadlineText = m.deadline ? `<div style="font-size:0.75rem;color:var(--orange);margin-top:0.35rem">⏰ ${formatDeadline(m.deadline)}</div>` : '';
    return `
    <div class="mission-card ${m.complete ? 'complete' : ''}" data-id="${m.id}">
      ${m.complete ? '<div class="mission-complete-badge">✅</div>' : ''}
      <div class="mission-top">
        <span class="mission-icon">${m.icon}</span>
        <span class="mission-xp">+${m.xp} XP</span>
      </div>
      <div class="mission-title">${m.title}</div>
      <div class="mission-desc">${m.desc}</div>
      ${deadlineText}
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:0.75rem">
        <span class="mission-diff diff-${m.diff}">${m.diff.toUpperCase()}</span>
        ${!m.complete ? `<button class="complete-btn" style="font-size:0.7rem;padding:0.4rem 0.8rem" onclick="completeMission('${m.id}')">Complete</button>` : `<span style="color:var(--green);font-size:0.8rem;font-family:var(--font-mono)">DONE ✓</span>`}
      </div>
    </div>
  `;
  }).join('');
}

function filterMissions(filter, btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderMissionsGrid(filter);
}

function completeMission(id) {
  const mission = state.missionsData.find(m => m.id === id);
  if (!mission || mission.complete) return;
  mission.complete = true;
  addXP(mission.xp, `Mission Complete: ${mission.title}`);
  state.tasksCompleted++;
  saveState();
  renderMissionsGrid();
  renderMissionsPreview();
  checkAchievements();

  // Start rest timer based on difficulty
  const restTime = getRestTime(mission.diff);
  setTimeout(() => {
    rollEmojiDrop();
    startRestTimer(restTime);
  }, 600);
}

// ── ACHIEVEMENTS ──
function renderAchievements() {
  const container = document.getElementById('achievements-grid');
  const unlocked = state.achievementsData.filter(a => a.unlocked).length;
  document.getElementById('ach-unlocked').textContent = unlocked;
  document.getElementById('ach-total').textContent    = ACHIEVEMENTS.length;

  container.innerHTML = ACHIEVEMENTS.map(ach => {
    const userAch = state.achievementsData.find(a => a.id === ach.id);
    const isUnlocked = userAch && userAch.unlocked;
    return `
      <div class="ach-card ${isUnlocked ? 'unlocked' : 'locked'}">
        <span class="ach-icon">${ach.icon}</span>
        <div class="ach-name">${ach.name}</div>
        <div class="ach-desc">${ach.desc}</div>
        ${!isUnlocked ? '<div class="ach-locked-overlay">🔒</div>' : ''}
      </div>
    `;
  }).join('');
}

function checkAchievements() {
  const ctx = {
    ...state,
    hardCompleted: state.hardCompleted || false,
    sessionTasks:  sessionTaskCount,
  };

  ACHIEVEMENTS.forEach(ach => {
    const userAch = state.achievementsData.find(a => a.id === ach.id);
    if (userAch && !userAch.unlocked && ach.req(ctx)) {
      userAch.unlocked = true;
      showAchievementToast(ach);
      saveState();
      renderAchievements();
    }
  });
}

// ── ACTIVITY CHART ──
function renderActivity() {
  const container = document.getElementById('activity-chart');
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const maxVal = Math.max(...state.weeklyActivity, 1);
  container.innerHTML = state.weeklyActivity.map((val, i) => `
    <div class="activity-bar-wrap">
      <div class="activity-bar" style="height:${Math.max(4, (val/maxVal)*80)}px"></div>
      <div class="activity-day">${days[i]}</div>
    </div>
  `).join('');
}

// ── TAB SWITCHING ──
function switchTab(btn, sectionId) {
  // Remove active from all nav items
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  // Hide all tabs
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.getElementById(sectionId).classList.add('active');

  // Close mobile menu if open
  const sidebar = document.getElementById('sidebar');
  if (sidebar && sidebar.classList.contains('mobile-open')) {
    toggleMobileMenu();
  }

  // Refresh content
  refreshDashboard();
  if (sectionId === 'dash-friends') renderFriendsTab();
  if (sectionId === 'dash-emojis')  renderEmojiTab();
  if (sectionId === 'dash-schedule') renderScheduleTab();
}

// ══════════════════════════════════════════
// TASK GENERATION
// ══════════════════════════════════════════
let sessionTaskCount = 0;
let currentTaskXP    = 0;
let currentTaskDiff  = 'medium';

function generateTask() {
  const topic = document.getElementById('topic-input').value.trim() || 'General Study';
  const diff  = document.getElementById('difficulty-select').value;
  currentTaskDiff = diff;

  const btn = document.querySelector('.gen-btn');
  btn.disabled = true;
  document.getElementById('gen-btn-text').textContent = '⚡ Generating...';

  // Simulate AI processing delay
  setTimeout(() => {
    const task = getTask(topic, diff);
    currentTaskXP = task.xp;
    state.currentTask = task;

    // Add deadline to task (random 1-7 days from now)
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + Math.floor(Math.random() * 7) + 1);
    deadline.setHours(23, 59, 0, 0);
    state.currentTask.deadline = deadline.toISOString();

    document.getElementById('task-type-badge').textContent = task.type;
    document.getElementById('task-xp-badge').textContent   = `+${task.xp} XP`;
    document.getElementById('task-question').textContent   = task.q;
    document.getElementById('task-hint-text').textContent  = task.hint;

    // Display deadline
    const deadlineDisplay = document.getElementById('task-deadline-display');
    const deadlineText = document.getElementById('task-deadline-text');
    deadlineText.textContent = formatDeadline(state.currentTask.deadline);
    deadlineDisplay.style.display = 'block';

    const card = document.getElementById('task-card');
    card.classList.remove('hidden');
    card.style.animation = 'none';
    setTimeout(() => card.style.animation = '', 10);

    btn.disabled = false;
    document.getElementById('gen-btn-text').textContent = 'Generate Mission';
  }, 900);
}

function completeTask() {
  if (!state.currentTask) return;

  const xpEarned = currentTaskXP;
  state.tasksCompleted++;
  sessionTaskCount++;

  if (currentTaskDiff === 'hard') state.hardCompleted = true;

  // Update weekly activity (today = current day of week)
  const dayIdx = (new Date().getDay() + 6) % 7; // Mon=0
  state.weeklyActivity[dayIdx] = (state.weeklyActivity[dayIdx] || 0) + 1;

  addXP(xpEarned, 'Task Complete!');
  saveState();

  // Show AI feedback
  showAIFeedback();

  document.getElementById('task-card').classList.add('hidden');
  state.currentTask = null;
  checkAchievements();

  // ★ Roll emoji drop after task complete
  setTimeout(() => {
    rollEmojiDrop();
    // Start rest timer based on difficulty
    const restTime = getRestTime(currentTaskDiff);
    startRestTimer(restTime);
  }, 600);
}

function skipTask() {
  document.getElementById('task-card').classList.add('hidden');
  state.currentTask = null;
}

function showAIFeedback() {
  // Add feedback to AI chat tab
  const feedback = getAIFeedback();
  state.chatHistory.push({ role:'assistant', text: `**Task Feedback:**\n\n${feedback}` });
}

// ══════════════════════════════════════════
// XP & LEVELING
// ══════════════════════════════════════════
function addXP(amount, message) {
  const prevLevel = getCurrentLevel().level;
  // Apply double XP token if active
  if (state.doubleXpActive && amount > 0) {
    amount = amount * 2;
    state.doubleXpActive = false;
    message = '✌️ DOUBLE XP! ' + message;
  }
  state.xp += amount;
  const newLevel = getCurrentLevel().level;

  showXPPopup(amount, message);
  refreshDashboard();
  saveState();

  // Check level up
  if (newLevel > prevLevel) {
    setTimeout(() => showLevelUp(newLevel), 800);
  }
}

function showXPPopup(amount, message) {
  const popup = document.getElementById('xp-popup');
  document.getElementById('xp-popup-val').textContent = `+${amount} XP`;
  document.getElementById('xp-popup-msg').textContent = message;

  popup.classList.remove('hidden');
  popup.style.animation = 'none';
  setTimeout(() => {
    popup.style.animation = '';
    popup.style.animation = 'xp-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)';
  }, 10);

  setTimeout(() => popup.classList.add('hidden'), 3000);
}

function showLevelUp(newLevel) {
  const lvl = LEVELS.find(l => l.level === newLevel);
  const modal = document.getElementById('levelup-modal');
  document.getElementById('levelup-num').textContent   = `Level ${newLevel}`;
  document.getElementById('levelup-rank').textContent  = lvl ? lvl.title : 'Scholar';

  modal.classList.remove('hidden');
  spawnLevelParticles();
}

function closeLevelUp() {
  document.getElementById('levelup-modal').classList.add('hidden');
}

function spawnLevelParticles() {
  const container = document.getElementById('levelup-particles');
  container.innerHTML = '';
  const colors = ['#00f5ff','#b84fff','#00ff88','#ff8c00','#fff'];
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('div');
    p.className = 'lvl-particle';
    const angle = (i / 40) * 360 + Math.random() * 20;
    const dist  = 80 + Math.random() * 120;
    const tx = Math.cos(angle * Math.PI/180) * dist;
    const ty = Math.sin(angle * Math.PI/180) * dist;
    p.style.cssText = `
      left: 50%; top: 50%;
      background: ${colors[Math.floor(Math.random()*colors.length)]};
      width: ${Math.random()*4+2}px;
      height: ${Math.random()*4+2}px;
      --tx: translateX(${tx}px);
      --ty: translateY(${ty}px);
      animation: lvl-burst ${0.6 + Math.random()*0.6}s ease ${Math.random()*0.3}s forwards;
    `;
    container.appendChild(p);
  }
}

function showAchievementToast(ach) {
  const toast = document.getElementById('ach-toast');
  document.getElementById('ach-toast-icon').textContent = ach.icon;
  document.getElementById('ach-toast-name').textContent = ach.name;

  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 4000);
}

// ══════════════════════════════════════════
// AI CHAT
// ══════════════════════════════════════════
function sendAIMessage() {
  const input   = document.getElementById('ai-chat-input');
  const message = input.value.trim();
  if (!message) return;

  input.value = '';
  appendMessage('user', message);

  // Show typing indicator
  const typingId = 'typing-' + Date.now();
  appendTyping(typingId);

  // Simulate AI thinking time (500ms–1.5s)
  const delay = 500 + Math.random() * 1000;
  setTimeout(() => {
    removeTyping(typingId);
    const response = getAIResponse(message);
    appendMessage('assistant', response);
  }, delay);
}

function quickPrompt(text) {
  document.getElementById('ai-chat-input').value = text;
  sendAIMessage();
}

function appendMessage(role, text) {
  const container = document.getElementById('ai-messages');
  const div = document.createElement('div');
  div.className = `ai-msg ${role}`;
  div.innerHTML = `
    <div class="ai-avatar-msg">${role === 'assistant' ? '🤖' : state.username.charAt(0).toUpperCase()}</div>
    <div class="msg-bubble">${formatAIText(text)}</div>
  `;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function appendTyping(id) {
  const container = document.getElementById('ai-messages');
  const div = document.createElement('div');
  div.className = 'ai-msg assistant typing-indicator';
  div.id = id;
  div.innerHTML = `
    <div class="ai-avatar-msg">🤖</div>
    <div class="msg-bubble">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>
  `;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}
function removeTyping(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function formatAIText(text) {
  // Lightweight markdown-like formatting
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

// ══════════════════════════════════════════
// EMOJI DROP SYSTEM
// ══════════════════════════════════════════

/*
  EMOJI RARITY TABLE:
  Each emoji has a weight. Roll is weighted random.
  Rarity tiers: common > uncommon > rare > epic > legendary

  Bonuses you can redeem:
  💩 ×10  → Skip 1 homework
  ⭐ ×5   → +200 XP bonus
  🍀 ×3   → Double XP on next task
  🎲 ×7   → Choose your own task difficulty bonus
  💎 ×1   → Unlock "Diamond" title for 24h
  🌈 ×15  → Extended deadline pass (tell your group)
*/

const EMOJI_TABLE = [
  // id, emoji, name, rarity, weight, rarityClass
  { id:'poop',     emoji:'💩', name:'Poop',       rarity:'Common',    weight:35, rc:'common'   },
  { id:'star',     emoji:'⭐', name:'Gold Star',   rarity:'Common',    weight:25, rc:'common'   },
  { id:'fire',     emoji:'🔥', name:'Fire',        rarity:'Uncommon',  weight:15, rc:'uncommon' },
  { id:'clover',   emoji:'🍀', name:'Lucky Clover',rarity:'Uncommon',  weight:12, rc:'uncommon' },
  { id:'brain',    emoji:'🧠', name:'Big Brain',   rarity:'Rare',      weight:7,  rc:'rare'     },
  { id:'dice',     emoji:'🎲', name:'Lucky Dice',  rarity:'Rare',      weight:4,  rc:'rare'     },
  { id:'crown',    emoji:'👑', name:'Crown',       rarity:'Epic',      weight:1.5,rc:'epic'     },
  { id:'diamond',  emoji:'💎', name:'Diamond',     rarity:'Legendary', weight:0.5,rc:'legendary'},
];

const TOTAL_WEIGHT = EMOJI_TABLE.reduce((s, e) => s + e.weight, 0);

function rollEmoji() {
  // If lucky roll active, boost epic/legendary weight 3×
  let table = EMOJI_TABLE;
  if (state.luckyRollActive) {
    state.luckyRollActive = false;
    saveState();
    table = EMOJI_TABLE.map(e =>
      (e.rc === 'epic' || e.rc === 'legendary') ? {...e, weight: e.weight * 3} : e
    );
  }
  const total = table.reduce((s, e) => s + e.weight, 0);
  let rand = Math.random() * total;
  for (const e of table) {
    rand -= e.weight;
    if (rand <= 0) return e;
  }
  return table[0];
}

function rollEmojiDrop() {
  const dropped = rollEmoji();

  // Add to inventory
  if (!state.emojiInventory[dropped.id]) state.emojiInventory[dropped.id] = 0;
  state.emojiInventory[dropped.id]++;
  saveState();

  const rarityLabels = { common:'COMMON DROP', uncommon:'UNCOMMON DROP!', rare:'RARE DROP! ✨', epic:'EPIC DROP! 🔥', legendary:'LEGENDARY!! 👑' };
  const glowClasses  = { common:'', uncommon:'glow-uncommon', rare:'glow-rare', epic:'glow-epic', legendary:'glow-legendary' };
  const rlClasses    = { common:'', uncommon:'rl-uncommon', rare:'rl-rare', epic:'rl-epic', legendary:'rl-legendary' };

  // Reset emoji animation by cloning the node
  const emojiEl = document.getElementById('drop-emoji-big');
  const clone = emojiEl.cloneNode(true);
  clone.textContent = dropped.emoji;
  emojiEl.parentNode.replaceChild(clone, emojiEl);

  document.getElementById('drop-rarity-label').textContent = rarityLabels[dropped.rc] || 'DROP!';
  document.getElementById('drop-rarity-label').className   = 'drop-rarity-label ' + (rlClasses[dropped.rc] || '');
  document.getElementById('drop-emoji-name').textContent   = dropped.name;
  document.getElementById('drop-emoji-count').textContent  = `У тебя теперь: ${state.emojiInventory[dropped.id]} ${dropped.emoji}`;

  const glow = document.querySelector('.drop-glow');
  glow.className = 'drop-glow ' + (glowClasses[dropped.rc] || '');

  // Reset card animation too
  const card = document.getElementById('emoji-drop-card');
  card.style.animation = 'none';
  void card.offsetWidth; // force reflow
  card.style.animation = '';

  const overlay = document.getElementById('emoji-drop-overlay');
  overlay.classList.remove('hidden');
}

function closeDrop() {
  document.getElementById('emoji-drop-overlay').classList.add('hidden');
  renderEmojiTab();
}

// ── EMOJI TAB RENDER ──
const REDEEM_SHOP = [
  {
    id:'skip_hw',   cost:'💩×10', costEmoji:'poop', costCount:10,
    title:'Homework Skip Pass',
    desc:'Skip one homework assignment guilt-free. Show this screen to your study group as proof!',
    icon:'📵',
  },
  {
    id:'xp_bomb',   cost:'⭐×5', costEmoji:'star', costCount:5,
    title:'XP Bomb',
    desc:'Instantly earn +200 bonus XP. Applied immediately to your account!',
    icon:'💥',
  },
  {
    id:'double_xp',  cost:'🍀×3', costEmoji:'clover', costCount:3,
    title:'Double XP Token',
    desc:'Your next completed task earns double XP. Token activates automatically!',
    icon:'✌️',
  },
  {
    id:'lucky_roll', cost:'🎲×7', costEmoji:'dice', costCount:7,
    title:'Legendary Roll Boost',
    desc:'Next emoji drop has 3× higher chance of Epic or Legendary rarity. Limited time!',
    icon:'🎰',
  },
  {
    id:'deadline',   cost:'🔥×5', costEmoji:'fire', costCount:5,
    title:'Deadline Extension',
    desc:'Earn a 24-hour extension on any self-imposed study deadline. Tell your group!',
    icon:'⏰',
  },
  {
    id:'diamond_title', cost:'💎×1', costEmoji:'diamond', costCount:1,
    title:'Diamond Scholar Title',
    desc:'Unlock the legendary "💎 Diamond Scholar" title badge. Flex on the leaderboard!',
    icon:'💎',
  },
];

function renderEmojiTab() {
  // Inventory
  const inv = document.getElementById('emoji-inventory');
  const entries = EMOJI_TABLE.filter(e => state.emojiInventory[e.id] > 0);
  let total = 0;
  Object.values(state.emojiInventory).forEach(v => total += v);
  document.getElementById('emoji-total-count').textContent = total;

  if (entries.length === 0) {
    inv.innerHTML = '<div class="emoji-empty-state">No emojis yet — complete tasks to earn drops! 🎲</div>';
  } else {
    inv.innerHTML = entries.map(e => `
      <div class="emoji-slot" title="${e.name} (${e.rarity})">
        <div class="emoji-bubble">
          ${e.emoji}
          <div class="emoji-count-badge">${state.emojiInventory[e.id]}</div>
        </div>
        <div class="emoji-slot-name">${e.name}</div>
        <div class="emoji-rarity-dot rarity-${e.rc}"></div>
      </div>
    `).join('');
  }

  // Redeem shop
  const shop = document.getElementById('redeem-grid');
  shop.innerHTML = REDEEM_SHOP.map(r => {
    const have = state.emojiInventory[r.costEmoji] || 0;
    const canAfford = have >= r.costCount;
    const used = state.redeemedRewards.includes(r.id) && r.id !== 'xp_bomb' && r.id !== 'double_xp' && r.id !== 'lucky_roll';
    return `
      <div class="redeem-card ${canAfford && !used ? 'can-afford' : ''} ${used ? 'used' : ''}">
        ${used ? '<div class="redeem-used-stamp">USED ✓</div>' : ''}
        <div class="redeem-top">
          <span style="font-size:1.5rem">${r.icon}</span>
          <span class="redeem-emoji-cost">${r.cost}</span>
        </div>
        <div class="redeem-title">${r.title}</div>
        <div class="redeem-desc">${r.desc}</div>
        <button
          class="redeem-btn ${used ? 'used-btn' : canAfford ? 'active-btn' : 'disabled-btn'}"
          onclick="${!used && canAfford ? `redeemReward('${r.id}')` : ''}"
        >${used ? 'Redeemed ✓' : canAfford ? '🛒 Redeem' : `Need ${r.costCount - have} more`}</button>
      </div>
    `;
  }).join('');

  // Drop rates
  const dr = document.getElementById('drop-rates-list');
  const rarityColors = { common:'color:var(--text-dim);background:rgba(255,255,255,0.05);border:1px solid var(--glass-border)', uncommon:'color:var(--green);background:var(--green-dim);border:1px solid rgba(0,255,136,0.2)', rare:'color:#4fc3f7;background:rgba(79,195,247,0.1);border:1px solid rgba(79,195,247,0.2)', epic:'color:var(--violet);background:var(--violet-dim);border:1px solid rgba(184,79,255,0.2)', legendary:'color:#ffd700;background:rgba(255,215,0,0.1);border:1px solid rgba(255,215,0,0.3)' };
  dr.innerHTML = EMOJI_TABLE.map(e => {
    const pct = ((e.weight / TOTAL_WEIGHT) * 100).toFixed(1);
    return `
      <div class="dr-row">
        <div class="dr-emoji">${e.emoji}</div>
        <div class="dr-name">${e.name}</div>
        <span class="dr-rarity" style="${rarityColors[e.rc]}">${e.rarity}</span>
        <div class="dr-chance">${pct}%</div>
      </div>
    `;
  }).join('');
}

function redeemReward(id) {
  const reward = REDEEM_SHOP.find(r => r.id === id);
  if (!reward) return;
  const have = state.emojiInventory[reward.costEmoji] || 0;
  if (have < reward.costCount) return;

  // Deduct emojis
  state.emojiInventory[reward.costEmoji] -= reward.costCount;

  // Apply effect
  if (id === 'xp_bomb') {
    addXP(200, '💥 XP Bomb!');
  } else if (id === 'double_xp') {
    state.doubleXpActive = true;
    showXPPopup(0, '✌️ Double XP active for next task!');
    document.getElementById('xp-popup-val').textContent = '×2 XP';
  } else if (id === 'lucky_roll') {
    state.luckyRollActive = true;
    showXPPopup(0, '🎰 Legendary Roll Boost active!');
    document.getElementById('xp-popup-val').textContent = '3× LUCK';
  } else if (id === 'diamond_title') {
    state.diamondTitle = true;
  }

  // Mark as redeemed (for one-time rewards)
  const oneTime = ['skip_hw','deadline','diamond_title'];
  if (oneTime.includes(id)) {
    state.redeemedRewards.push(id);
  }

  saveState();
  renderEmojiTab();
}

// ══════════════════════════════════════════
// FRIENDS LEADERBOARD SYSTEM
// ══════════════════════════════════════════

// Fake pre-seeded friends for demo
const DEMO_FRIENDS = [
  { name:'Aisha K.',   xp: 1420, color:'#ff6b6b' },
  { name:'DevBot9000', xp:  980, color:'#4fc3f7'  },
  { name:'Max Turbo',  xp:  750, color:'#ffd700'  },
  { name:'Luna.exe',   xp:  310, color:'#b84fff'  },
];

function initFriends() {
  if (!state.friends || state.friends.length === 0) {
    state.friends = JSON.parse(JSON.stringify(DEMO_FRIENDS));
  }
  if (!state.inviteCode) {
    state.inviteCode = 'SQ-' + Math.random().toString(36).substr(2, 6).toUpperCase();
  }
}

function renderFriendsTab() {
  initFriends();

  // Build combined leaderboard (you + friends)
  const me = { name: state.username + ' (You)', xp: state.xp, color: '#00f5ff', isMe: true };
  const all = [me, ...state.friends].sort((a, b) => b.xp - a.xp);
  const maxXP = Math.max(...all.map(p => p.xp), 1);

  const rankMedals = ['🥇','🥈','🥉'];
  const rankClasses = ['gold','silver','bronze'];

  const container = document.getElementById('leaderboard-list');
  container.innerHTML = all.map((p, i) => {
    const rank    = i + 1;
    const rankDisp = rank <= 3 ? rankMedals[i] : `#${rank}`;
    const rankCls  = rank <= 3 ? rankClasses[i] : 'other';
    const lvl = LEVELS.slice().reverse().find(l => p.xp >= l.xp) || LEVELS[0];
    const barW = Math.round((p.xp / maxXP) * 100);

    return `
      <div class="lb-row ${p.isMe ? 'is-me' : ''}">
        <div class="lb-rank ${rankCls}">${rankDisp}</div>
        <div class="lb-avatar" style="background:linear-gradient(135deg,${p.color},${p.color}88)">${p.name.charAt(0).toUpperCase()}</div>
        <div class="lb-info">
          <div class="lb-name">${p.name}</div>
          <div class="lb-level">${lvl.title}</div>
          <div class="lb-bar-wrap"><div class="lb-bar" style="width:${barW}%"></div></div>
        </div>
        <div class="lb-xp-section">
          <div class="lb-xp-val">${p.xp.toLocaleString()}</div>
          <div class="lb-xp-label">XP</div>
        </div>
        ${!p.isMe ? `<button class="lb-delete-btn" onclick="removeFriend('${p.name}')" title="Remove">✕</button>` : ''}
      </div>
    `;
  }).join('');

  // Invite code
  document.getElementById('invite-code-box').textContent = state.inviteCode;
}

function openAddFriend() {
  document.getElementById('add-friend-panel').classList.remove('hidden');
}
function closeAddFriend() {
  document.getElementById('add-friend-panel').classList.add('hidden');
  document.getElementById('friend-name-input').value = '';
  document.getElementById('friend-xp-input').value   = '';
}

function addFriend() {
  const nameEl = document.getElementById('friend-name-input');
  const xpEl   = document.getElementById('friend-xp-input');
  const name   = nameEl.value.trim();
  const xp     = parseInt(xpEl.value) || 0;
  if (!name) { nameEl.focus(); return; }

  const colors = ['#ff6b6b','#4fc3f7','#ffd700','#b84fff','#00ff88','#ff8c00','#ff3366'];
  const color  = colors[Math.floor(Math.random() * colors.length)];

  state.friends.push({ name, xp, color });
  saveState();
  closeAddFriend();
  renderFriendsTab();
}

function removeFriend(name) {
  state.friends = state.friends.filter(f => f.name !== name);
  saveState();
  renderFriendsTab();
}

function copyInviteCode() {
  initFriends();
  navigator.clipboard.writeText(state.inviteCode).catch(() => {});
  const box = document.getElementById('invite-code-box');
  const orig = box.textContent;
  box.textContent = 'Copied! ✓';
  setTimeout(() => box.textContent = orig, 1500);
}

// ══════════════════════════════════════════
// SCHEDULE SYSTEM
// ══════════════════════════════════════════

function renderScheduleTab() {
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const container = document.getElementById('schedule-grid');

  container.innerHTML = days.map((day, idx) => {
    const classes = (state.schedule || []).filter(c => c.day === idx);
    const classesHTML = classes.length > 0
      ? classes.sort((a, b) => a.time.localeCompare(b.time)).map(c => `
          <div class="schedule-class-item">
            <button class="schedule-delete-btn" onclick="deleteClass('${c.id}')">✕</button>
            <div class="schedule-class-time">${c.time}</div>
            <div class="schedule-class-name">${c.name}</div>
            ${c.room ? `<div class="schedule-class-room">📍 ${c.room}</div>` : ''}
          </div>
        `).join('')
      : '<div class="schedule-empty">No classes scheduled</div>';

    return `
      <div class="schedule-day-card">
        <div class="schedule-day-title">${day}</div>
        <div class="schedule-class-list">${classesHTML}</div>
      </div>
    `;
  }).join('');
}

function openAddClass() {
  document.getElementById('add-class-panel').classList.remove('hidden');
}

function closeAddClass() {
  document.getElementById('add-class-panel').classList.add('hidden');
  document.getElementById('class-name-input').value = '';
  document.getElementById('class-time-input').value = '';
  document.getElementById('class-room-input').value = '';
}

function addClass() {
  const name = document.getElementById('class-name-input').value.trim();
  const day = parseInt(document.getElementById('class-day-select').value);
  const time = document.getElementById('class-time-input').value;
  const room = document.getElementById('class-room-input').value.trim();

  if (!name || !time) {
    alert('Please enter class name and time');
    return;
  }

  if (!state.schedule) state.schedule = [];

  state.schedule.push({
    id: 'class-' + Date.now(),
    name,
    day,
    time,
    room
  });

  saveState();
  closeAddClass();
  renderScheduleTab();
}

function deleteClass(id) {
  state.schedule = state.schedule.filter(c => c.id !== id);
  saveState();
  renderScheduleTab();
}

// ══════════════════════════════════════════
// DEADLINE SYSTEM
// ══════════════════════════════════════════

function formatDeadline(deadlineISO) {
  const deadline = new Date(deadlineISO);
  const now = new Date();
  const diff = deadline - now;

  if (diff < 0) return 'Expired';

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h left`;

  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${minutes}m left`;
}

function checkExpiredDeadlines() {
  const now = new Date();
  let changed = false;

  state.missionsData = state.missionsData.filter(m => {
    if (m.deadline && !m.complete) {
      const deadline = new Date(m.deadline);
      if (now > deadline) {
        changed = true;
        return false; // Remove expired mission
      }
    }
    return true;
  });

  if (changed) {
    saveState();
  }
}

// ══════════════════════════════════════════
// REST TIMER SYSTEM
// ══════════════════════════════════════════

let restTimerInterval = null;

function getRestTime(difficulty) {
  // Rest time in seconds based on difficulty
  switch(difficulty) {
    case 'easy': return 3 * 60; // 3 minutes
    case 'medium': return 5 * 60; // 5 minutes
    case 'hard': return 10 * 60; // 10 minutes
    default: return 5 * 60;
  }
}

function startRestTimer(seconds) {
  const modal = document.getElementById('rest-modal');
  const timerEl = document.getElementById('rest-timer');

  let remaining = seconds;

  function updateTimer() {
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    timerEl.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;

    if (remaining <= 0) {
      clearInterval(restTimerInterval);
      modal.classList.add('hidden');
      return;
    }

    remaining--;
  }

  updateTimer();
  modal.classList.remove('hidden');

  if (restTimerInterval) clearInterval(restTimerInterval);
  restTimerInterval = setInterval(updateTimer, 1000);
}

function skipRest() {
  if (restTimerInterval) clearInterval(restTimerInterval);
  document.getElementById('rest-modal').classList.add('hidden');
}

// ══════════════════════════════════════════
// MOBILE MENU
// ══════════════════════════════════════════
function toggleMobileMenu() {
  const sidebar = document.getElementById('sidebar');
  const toggle = document.getElementById('mobile-menu-toggle');
  const overlay = document.getElementById('mobile-menu-overlay');

  sidebar.classList.toggle('mobile-open');
  toggle.classList.toggle('active');

  if (sidebar.classList.contains('mobile-open')) {
    overlay.classList.add('active');
  } else {
    overlay.classList.remove('active');
  }
}

// ══════════════════════════════════════════
// INIT
// ══════════════════════════════════════════
window.addEventListener('DOMContentLoaded', () => {
  initParticles();

  // Check expired deadlines on load
  checkExpiredDeadlines();

  // If returning user, pre-fill name
  if (state.username && state.username !== 'Scholar') {
    document.getElementById('username-input').value = state.username;
  }

  // Keyboard: Enter to start
  document.getElementById('username-input').addEventListener('keypress', e => {
    if (e.key === 'Enter') startJourney();
  });

  // Check deadlines every minute
  setInterval(() => {
    if (document.getElementById('dashboard').classList.contains('active')) {
      checkExpiredDeadlines();
      renderMissionsPreview();
      renderMissionsGrid();
    }
  }, 60000);
});
