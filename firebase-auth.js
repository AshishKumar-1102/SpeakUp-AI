(() => {
  const config = window.speakUpFirebaseConfig || {};
  const configured = ["apiKey", "authDomain", "projectId", "appId"].every(
    (key) => typeof config[key] === "string" && config[key].trim().length > 0,
  );
  const sdkVersion = "10.14.1";
  let firebasePromise;
  let recaptchaVerifier;
  let phoneConfirmation;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = () =>
        reject(
          new Error("Firebase SDK could not be loaded. Check your internet connection."),
        );
      document.head.append(script);
    });
  }

  async function getFirebase() {
    if (!configured)
      throw new Error("Complete the Firebase web config to enable this feature.");
    if (!firebasePromise) {
      firebasePromise = (async () => {
        await loadScript(
          `https://www.gstatic.com/firebasejs/${sdkVersion}/firebase-app-compat.js`,
        );
        await loadScript(
          `https://www.gstatic.com/firebasejs/${sdkVersion}/firebase-auth-compat.js`,
        );
        await loadScript(
          `https://www.gstatic.com/firebasejs/${sdkVersion}/firebase-firestore-compat.js`,
        );
        const app = window.firebase.apps.length
          ? window.firebase.app()
          : window.firebase.initializeApp(config);
        return {
          auth: app.auth(),
          authSdk: window.firebase.auth,
          db: app.firestore(),
          firestore: window.firebase.firestore,
        };
      })().catch((error) => {
        firebasePromise = null;
        throw error;
      });
    }
    return firebasePromise;
  }

  function userCollection(db, uid, collection) {
    if (!uid) throw new Error("A signed-in user is required.");
    return db.collection("users").doc(uid).collection(collection);
  }

  function clearPhoneVerification() {
    if (recaptchaVerifier) recaptchaVerifier.clear();
    recaptchaVerifier = null;
    phoneConfirmation = null;
  }

  window.speakUpFirebaseAuth = {
    configured,
    async prepare() {
      await getFirebase();
    },
    async signUp(email, password) {
      const { auth } = await getFirebase();
      const result = await auth.createUserWithEmailAndPassword(email, password);
      return result.user;
    },
    async signIn(email, password) {
      const { auth } = await getFirebase();
      const result = await auth.signInWithEmailAndPassword(email, password);
      return result.user;
    },
    async signInWithGoogle() {
      const { auth, authSdk } = await getFirebase();
      const provider = new authSdk.GoogleAuthProvider();
      const result = await auth.signInWithPopup(provider);
      return result.user;
    },
    async sendPhoneCode(phoneNumber, containerId) {
      const { auth, authSdk } = await getFirebase();
      clearPhoneVerification();
      recaptchaVerifier = new authSdk.RecaptchaVerifier(
        containerId,
        { size: "normal" },
        auth,
      );
      await recaptchaVerifier.render();
      phoneConfirmation = await auth.signInWithPhoneNumber(
        phoneNumber,
        recaptchaVerifier,
      );
    },
    async confirmPhoneCode(code) {
      if (!phoneConfirmation)
        throw new Error("Request a verification code before entering it.");
      const result = await phoneConfirmation.confirm(code);
      clearPhoneVerification();
      return result.user;
    },
    clearPhoneVerification,
    async sendPasswordReset(email) {
      const { auth } = await getFirebase();
      await auth.sendPasswordResetEmail(email);
    },
    async signOut() {
      const { auth } = await getFirebase();
      clearPhoneVerification();
      await auth.signOut();
    },
    async loadProgress(uid) {
      const { db } = await getFirebase();
      const sessions = userCollection(db, uid, "sessions");
      const plans = userCollection(db, uid, "growthPlans");
      const [sessionSnapshot, planSnapshot] = await Promise.all([
        sessions.orderBy("createdAt", "desc").limit(100).get(),
        plans.doc("current").get(),
      ]);
      const loadedSessions = sessionSnapshot.docs.map((snapshot) => {
        const data = snapshot.data();
        if (!data.createdAt || typeof data.createdAt.toDate !== "function")
          throw new Error("A saved practice session is missing its date.");
        return {
          type: data.type,
          question: data.question,
          answer: data.answer,
          score: data.score,
          date: data.createdAt.toDate().toISOString(),
        };
      });
      let plan = null;
      if (planSnapshot.exists) {
        const data = planSnapshot.data();
        if (typeof data.goal !== "string" || !Array.isArray(data.done))
          throw new Error("The saved growth plan has an invalid format.");
        plan = { goal: data.goal, done: data.done };
      }
      return { sessions: loadedSessions.reverse(), plan };
    },
    async saveSession(uid, session) {
      const { db, firestore } = await getFirebase();
      await userCollection(db, uid, "sessions").add({
        uid,
        type: session.type,
        question: session.question,
        answer: session.answer,
        score: session.score,
        createdAt: firestore.FieldValue.serverTimestamp(),
      });
    },
    async savePlan(uid, plan) {
      const { db, firestore } = await getFirebase();
      await userCollection(db, uid, "growthPlans")
        .doc("current")
        .set(
          {
            uid,
            goal: plan.goal,
            done: plan.done,
            updatedAt: firestore.FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
    },
    async clearSessions(uid) {
      const { db } = await getFirebase();
      const sessions = userCollection(db, uid, "sessions");
      while (true) {
        const snapshot = await sessions.limit(400).get();
        if (snapshot.empty) return;
        const batch = db.batch();
        snapshot.docs.forEach((document) => batch.delete(document.ref));
        await batch.commit();
      }
    },
    observe(onUser, onError) {
      getFirebase()
        .then(({ auth }) => auth.onAuthStateChanged(onUser, onError))
        .catch(onError);
    },
  };
})();
