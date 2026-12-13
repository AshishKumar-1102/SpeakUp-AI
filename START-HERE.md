# SpeakUp AI — your updated college project

This replaces the earlier PrepPilot example with the interface built in Sites:
Dashboard, Speaking, Interview, Hindi Bridge, Comm DNA, Growth Plan, and Progress.
The HTML, CSS and JavaScript come from that site. The JavaScript has been renamed
from app.js to script.js to match your original project, and formatted with
comments to help you learn. The illustration is included too.

## 1. Open the project

1. Extract SpeakUp-AI.zip (right-click and choose Extract All on Windows).
2. Open Visual Studio Code.
3. Select File > Open Folder and choose the extracted SpeakUp-AI folder.
4. Install the Live Server extension in VS Code.
5. Right-click index.html and choose Open with Live Server.

You do not need Node.js, npm, or a build command to run this version. Use Live
Server and internet access for the configured Firebase Authentication and
Firestore features. Firebase Authentication does not work when you open the
HTML file directly from disk. Voice availability depends on the browser. Google
Fonts needs internet access; local fallback fonts work without it. Browser-only
demo accounts are available only when Firebase config is blank.

## 2. What each file does

- index.html: the page shell, navigation, footer, and script references.
- style.css: colours, typography, layouts, and mobile screen styles.
- script.js: page content, navigation, buttons, demo feedback, and saved progress.
- firebase-config.js: the public Firebase web-app config.
- firebase-auth.js: Firebase Authentication and per-user Firestore helpers.
- firestore.rules: prototype access rules for user-owned progress and plans.
- firebase.json and .firebaserc: Firebase CLI rules deployment configuration.
- hero.png: the illustration on the dashboard. Keep it beside the other files.

Keep these files together. Use this folder as the replacement for the old
PrepPilot starter. Do not paste the new JavaScript below the old JavaScript.

## 3. Firebase project setup

The web app is configured for the existing Firebase project `speakup-ai-1add4`.
Its Firebase web configuration is in `firebase-config.js`; those settings are
public identifiers, not credentials. Never put a service-account key or private
key in this project.

The following project setup is complete:

- Email/Password and Google are enabled and offered by this app. Google sign-in
  shows Google's account chooser each time.
- Phone remains enabled in Firebase Console but is not offered by the web app.
- `localhost`, `127.0.0.1`, `speakup-ai-1add4.firebaseapp.com`, and
  `speakup-ai-1add4.web.app` are authorized domains.
- Cloud Firestore Standard is provisioned in `asia-south1` (Mumbai).
- Android app `com.speakupai.app` is registered in the same project.

Email/password registration, sign-in, Google sign-in, and password-reset email
use Firebase Authentication. Users who previously signed in only with Phone
need an Email/Password provider linked to their Firebase account to use this
app.

Browser-only demo accounts and progress created before Firebase was configured
are not imported automatically. They remain in this browser's local storage.

## 4. Firestore data and rules

Signed-in progress is stored under the authenticated Firebase UID:

- `users/{uid}/sessions/{sessionId}` stores practice type, question, answer,
  score, and a server timestamp. The interface loads the most recent 100
  sessions.
- `users/{uid}/growthPlans/current` stores the goal, completed day indexes, and
  a server update timestamp.

The app writes through the Firebase Web SDK. `firestore.rules` restricts access
to the matching signed-in UID, validates document fields and sizes, and denies
unlisted paths. These are prototype rules; review and test them before sharing
the application broadly.

To publish rule changes after logging in to Firebase CLI:

```powershell
npx -y firebase-tools@latest deploy --only firestore:rules --project speakup-ai-1add4
```

## 5. Android registration

The Android app is registered as `com.speakupai.app`, but this repository is
web-only and contains no Android Gradle project. To add native Firebase
integration later, download the Android `google-services.json` from Project
Settings and place it in the Android app module, then add the Google Services
Gradle plugin and the Android Firebase SDKs.

## 6. Try it

1. From the landing page, choose Register in the top navigation to create an
   account with your email address and password.
2. Sign out, then choose Sign in in the top navigation to return with the same
   email/password or Google sign-in.
3. Choose Speaking. Type an answer of at least eight words and get practice feedback.
4. Choose Progress. Your session appears in the history.
5. Refresh the page. Your session should still be there.
6. Choose Interview and switch between HR, Internship and Technical.
7. Choose Growth Plan, enter a goal, and tick off a task. Refresh to check it saved.
8. Choose Hindi Bridge, enter or select text, and translate it into English.
9. On Progress, turn on Explore sample progress to see the sample chart.
   Sample records stay separate from your own saved sessions.

## 7. Make your first edit

In style.css, find --purple. Change its colour and save to change the main buttons.
In script.js, find the dashboard() function to edit the homepage heading and text.
Find topics to edit speaking prompts and questions to edit interview questions.
Find dayTasks to edit the seven-day checklist.

The different screens live inside script.js. Signed-in users can navigate with
the address endings #speaking, #interview, #bridge, #dna, #plan or #progress.
The #login and #signup screens are available before sign-in.

## 8. What works, and what is still a demo

- Navigation, typed answers, interview question selection, a score chart, and a
  seven-day checklist work.
- Mock interview questions can be generated for HR, Internship, or Technical
  rounds from up to five selected or custom skills.
- Voice input uses browser speech recognition when supported and permitted.
- Feedback is rule-based: length, punctuation, and keywords. It cannot judge
  factual correctness, spoken fluency, relevance or hiring readiness.
- Hindi Bridge uses Gemini through Firebase AI Logic to translate free text
  into English. Source language detection is automatic; text is sent to Google.
- Mock interview generation also uses Gemini through Firebase AI Logic;
  selected skills are sent to Google to generate four questions.
- Communication DNA displays an explicitly labelled illustrative profile.
- Growth Plan uses a fixed seven-day template with your chosen goal.
- With Firebase configured, email/password and Google authentication use
  Firebase. Forgot password sends a Firebase reset email. Sessions and the
  growth plan sync through Firestore, scoped to the signed-in UID.
- Without Firebase config, sign-up and sign-in use browser-only demo accounts.
  Their passwords are salted and hashed, but accounts cannot be shared across
  devices and clearing browser storage removes them. Do not reuse another
  service's password in demo mode.

## 9. Enable Gemini AI features

Hindi Bridge translation and skill-based interview questions use Gemini through
Firebase AI Logic's Gemini Developer API. The selected `gemini-4-hydrogen`
model currently has a no-billing tier, subject to Google's quotas and
availability. Text submitted for translation and selected interview skills are
sent to Google for processing.

1. From the project folder, provision Firebase AI Logic for the configured
   Firebase project:

   ```powershell
   npx -y firebase-tools@latest init ailogic
   ```

2. For a deployed site, register the web app with Firebase App Check using the
   reCAPTCHA Enterprise provider and put its public site key in `appCheckSiteKey`
   in `firebase-config.js`. Local development uses a debug token instead.
3. Ensure App Check enforcement is enabled for Firebase AI Logic in the Firebase
   Console. Reload the app, sign in, then use Hindi Bridge or generate interview
   questions from the Mock Interview page.

On `localhost` and `127.0.0.1`, the app enables App Check debug mode
automatically. On the first AI request, copy the debug token printed
in the browser console and register it in Firebase Console under **Security >
App Check > Apps > Manage debug tokens**, then retry. Never commit a debug
token or add localhost to a production reCAPTCHA key. For other domains, set
the real reCAPTCHA Enterprise site key in `firebase-config.js`. App Check is
required; without a registered debug token or production site key, AI requests
will fail.
Mock interviews accept one to five skills and generate four questions per
request.

## 10. Next stage for the full AI project

Connect the feedback form to an AI service through a backend. Review and test
the prototype Firestore rules before sharing the app broadly.

## Checks

JavaScript syntax and browser checks cover the email form, local demo
sign-up/sign-in, saved practice, growth-plan persistence, and sample progress
separation. The Firestore Rules Playground confirmed same-UID access and denied
access for a different UID. Google sign-in was verified on localhost;
email/password sign-in and password-reset delivery still need live account
testing. Firebase AI Logic and App Check require the setup above and were not
provisioned or live-tested here. The Cloud preview service failed during the
original site build.
