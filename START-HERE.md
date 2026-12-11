# SpeakUp AI — your updated college project

This replaces the earlier PrepPilot example with the interface built in Sites:
Dashboard, Speaking, Interview, Hindi Bridge, Comm DNA, Growth Plan, and Progress.
The HTML, CSS and JavaScript come from that site. The JavaScript has been renamed
from app.js to script.js to match your original three-file project, and formatted
with comments to help you learn. The illustration is included too.

## 1. Open the project

1. Extract SpeakUp-AI.zip (right-click and choose Extract All on Windows).
2. Open Visual Studio Code.
3. Select File > Open Folder and choose the extracted SpeakUp-AI folder.
4. Install the Live Server extension in VS Code.
5. Right-click index.html and choose Open with Live Server.

You do not need Node.js, npm, a build command, an API key or a database to run this version.
You can also double-click index.html, but Live Server gives browser storage and
voice features a more consistent local setup. Voice availability depends on the browser.
Google Fonts needs internet access; local fallback fonts work without it.

## 2. What each file does

- index.html: the page shell, navigation, footer, and links to CSS and JavaScript.
- style.css: colours, typography, layouts, and mobile screen styles.
- script.js: page content, navigation, buttons, demo feedback, and saved progress.
- hero.png: the illustration on the dashboard. Keep it beside the other files.

Keep these four files together. Use this folder as the replacement for the old
PrepPilot starter. Do not paste the new JavaScript below the old JavaScript.

## 3. Try it

1. Create an account with your email and password. Sign out, then sign in again
   with those credentials to return to your account.
2. Choose Speaking. Type an answer of at least eight words and get practice feedback.
3. Choose Progress. Your session appears in the history.
4. Refresh the page. Your session should still be there.
5. Choose Interview and switch between HR, Internship and Technical.
6. Choose Growth Plan, enter a goal, and tick off a task. Refresh to check it saved.
7. Choose Hindi Bridge, select an example, and press Bridge it.
8. On Progress, turn on Explore sample progress to see the sample chart.
   Sample records stay separate from your own saved sessions.

## 4. Make your first edit

In style.css, find --purple. Change its colour and save to change the main buttons.
In script.js, find the dashboard() function to edit the homepage heading and text.
Find topics to edit speaking prompts and questions to edit interview questions.
Find dayTasks to edit the seven-day checklist.

The different screens live inside script.js. Signed-in users can navigate with
the address endings #speaking, #interview, #bridge, #dna, #plan or #progress.
The #login and #signup screens are available before sign-in.

## 5. What works, and what is still a demo

- Navigation, typed answers, interview question selection, local history, a score
  chart, and a persistent seven-day checklist work.
- Voice input uses browser speech recognition when supported and permitted.
- Feedback is rule-based: length, punctuation, and keywords. It cannot judge
  factual correctness, spoken fluency, relevance or hiring readiness.
- Hindi Bridge provides three prepared translations for its example sentences.
  Custom text translation needs a real AI service.
- Communication DNA displays an explicitly labelled illustrative profile.
- Growth Plan uses a fixed seven-day template with your chosen goal.
- Sign-up and sign-in use browser-only prototype accounts. Passwords are stored as
  salted hashes, and practice progress is separated by account in localStorage.
  Accounts cannot be used on another device or browser, and clearing browser
  storage removes them. This is not production authentication; do not use a
  password you use elsewhere.

## 6. Next stage for the full AI project

Replace the prototype sign-in with a trusted authentication provider and a
backend/database for secure accounts and progress across devices. Add a backend
that calls an AI service, then connect the feedback and translation forms to it.
Store API keys only on that backend, never in script.js.

## Checks

JavaScript syntax and interaction checks cover navigation, saved practice,
interview categories, example translations, growth-plan persistence and sample
progress separation. The rendered layout has not been visually browser-verified:
the Cloud preview service failed during the original site build.
