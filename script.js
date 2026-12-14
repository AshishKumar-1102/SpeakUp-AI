// 1. Find HTML elements and load progress saved in this browser.
const firebaseAuth = window.speakUpFirebaseAuth;
const usesFirebaseAuth = firebaseAuth.configured;
const app = document.querySelector("#app");
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const accountsKey = "speakup-accounts-v1";
const userKey = "speakup-user-v1";
let currentUser = usesFirebaseAuth ? null : localStorage.getItem(userKey);
let authMode = "login";
let state = { sessions: [], plan: null };
let firebaseStateOwner = null;
let firebaseStateLoad = null;
if (!usesFirebaseAuth && currentUser && !readAccounts()[currentUser]) {
  currentUser = null;
  localStorage.removeItem(userKey);
}
if (!usesFirebaseAuth && currentUser) loadUserState(currentUser);
let route = "dashboard",
  round = "HR",
  topicIndex = 0,
  showDemo = false,
  recognition = null,
  selectedInterviewSkills = [],
  generatedInterviewQuestions = [],
  customSkillDraft = "",
  questionGenerationStatus = "",
  questionGenerationError = false,
  isGeneratingInterviewQuestions = false;
const topics = [
  "Introduce yourself in under one minute.",
  "Describe a project you are proud of.",
  "What does success mean to you?",
  "Tell us about a challenge you overcame.",
  "Explain your favourite technology to a beginner.",
];
const interviewRounds = ["HR", "Internship", "Technical"];
const interviewSkillOptions = {
  HR: [
    "Communication",
    "Teamwork",
    "Leadership",
    "Problem solving",
    "Adaptability",
    "Time management",
    "Conflict resolution",
    "Initiative",
  ],
  Internship: [
    "Project experience",
    "Communication",
    "Teamwork",
    "Problem solving",
    "Learning agility",
    "Time management",
    "Adaptability",
    "Initiative",
  ],
  Technical: [
    "JavaScript",
    "Python",
    "Java",
    "C++",
    "SQL",
    "React",
    "Node.js",
    "HTML/CSS",
    "Data structures & algorithms",
    "APIs",
  ],
};
const mic =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>';
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("#toast").style.display = "none"), 3500);
}
function readAccounts() {
  try {
    const accounts = JSON.parse(localStorage.getItem(accountsKey) || "{}");
    return accounts && typeof accounts === "object" && !Array.isArray(accounts)
      ? accounts
      : {};
  } catch {
    toast("Saved account data could not be read. Clear this site's browser storage and try again.");
    return {};
  }
}
function loadUserState(email) {
  try {
    const key = `speakup-v1:${email}`;
    let raw = localStorage.getItem(key);
    if (!raw) {
      raw = localStorage.getItem("speakup-v1");
      if (raw) {
        localStorage.setItem(key, raw);
        localStorage.removeItem("speakup-v1");
      }
    }
    const saved = JSON.parse(raw || "null");
    state =
      saved && Array.isArray(saved.sessions)
        ? { sessions: saved.sessions, plan: saved.plan || null }
        : { sessions: [], plan: null };
  } catch {
    state = { sessions: [], plan: null };
    toast("Saved progress could not be read. New progress can still be saved.");
  }
}
async function setSignedIn(userOrEmail) {
  const userId = usesFirebaseAuth ? userOrEmail?.uid : userOrEmail;
  if (!userId) throw new Error("The account did not provide a user ID.");
  currentUser = usesFirebaseAuth ? userId : userId.toLowerCase();
  if (usesFirebaseAuth && firebaseStateOwner !== currentUser) {
    let pending = firebaseStateLoad;
    if (!pending || pending.uid !== currentUser) {
      pending = {
        uid: currentUser,
        promise: firebaseAuth.loadProgress(currentUser),
      };
      firebaseStateLoad = pending;
    }
    try {
      const loaded = await pending.promise;
      if (currentUser === pending.uid) {
        state = loaded;
        firebaseStateOwner = pending.uid;
      }
    } catch (failure) {
      if (currentUser === pending.uid) {
        state = { sessions: [], plan: null };
        toast(firebaseDataErrorMessage(failure));
      }
    } finally {
      if (firebaseStateLoad === pending) firebaseStateLoad = null;
    }
  } else if (!usesFirebaseAuth) {
    localStorage.setItem(userKey, currentUser);
    loadUserState(currentUser);
  }
  history.replaceState(null, "", "#dashboard");
  render();
}
function authErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use":
      "An account with this email already exists. Sign in instead.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-credential":
      "Email or password is incorrect. Use “Forgot password?” to reset it.",
    "auth/wrong-password":
      "Email or password is incorrect. Use “Forgot password?” to reset it.",
    "auth/user-not-found":
      "Email or password is incorrect. Check your details or create an account.",
    "auth/weak-password": "Choose a password with at least 8 characters.",
    "auth/too-many-requests":
      "Too many attempts. Wait a little while and try again.",
    "auth/popup-closed-by-user": "Google sign-in was cancelled.",
    "auth/popup-blocked": "Allow pop-ups for this site and try Google sign-in again.",
    "auth/operation-not-allowed":
      "This sign-in method is not enabled in Firebase Authentication yet.",
    "auth/unauthorized-domain":
      "Add this site’s domain to Firebase Authentication’s authorized domains.",
    "auth/network-request-failed":
      "Could not reach Firebase. Check your internet connection and try again.",
    "auth/operation-not-supported-in-this-environment":
      "Firebase sign-in needs an HTTP or HTTPS page. Start Live Server in VS Code and open its localhost address instead of opening index.html directly.",
  };
  return messages[error?.code] || error?.message || "Authentication failed. Please try again.";
}
function firebaseDataErrorMessage(error) {
  if (error?.code === "permission-denied")
    return "Firestore denied access. Check that the project's Firestore rules are deployed.";
  if (error?.code === "unavailable" || error?.code === "auth/network-request-failed")
    return "Could not sync with Firebase. Check your internet connection and try again.";
  return `Could not sync your progress with Firebase. ${error?.message || "Please try again."}`;
}
function passwordHash(password, salt) {
  const bytes = Uint8Array.from(atob(salt), (character) =>
    character.charCodeAt(0),
  );
  return crypto.subtle
    .importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
      "deriveBits",
    ])
    .then((key) =>
      crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: bytes, iterations: 120000, hash: "SHA-256" },
        key,
        256,
      ),
    )
    .then((bits) =>
      btoa(String.fromCharCode(...new Uint8Array(bits))),
    );
}
function authPage() {
  const signup = authMode === "signup";
  const emailForm = `<form id="auth-form"><label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" autocomplete="${signup ? "new-password" : "current-password"}" minlength="${signup ? "8" : "1"}" required placeholder="${signup ? "At least 8 characters" : "Your password"}">${signup ? '<label for="auth-confirm">Confirm password</label><input id="auth-confirm" name="confirm" type="password" autocomplete="new-password" minlength="8" required placeholder="Enter your password again">' : '<button class="text-button forgot-password" id="forgot-password" type="button">Forgot password?</button>'}<button class="primary wide" type="submit">${signup ? "Create account" : "Sign in"}</button></form>`;
  return `<section class="auth-page">
    <div class="auth-art">
      <span class="pill">✧ &nbsp; Your space to grow</span>
      <h1>Find your voice.<br><em>One step at a time.</em></h1>
      <p>Sign in to keep your speaking practice and growth plan together ${usesFirebaseAuth ? "across your devices." : "on this device."}</p>
      <div class="auth-art-note">A little practice. A clearer answer. A more confident you.</div>
    </div>
    <div class="card auth-card">
      <div class="eyebrow">${signup ? "GET STARTED" : "WELCOME BACK"}</div>
      <h2>${signup ? "Create your account" : "Sign in to SpeakUp"}</h2>
      <p>${signup ? "Start building confidence, one conversation at a time." : "Pick up where your practice left off."}</p>
      <button class="secondary wide google-button" id="google-signin" type="button"><svg class="google-logo" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.73 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.14-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6c4.51-4.18 7.07-10.34 7.07-17.65z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.12.77-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.86.92 7.49 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.13 1.43-4.87 2.28-8.18 2.28-6.27 0-11.58-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>${signup ? "Sign Up with Google" : "Log In with Google"}</button>
      <div class="auth-divider"><span>or continue with email</span></div>
      ${emailForm}
      <p class="auth-error" id="auth-error" role="alert"></p>
      <p class="auth-switch">${signup ? "Already have an account?" : "New to SpeakUp?"} <a href="#${signup ? "login" : "signup"}">${signup ? "Sign in" : "Create an account"}</a></p>
      <p class="auth-demo-note">${usesFirebaseAuth ? "Firebase handles sign-in and syncs practice progress across devices." : "Demo mode: accounts stay in this browser. Firebase is needed for Google sign-in and password reset."}</p>
    </div>
  </section>`;
}
function authLandingPage() {
  return `<section class="auth-page auth-landing">
    <div class="auth-art">
      <span class="pill">✧ &nbsp; Your space to grow</span>
      <h1>Find your voice.<br><em>One step at a time.</em></h1>
      <p>Practise speaking, prepare for interviews, and build confidence — one answer at a time.</p>
      <div class="auth-art-note">A little practice. A clearer answer. A more confident you.</div>
    </div>
    <div class="auth-hero-art">
      <img src="hero.png" alt="A college student practising speaking, with a notebook and campus in the background">
    </div>
  </section>`;
}
async function save() {
  if (usesFirebaseAuth) {
    await firebaseAuth.savePlan(currentUser, state.plan);
    return true;
  }
  try {
    localStorage.setItem(`speakup-v1:${currentUser}`, JSON.stringify(state));
    return true;
  } catch {
    toast("Storage is unavailable. Progress is saved only for this session.");
    return false;
  }
}
function intro(label, title, description) {
  return `<div class="intro"><div class="eyebrow">${label}</div><h1>${title}</h1><p>${description}</p></div>`;
}
// 2. Each function below builds one page of the website.
function dashboard() {
  return `<section class="hero"><div class="hero-copy"><span class="pill">✧ &nbsp; Your college communication coach</span><h1>Find your voice.<br><em>Speak with<br>confidence.</em></h1><p>A little practice. A clearer answer. A more confident you. Build your communication skills — from your first introduction to your final-round interview.</p><div class="hero-actions"><a class="button" href="#speaking">Start speaking <span aria-hidden="true">✧</span></a><a class="secondary" href="#interview">Try a mock interview</a></div><div class="hero-stats"><div><strong>4</strong><span>practice dimensions</span></div><div><strong>7-day</strong><span>growth plans</span></div><div><strong>हिं→EN</strong><span>confidence bridge</span></div></div></div><div class="hero-art"><img src="hero.png" alt="Illustration of a confident college student with a notebook, surrounded by purple and peach ribbons"><div class="floating-score"><span>A little better, every day</span><strong>Your voice.</strong><span>Your next chapter.</span></div></div></section><section class="path-section"><div class="section-top"><div><div class="eyebrow">A SPACE TO GROW</div><h2>Your confidence starts here.</h2></div><span class="pill">Made for your next step</span></div><div class="path-grid"><a class="card path-card" href="#speaking"><span class="path-icon">♬</span><h3>Find your flow</h3><p>Transform everyday thoughts into articulate, confident responses through guided speaking practice.</p></a><a class="card path-card" href="#interview"><span class="path-icon">✧</span><h3>Meet your next opportunity</h3><p>Build interview readiness for HR, internship, and technical rounds with focused, one-question-at-a-time practice.</p></a><a class="card path-card" href="#plan"><span class="path-icon">❋</span><h3>Make progress yours</h3><p>Strengthen your communication skills with a focused seven-day plan and track every step of your progress.</p></a></div></section>`;
}
function practice(interview = false) {
  if (interview) {
    const options = [
      ...interviewSkillOptions[round],
      ...selectedInterviewSkills.filter(
        (skill) => !interviewSkillOptions[round].includes(skill),
      ),
    ];
    const skillButtons = options
      .map((skill) => {
        const selected = selectedInterviewSkills.includes(skill);
        return `<button type="button" class="skill-option ${selected ? "selected" : ""}" data-skill="${esc(skill)}" aria-pressed="${selected}" ${isGeneratingInterviewQuestions ? "disabled" : ""}>${esc(skill)}</button>`;
      })
      .join("");
    const roundButtons = interviewRounds
      .map(
        (item) =>
          `<button type="button" data-round="${item}" class="${round === item ? "selected" : ""}" aria-pressed="${round === item}" ${isGeneratingInterviewQuestions ? "disabled" : ""}>${item}</button>`,
      )
      .join("");
    const questionCards = generatedInterviewQuestions.length
      ? `<div class="practice-columns"><div class="practice-left"><div class="card topic gradient"><div class="topic-label"><span>${esc(round.toUpperCase())} INTERVIEWER ASKS</span></div><h2>“${esc(generatedInterviewQuestions[topicIndex])}”</h2><div class="chips" aria-label="Generated interview questions">${generatedInterviewQuestions
          .map(
            (question, index) =>
              `<button type="button" class="chip ${index === topicIndex ? "selected" : ""}" data-question="${index}" title="${esc(question)}" aria-pressed="${index === topicIndex}">${esc(question.length > 29 ? question.slice(0, 28) + "…" : question)}</button>`,
          )
          .join("")}</div></div><form id="practice-form"><div class="card answer-card"><label class="sr-only" for="answer" style="position:absolute;clip:rect(0,0,0,0)">Your answer</label><textarea id="answer" maxlength="4000" required placeholder="Your answer…"></textarea><div class="answer-bottom"><span id="word-count">0 words · Your space to practise</span><button type="button" class="mic" id="mic" aria-label="Start voice input">${mic}</button></div></div><button class="primary wide" style="margin-top:22px" id="evaluate">✧ Get practice feedback</button></form><p class="helper">Demo mode · Rule-based writing tips, not an AI assessment.</p></div><div id="feedback" class="feedback-panel" aria-live="polite"><span class="feedback-icon" aria-hidden="true">✧</span><p>Your interviewer’s evaluation will appear here.</p><p style="font-size:13px;margin-top:8px">Every attempt is a step forward.</p></div></div>`
      : `<div class="card interview-empty"><span class="feedback-icon" aria-hidden="true">✧</span><p>Select one or more skills, then generate questions tailored to your ${esc(round)} round.</p></div>`;
    return `<section class="page">${intro("MOCK INTERVIEW", "The interview room, minus the nerves.", "Choose a round and the skills you want to practise. Your questions will be generated from your selections.")}<div class="segmented" aria-label="Interview category">${roundButtons}</div><section class="card skill-picker" aria-labelledby="skill-picker-title"><div><div class="eyebrow">PERSONALISE YOUR PRACTICE</div><h2 id="skill-picker-title">What skills should we focus on?</h2><p>Select up to five skills. You can also add your own.</p></div><div class="skill-options" role="group" aria-label="Choose skills for the ${esc(round)} round">${skillButtons}</div><div class="skill-entry"><label for="custom-skill">Add another skill</label><div class="skill-entry-controls"><input id="custom-skill" type="text" maxlength="50" placeholder="e.g. Figma, C# or public speaking" value="${esc(customSkillDraft)}" ${isGeneratingInterviewQuestions ? "disabled" : ""}><button type="button" class="secondary" id="add-custom-skill" ${isGeneratingInterviewQuestions ? "disabled" : ""}>Add skill</button></div></div><div class="skill-picker-actions"><p class="notice">Your selected skills are sent to Google to generate questions.</p><button type="button" class="primary" id="generate-interview" ${selectedInterviewSkills.length === 0 || isGeneratingInterviewQuestions ? "disabled" : ""}>${isGeneratingInterviewQuestions ? "Generating questions…" : generatedInterviewQuestions.length ? "Regenerate questions" : "Generate questions"}</button></div><p class="question-generation-status ${questionGenerationError ? "error" : ""}" role="status" aria-live="polite">${esc(questionGenerationStatus || "Choose at least one skill to get started.")}</p></section>${questionCards}</section>`;
  }
  const q = topics[topicIndex];
  return `<section class="page">${intro("SPEAKING PRACTICE", "Speak. Get coached. Repeat.", "Tap the mic and talk, or type what you’d say. Take a moment to reflect, then try again.")}<div class="practice-columns"><div class="practice-left"><div class="card topic"><div class="topic-label"><span>YOUR TOPIC</span><button class="text-button" id="new-topic">⤨ New topic</button></div><h2>${q}</h2></div><form id="practice-form"><div class="card answer-card"><label class="sr-only" for="answer" style="position:absolute;clip:rect(0,0,0,0)">Your answer</label><textarea id="answer" maxlength="4000" required placeholder="Start speaking or typing your answer here…"></textarea><div class="answer-bottom"><span id="word-count">0 words · Your space to practise</span><button type="button" class="mic" id="mic" aria-label="Start voice input">${mic}</button></div></div><button class="primary wide" style="margin-top:22px" id="evaluate">✧ Get practice feedback</button></form><p class="helper">Demo mode · Rule-based writing tips, not an AI assessment.</p></div><div id="feedback" class="feedback-panel" aria-live="polite"><span class="feedback-icon" aria-hidden="true">✧</span><p>Your feedback will appear here.</p><p style="font-size:13px;margin-top:8px">Every attempt is a step forward.</p></div></div></section>`;
}
const bridgeSamples = [
];
function bridge() {
  return `<section class="page bridge-page">${intro("CONFIDENCE BRIDGE", "Think in Hindi. Speak in English.", "Write or paste any text. Its language is detected automatically and translated into English.")}<form id="bridge-form" class="card bridge-input"><label class="sr-only" for="bridge-text" style="position:absolute;clip:rect(0,0,0,0)">Text to translate into English</label><textarea id="bridge-text" required maxlength="3000" placeholder="Type or paste text here…"></textarea><div class="bridge-controls"><div class="chips">${bridgeSamples.map((s, i) => `<button type="button" class="chip" data-sample="${i}">${s.input.slice(0, 26)}…</button>`).join("")}</div><button class="primary" type="submit">♧ Translate to English</button></div></form><p class="notice">Powered by Gemini through Firebase AI Logic. Your text is sent to Google for translation.</p><div id="bridge-result" aria-live="polite"></div></section>`;
}
const skills = [
  [
    "Sentence structure",
    "Use the PREP pattern: Point, Reason, Example, Point.",
    "Boolean contain normal numbers",
    "A Boolean represents either true or false.",
    29,
  ],
  [
    "Grammar",
    "Read your answer aloud once before speaking it — slow down on verbs.",
    "I am pursuing Bachelors of Technology",
    "I am pursuing a Bachelor of Technology.",
    24,
  ],
  [
    "Vocabulary",
    "Choose a precise verb to show what you contributed.",
    "I did a website",
    "I developed a website.",
    24,
  ],
  [
    "Prepositions",
    "Notice the small words that connect your ideas.",
    "I am interested on technology",
    "I am interested in technology.",
    18,
  ],
  [
    "Articles",
    "Use “a”, “an” and “the” to make your meaning clear.",
    "I built website for college",
    "I built a website for my college.",
    6,
  ],
];
function dna() {
  return `<section class="page">${intro("DYNAMIC NEEDS ANALYSIS", "Your Communication DNA", "Notice the patterns. Practise the small things. Build a stronger foundation for your next conversation.")}<p class="sample-note">Illustrative learning profile · These examples are not an analysis of your answers.</p><div class="dna-grid"><div class="card gradient dna-summary"><p>Your communication toolkit</p>${skills.map((s) => `<div class="metric"><div class="metric-label"><span>${s[0]}</span><span>${s[4]}%</span></div><div class="bar"><span style="width:${s[4]}%"></span></div></div>`).join("")}<p style="font-size:12px">Example distribution of areas to practise</p><a class="secondary" href="#plan">Build my 7-day plan</a></div><div class="dna-cards">${skills.map((s, i) => `<article class="card"><h2>${s[0]} <span class="count">${i < 1 ? "5" : i < 3 ? "4" : i === 3 ? "3" : "1"}×</span></h2><p>${s[1]}</p><div class="correction"><del>${s[2]}</del><br><strong>${s[3]}</strong></div></article>`).join("")}</div></div></section>`;
}
const dayTasks = [
  [
    "Start with your story",
    "Write a 60-second introduction. Include your studies, one skill and one goal.",
  ],
  [
    "Give your answer a structure",
    "Answer a question using Point, Reason, Example, Point. Read it aloud twice.",
  ],
  [
    "Make your verbs work",
    "Review five sentences from your answer. Check tense and subject–verb agreement.",
  ],
  [
    "Choose clearer words",
    "Replace three vague words with specific actions, such as built, tested or improved.",
  ],
  [
    "Tell a project story",
    "Describe a project using Situation, Task, Action, Result. Explain your own contribution.",
  ],
  [
    "Practise under pressure",
    "Try three mock interview questions. Give yourself two minutes for each answer.",
  ],
  [
    "Reflect and repeat",
    "Record your introduction again. Compare it with day one and note one improvement.",
  ],
];
function plan() {
  const savedTo = usesFirebaseAuth
    ? "your Firebase account"
    : "this device";
  const description = `Set a goal and make time for one small task each day. Tick off tasks as you go — your progress is saved to ${savedTo}.`;
  return `<section class="page">${intro("PERSONALISED GROWTH PLAN", "Seven days to a stronger voice.", description)}<form id="plan-form" class="card plan-form"><input id="goal" aria-label="Your practice goal" required maxlength="200" placeholder="Your goal, e.g. ‘Clear my campus placement HR round’" value="${esc(state.plan?.goal || "")}"><span>Focus: Structure, Grammar, Vocabulary</span><button class="primary" type="submit">✧ ${state.plan ? "Update goal" : "Generate plan"}</button></form><div id="plan-content">${planContent()}</div><p class="notice">A guided seven-day template you can follow at your own pace.</p></section>`;
}
function planContent() {
  if (!state.plan) return "";
  let done = state.plan.done || [];
  return `<div class="plan-caption"><div><h3 style="margin:0">${esc(state.plan.goal)}</h3><span class="sample-note">Your daily practice, one step at a time.</span></div><span class="pill">${done.length} / 7 complete</span></div><div class="days">${dayTasks.map((d, i) => `<label class="card day"><input type="checkbox" data-day="${i}" ${done.includes(i) ? "checked" : ""}><div><div class="eyebrow" style="margin:0 0 7px">DAY ${i + 1}</div><h3>${d[0]}</h3><p>${d[1]}</p></div></label>`).join("")}</div>`;
}
const sampleSessions = [62, 48, 42, 25, 10].map((score, i) => ({
  type: i < 2 ? "Speaking" : "Interview",
  question:
    i < 2
      ? topics[0]
      : i === 2
        ? "Tell me about yourself."
        : "Explain a data structure you use often and why.",
  answer: [
    "I’m a computer science student learning to build useful things.",
    "I enjoy software development and working with my classmates.",
    "I’m currently pursuing a Bachelor of Technology.",
    "A data structure organises and stores data for efficient access.",
    "A Boolean represents true or false.",
  ][i],
  score,
  date: new Date(2026, 10, 28 + i).toISOString(),
}));
function streak(sessions) {
  let set = new Set(sessions.map((s) => new Date(s.date).toLocaleDateString()));
  let d = new Date(),
    n = 0;
  if (!set.has(d.toLocaleDateString())) d.setDate(d.getDate() - 1);
  while (set.has(d.toLocaleDateString())) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
function progress() {
  let sessions = showDemo ? sampleSessions : state.sessions;
  const storageLabel = usesFirebaseAuth
    ? "Synced with your Firebase account"
    : "Saved on this device";
  let avg = sessions.length
    ? Math.round(sessions.reduce((n, s) => n + s.score, 0) / sessions.length)
    : 0;
  return `<section class="page">${intro("PROGRESS", "Every session counts.", "Your practice scores over time and a full history of what you’ve practised.")}<div class="progress-toolbar"><label><input type="checkbox" id="demo-toggle" ${showDemo ? "checked" : ""}> Explore sample progress</label><span>${showDemo ? "Illustrative sample data" : storageLabel}</span>${state.sessions.length && !showDemo ? '<button class="text-button" id="clear-history">Clear my history</button>' : ""}</div><div class="stats">${[
    ["Sessions", sessions.length],
    ["Average score", sessions.length ? avg : "—"],
    ["Day streak", showDemo ? "0" : streak(sessions)],
    ["Interviews", sessions.filter((s) => s.type === "Interview").length],
  ]
    .map(
      (s) =>
        `<div class="card stat"><p>${s[0]}</p><strong>${s[1]}</strong></div>`,
    )
    .join(
      "",
    )}</div><div class="card chart-card"><h3>Score trend</h3>${sessions.length ? chart(sessions) : '<div class="empty-state"><p>Your first session starts your story.</p><a class="secondary" href="#speaking">Start practising</a></div>'}</div><div class="card"><h3>History</h3>${
    sessions.length
      ? sessions
          .slice()
          .reverse()
          .map(
            (s) =>
              `<div class="history-row"><span class="history-tag">${s.type}</span><div class="history-text"><strong>${esc(s.question)}</strong><p>${esc(s.answer)}</p></div><span class="history-date">${new Date(s.date).toLocaleDateString("en-GB")}</span><span class="history-score">${s.score}</span></div>`,
          )
          .join("")
      : "<p>No sessions yet. Your completed practice will appear here.</p>"
  }</div><p class="notice">Practice scores are simple writing indicators, not measures of fluency, confidence or hiring readiness.</p></section>`;
}
function chart(sessions) {
  let points = sessions
    .slice(-10)
    .map((s, i, a) => ({
      x: a.length === 1 ? 450 : 45 + (i * 810) / (a.length - 1),
      y: 200 - s.score * 1.65,
      s,
    }));
  return `<svg class="chart" viewBox="0 0 900 225" role="img" aria-label="Practice score trend from ${points.map((p) => p.s.score).join(", ")}"><defs><linearGradient id="lineGradient"><stop stop-color="#51446f"/><stop offset="1" stop-color="#eca7a6"/></linearGradient></defs>${[25, 50, 75, 100].map((v) => `<line x1="45" x2="855" y1="${200 - v * 1.65}" y2="${200 - v * 1.65}" stroke="#e6dfe8" stroke-dasharray="4 6"/><text x="10" y="${205 - v * 1.65}" fill="#99909e" font-size="12">${v}</text>`).join("")}<polyline fill="none" stroke="url(#lineGradient)" stroke-width="3.5" points="${points.map((p) => p.x + "," + p.y).join(" ")}"/>${points.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="5.5" fill="white" stroke="#5d4c78" stroke-width="3"><title>${p.s.score}/100 · ${new Date(p.s.date).toLocaleDateString()}</title></circle>`).join("")}</svg><div class="chart-labels"><span>Earlier sessions</span><span>Latest session</span></div>`;
}
// 3. Choose a page using the URL hash, such as #speaking.
function render() {
  if (recognition) {
    recognition.stop();
    recognition = null;
  }
  route = location.hash.slice(1) || "dashboard";
  const signedIn = Boolean(currentUser);
  if (!signedIn) {
    authMode = route === "signup" ? "signup" : "login";
    route = route === "login" || route === "signup" ? "auth" : "landing";
  }
  if (
    ![
      "landing",
      "auth",
      "dashboard",
      "speaking",
      "interview",
      "bridge",
      "dna",
      "plan",
      "progress",
    ].includes(route)
  )
    route = "dashboard";
  $(".nav-links").hidden = !signedIn;
  $(".menu-button").hidden = !signedIn;
  $(".nav-cta").hidden = !signedIn;
  $("#signout").hidden = !signedIn;
  $("#auth-actions").hidden = signedIn;
  document.querySelectorAll(".nav-links a").forEach((a) => {
    let active = a.hash === "#" + route;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.querySelectorAll(".auth-actions a").forEach((a) => {
    const active = route === "auth" && a.hash === `#${authMode}`;
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $(".nav-links").classList.remove("open");
  $(".menu-button").setAttribute("aria-expanded", "false");
  app.innerHTML = {
    landing: authLandingPage,
    auth: authPage,
    dashboard,
    speaking: () => practice(),
    interview: () => practice(true),
    bridge,
    dna,
    plan,
    progress,
  }[route]();
  document.title = `${{ landing: "Find your voice", auth: authMode === "signup" ? "Create your account" : "Sign in", dashboard: "Find your voice", speaking: "Speaking practice", interview: "Mock interview", bridge: "Hindi Bridge", dna: "Communication DNA", plan: "Growth plan", progress: "Your progress" }[route]} · SpeakUp AI`;
  bind();
}
// 4. Connect buttons and forms to their actions after a page renders.
function bind() {
  if (usesFirebaseAuth && !firebaseAuth.environmentSupported) {
    const note = $(".auth-demo-note");
    if (note)
      note.textContent =
        "Firebase sign-in cannot run from a file URL. Start Live Server in VS Code and open its localhost address.";
  }
  if ($("#auth-form")) {
    $("#auth-form").onsubmit = async (event) => {
      event.preventDefault();
      const email = $("#auth-email").value.trim().toLowerCase();
      const password = $("#auth-password").value;
      const error = $("#auth-error");
      error.textContent = "";
      error.dataset.type = "error";
      const submit = $("#auth-form button[type=submit]");
      submit.disabled = true;
      try {
        if (authMode === "signup") {
          if (password !== $("#auth-confirm").value) {
            error.textContent = "The passwords do not match.";
            return;
          }
        }
        if (usesFirebaseAuth) {
          const user =
            authMode === "signup"
              ? await firebaseAuth.signUp(email, password)
              : await firebaseAuth.signIn(email, password);
          await setSignedIn(user);
          return;
        }
        const accounts = readAccounts();
        if (authMode === "signup") {
          if (accounts[email]) {
            error.textContent = "An account with this email already exists. Sign in instead.";
            return;
          }
          const saltBytes = crypto.getRandomValues(new Uint8Array(16));
          const salt = btoa(String.fromCharCode(...saltBytes));
          const hash = await passwordHash(password, salt);
          accounts[email] = { salt, hash };
          localStorage.setItem(accountsKey, JSON.stringify(accounts));
          if (Object.keys(accounts).length === 1) {
            const previous = localStorage.getItem("speakup-v1");
            if (previous) {
              localStorage.setItem(`speakup-v1:${email}`, previous);
              localStorage.removeItem("speakup-v1");
            }
          }
        } else {
          const account = accounts[email];
          if (!account || (await passwordHash(password, account.salt)) !== account.hash) {
            error.textContent = "Email or password is incorrect.";
            return;
          }
        }
        await setSignedIn(email);
      } catch (failure) {
        error.textContent = usesFirebaseAuth
          ? authErrorMessage(failure)
          : "Sign-in storage is unavailable. Open the app on localhost and try again.";
      } finally {
        submit.disabled = false;
      }
    };
  }
  if ($("#google-signin")) {
    const button = $("#google-signin");
    if (usesFirebaseAuth) {
      button.disabled = true;
      firebaseAuth
        .prepare()
        .then(() => {
          if (button.isConnected) button.disabled = false;
        })
        .catch((failure) => {
          if (button.isConnected) {
            button.disabled = false;
            $("#auth-error").textContent = authErrorMessage(failure);
          }
        });
    }
    button.onclick = async () => {
      const error = $("#auth-error");
      error.textContent = "";
      error.dataset.type = "error";
      button.disabled = true;
      try {
        if (!usesFirebaseAuth) {
          error.textContent =
            "Google sign-in is unavailable in local demo mode. Complete the Firebase setup in START-HERE.md.";
          return;
        }
        const user = await firebaseAuth.signInWithGoogle();
        await setSignedIn(user);
      } catch (failure) {
        error.textContent = authErrorMessage(failure);
      } finally {
        button.disabled = false;
      }
    };
  }
  if ($("#forgot-password"))
    $("#forgot-password").onclick = async () => {
      const error = $("#auth-error");
      const email = $("#auth-email").value.trim().toLowerCase();
      error.dataset.type = "error";
      if (!email) {
        error.textContent = "Enter your email address above first.";
        $("#auth-email").focus();
        return;
      }
      if (!usesFirebaseAuth) {
        error.textContent =
          "Password reset emails need Firebase setup. Local demo passwords cannot be recovered.";
        return;
      }
      const button = $("#forgot-password");
      button.disabled = true;
      try {
        await firebaseAuth.sendPasswordReset(email);
        error.dataset.type = "success";
        error.textContent =
          "If an account exists for this address, Firebase will send a password reset email.";
      } catch (failure) {
        error.textContent = authErrorMessage(failure);
      } finally {
        button.disabled = false;
      }
    };
  if ($("#signout"))
    $("#signout").onclick = async () => {
      try {
        if (usesFirebaseAuth) await firebaseAuth.signOut();
        else localStorage.removeItem(userKey);
        currentUser = null;
        firebaseStateOwner = null;
        firebaseStateLoad = null;
        state = { sessions: [], plan: null };
        history.replaceState(null, "", "#home");
        render();
      } catch (failure) {
        toast(authErrorMessage(failure));
      }
    };
  document.querySelectorAll("[data-round]").forEach(
    (b) =>
      (b.onclick = () => {
        if (!interviewRounds.includes(b.dataset.round)) return;
        round = b.dataset.round;
        topicIndex = 0;
        selectedInterviewSkills = [];
        generatedInterviewQuestions = [];
        customSkillDraft = "";
        questionGenerationStatus = "";
        questionGenerationError = false;
        render();
      }),
  );
  document.querySelectorAll("[data-skill]").forEach(
    (b) =>
      (b.onclick = () => {
        const skill = b.dataset.skill;
        const selectedIndex = selectedInterviewSkills.findIndex(
          (selectedSkill) =>
            selectedSkill.toLowerCase() === skill.toLowerCase(),
        );
        if (selectedIndex >= 0) {
          selectedInterviewSkills.splice(selectedIndex, 1);
        } else if (selectedInterviewSkills.length >= 5) {
          questionGenerationStatus = "Choose no more than five skills.";
          questionGenerationError = true;
          render();
          return;
        } else {
          selectedInterviewSkills.push(skill);
        }
        generatedInterviewQuestions = [];
        topicIndex = 0;
        questionGenerationStatus = "";
        questionGenerationError = false;
        render();
      }),
  );
  if ($("#custom-skill"))
    $("#custom-skill").oninput = () => {
      customSkillDraft = $("#custom-skill").value;
    };
  if ($("#add-custom-skill"))
    $("#add-custom-skill").onclick = () => {
      const skill = customSkillDraft.trim();
      if (!skill) {
        questionGenerationStatus = "Enter a skill before adding it.";
        questionGenerationError = true;
        render();
        return;
      }
      if (skill.length > 50) {
        questionGenerationStatus = "Keep each skill to 50 characters or fewer.";
        questionGenerationError = true;
        render();
        return;
      }
      if (
        selectedInterviewSkills.some(
          (selectedSkill) =>
            selectedSkill.toLowerCase() === skill.toLowerCase(),
        )
      ) {
        questionGenerationStatus = "That skill is already selected.";
        questionGenerationError = true;
        render();
        return;
      }
      if (selectedInterviewSkills.length >= 5) {
        questionGenerationStatus = "Choose no more than five skills.";
        questionGenerationError = true;
        render();
        return;
      }
      selectedInterviewSkills.push(skill);
      generatedInterviewQuestions = [];
      topicIndex = 0;
      customSkillDraft = "";
      questionGenerationStatus = "";
      questionGenerationError = false;
      render();
    };
  if ($("#generate-interview"))
    $("#generate-interview").onclick = async () => {
      const requestedRound = round;
      const requestedSkills = [...selectedInterviewSkills];
      isGeneratingInterviewQuestions = true;
      questionGenerationStatus = "Generating questions for your selected skills…";
      questionGenerationError = false;
      render();
      try {
        if (!usesFirebaseAuth)
          throw new Error(
            "Configure Firebase to enable AI-generated interview questions.",
          );
        const result = await firebaseAuth.generateInterviewQuestions(
          requestedRound,
          requestedSkills,
        );
        if (!Array.isArray(result?.questions) || result.questions.length !== 4)
          throw new Error("The AI did not return four valid interview questions.");
        generatedInterviewQuestions = result.questions;
        topicIndex = 0;
        questionGenerationStatus =
          "Your four skill-based questions are ready. Choose one to practise.";
      } catch (failure) {
        questionGenerationStatus = `Could not generate questions. ${failure?.message || "Please try again."}`;
        questionGenerationError = true;
      } finally {
        isGeneratingInterviewQuestions = false;
        render();
      }
    };
  document.querySelectorAll("[data-question]").forEach(
    (b) =>
      (b.onclick = () => {
        topicIndex = Number(b.dataset.question);
        render();
      }),
  );
  if ($("#new-topic"))
    $("#new-topic").onclick = () => {
      topicIndex = (topicIndex + 1) % topics.length;
      render();
    };
  if ($("#answer")) {
    $("#answer").oninput = () => {
      const n = $("#answer").value.trim().split(/\s+/).filter(Boolean).length;
      $("#word-count").textContent = `${n} words · Your space to practise`;
    };
    $("#practice-form").onsubmit = (e) => {
      e.preventDefault();
      void evaluate();
    };
    $("#mic").onclick = voice;
  }
  document.querySelectorAll("[data-sample]").forEach(
    (b) =>
      (b.onclick = () => {
        $("#bridge-text").value = bridgeSamples[b.dataset.sample].input;
        $("#bridge-result").innerHTML = "";
      }),
  );
  if ($("#bridge-form"))
    $("#bridge-form").onsubmit = async (e) => {
      e.preventDefault();
      const text = $("#bridge-text").value.trim();
      const submit = $("#bridge-form button[type=submit]");
      const result = $("#bridge-result");
      submit.disabled = true;
      submit.textContent = "Translating…";
      result.innerHTML = '<div class="card" role="status">Translating your text…</div>';
      try {
        if (!usesFirebaseAuth)
          throw new Error("Translation needs the Firebase backend. Complete the setup in START-HERE.md.");
        const translation = await firebaseAuth.translate(text);
        if (!translation || typeof translation.translatedText !== "string")
          throw new Error("The translation service returned an invalid response.");
        result.innerHTML =
          '<article class="card bridge-translation"><div class="eyebrow">AI TRANSLATION · ENGLISH</div><h3>Your translation</h3><p class="bridge-output"></p><button class="text-button" type="button">Copy translation</button></article>';
        result.querySelector(".bridge-output").textContent =
          translation.translatedText;
        result.querySelector("button").onclick = async () => {
          try {
            await navigator.clipboard.writeText(translation.translatedText);
            toast("Copied to clipboard");
          } catch {
            toast("Select the text to copy it manually.");
          }
        };
      } catch (failure) {
        result.innerHTML = '<div class="card bridge-error" role="alert"></div>';
        const message =
          failure && typeof failure.message === "string"
            ? failure.message
            : "";
        const displayMessage = /appCheck\/|HTTP status: 403/i.test(message)
          ? "Firebase rejected the App Check token. Register this browser's debug token in Firebase Console under Security > App Check > Apps > Manage debug tokens, then try again."
          : message || "Translation failed. Please try again.";
        result.querySelector(".bridge-error").textContent =
          displayMessage;
      } finally {
        if (submit.isConnected) {
          submit.disabled = false;
          submit.textContent = "♧ Translate to English";
        }
      }
    };
  if ($("#plan-form"))
    $("#plan-form").onsubmit = async (e) => {
      e.preventDefault();
      let goal = $("#goal").value.trim();
      if (!goal) return toast("Add a goal to begin.");
      const previousPlan = state.plan;
      state.plan = { goal, done: state.plan?.done || [] };
      const submit = $("#plan-form button[type=submit]");
      submit.disabled = true;
      try {
        if (!(await save())) {
          state.plan = previousPlan;
          return;
        }
      } catch (failure) {
        state.plan = previousPlan;
        toast(firebaseDataErrorMessage(failure));
        return;
      } finally {
        if (submit.isConnected) submit.disabled = false;
      }
      $("#plan-content").innerHTML = planContent();
      bindDays();
      toast("Your plan is ready. Start with one small step.");
    };
  bindDays();
  if ($("#demo-toggle"))
    $("#demo-toggle").onchange = (e) => {
      showDemo = e.target.checked;
      render();
    };
  if ($("#clear-history"))
    $("#clear-history").onclick = async () => {
      if (
        confirm(
          "Clear your saved practice sessions? Your growth plan will stay.",
        )
      ) {
        const previousSessions = state.sessions;
        const button = $("#clear-history");
        button.disabled = true;
        try {
          if (usesFirebaseAuth) await firebaseAuth.clearSessions(currentUser);
          state.sessions = [];
          if (!usesFirebaseAuth && !(await save())) {
            state.sessions = previousSessions;
            return;
          }
          render();
        } catch (failure) {
          toast(firebaseDataErrorMessage(failure));
        } finally {
          if (button.isConnected) button.disabled = false;
        }
      }
    };
}
function bindDays() {
  document.querySelectorAll("[data-day]").forEach(
    (c) =>
      (c.onchange = async () => {
        let d = Number(c.dataset.day);
        const previousDone = [...state.plan.done];
        state.plan.done = c.checked
          ? [...new Set([...state.plan.done, d])]
          : state.plan.done.filter((x) => x !== d);
        c.disabled = true;
        try {
          if (!(await save())) state.plan.done = previousDone;
        } catch (failure) {
          state.plan.done = previousDone;
          toast(firebaseDataErrorMessage(failure));
        }
        $("#plan-content").innerHTML = planContent();
        bindDays();
      }),
  );
}
// 5. Demo feedback uses word count and keywords. This is not an AI model.
async function evaluate() {
  let answer = $("#answer").value.trim(),
    words = answer.split(/\s+/).filter(Boolean).length;
  if (words < 8) {
    toast("Add at least 8 words so there is enough to reflect on.");
    return;
  }
  if (answer.length > 4000) {
    toast("Keep your answer to 4,000 characters or fewer.");
    return;
  }
  if (recognition) recognition.stop();
  let sentences = answer.split(/[.!?]+/).filter((s) => s.trim()).length;
  let example = /\b(example|project|built|created|developed|worked)\b/i.test(
    answer,
  );
  let result = /\b(result|learned|improved|reduced|increased|achieved)\b/i.test(
    answer,
  );
  let metrics = [
    Math.min(95, 35 + Math.min(words, 100) * 0.4),
    Math.min(95, 35 + sentences * 8),
    example ? 80 : 40,
    result ? 85 : 40,
  ].map(Math.round);
  let score = Math.round(metrics.reduce((a, b) => a + b) / 4);
  let tips = [
    words < 50
      ? "Add a concrete example to develop your answer."
      : "You have a useful amount of detail. Keep the key point easy to find.",
    example
      ? "You included a project or example cue. Check that it explains your own contribution."
      : "Describe a specific project or experience, rather than only a general claim.",
    result
      ? "You included an outcome or learning cue. Make the result specific."
      : "Finish with what changed, what you achieved, or what you learned.",
  ];
  const q =
    route === "interview"
      ? generatedInterviewQuestions[topicIndex]
      : topics[topicIndex];
  if (route === "interview" && !q) {
    toast("Generate interview questions from your selected skills first.");
    return;
  }
  const session = {
    type: route === "interview" ? "Interview" : "Speaking",
    question: q,
    answer,
    score,
    date: new Date().toISOString(),
  };
  const evaluateButton = $("#evaluate");
  evaluateButton.disabled = true;
  evaluateButton.textContent = "Saving session…";
  try {
    if (usesFirebaseAuth) await firebaseAuth.saveSession(currentUser, session);
    state.sessions.push(session);
    if (!usesFirebaseAuth && !(await save())) {
      state.sessions.pop();
      evaluateButton.disabled = false;
      evaluateButton.textContent = "✧ Get practice feedback";
      return;
    }
  } catch (failure) {
    evaluateButton.disabled = false;
    evaluateButton.textContent = "✧ Get practice feedback";
    toast(firebaseDataErrorMessage(failure));
    return;
  }
  $("#feedback").classList.add("ready");
  $("#feedback").innerHTML =
    `<span class="demo-badge">Rule-based practice feedback</span><div class="score-head"><h2>A little reflection.<br>A stronger next try.</h2><div class="score-number">${score}<small>/100</small></div></div>${["Answer development", "Sentence variety", "Example cues", "Outcome cues"].map((m, i) => `<div class="metric"><div class="metric-label"><span>${m}</span><span>${metrics[i]}</span></div><div class="bar"><span style="width:${metrics[i]}%"></span></div></div>`).join("")}<h3>Your next small steps</h3><ul>${tips.map((t) => `<li>${t}</li>`).join("")}</ul><p class="sample-note">Based on length, punctuation and keywords. This does not evaluate accuracy, relevance or spoken fluency.</p><a href="#progress" class="text-button">View your progress</a>`;
  $("#evaluate").disabled = true;
  $("#evaluate").textContent = "Session saved";
  $("#answer").disabled = true;
  $("#mic").disabled = true;
  toast("Practice saved. Keep showing up!");
}
// 6. Optional browser speech recognition. Typing works when voice is unavailable.
function voice() {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) {
    toast(
      "Voice input is not supported in this browser. You can type your answer.",
    );
    return;
  }
  if (recognition) {
    recognition.stop();
    return;
  }
  recognition = new Speech();
  recognition.lang = "en-IN";
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++)
      if (e.results[i].isFinal)
        $("#answer").value +=
          ($("#answer").value ? " " : "") + e.results[i][0].transcript;
    $("#answer").dispatchEvent(new Event("input"));
  };
  recognition.onstart = () => {
    $("#mic")?.classList.add("recording");
    $("#mic")?.setAttribute("aria-label", "Stop voice input");
    toast("Listening. Tap the mic again to stop.");
  };
  recognition.onend = () => {
    $("#mic")?.classList.remove("recording");
    $("#mic")?.setAttribute("aria-label", "Start voice input");
    recognition = null;
  };
  recognition.onerror = (e) =>
    toast(
      e.error === "not-allowed"
        ? "Microphone access was denied. You can type your answer."
        : "Voice input stopped. Try again or type your answer.",
    );
  try {
    recognition.start();
  } catch {
    recognition = null;
    toast("Voice input could not start. Please type your answer.");
  }
}
$(".menu-button").onclick = () => {
  const open = $(".nav-links").classList.toggle("open");
  $(".menu-button").setAttribute("aria-expanded", String(open));
};
window.addEventListener("hashchange", () => {
  topicIndex = 0;
  render();
  window.scrollTo(0, 0);
});
render();
if (usesFirebaseAuth) {
  firebaseAuth.observe(
    (user) => {
      if (user) {
        void setSignedIn(user).catch((failure) =>
          toast(authErrorMessage(failure)),
        );
        return;
      }
      currentUser = null;
      firebaseStateOwner = null;
      firebaseStateLoad = null;
      state = { sessions: [], plan: null };
      if (
        location.hash !== "#login" &&
        location.hash !== "#signup" &&
        location.hash !== "#home"
      )
        history.replaceState(null, "", "#home");
      render();
    },
    (error) => toast(authErrorMessage(error)),
  );
}
