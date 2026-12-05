# Azerta

Azerta is a static, browser-only messenger. It uses Firebase Authentication, Cloud Firestore and Firebase Storage, with WebRTC media and Firestore documents for call signaling. It has no application server or build step.

## Files

```text
index.html       App screens and accessible controls
style.css        Responsive dark glass UI and animations
firebase.js      Firebase configuration and SDK initialization
app.js           Authentication, chat, uploads, presence and WebRTC
firestore.rules  Firestore access control
storage.rules    Chat image access control
README.md        Setup and operating notes
```

## Firebase setup

1. Open the Firebase project `azerta-1111` in the Firebase console. `firebase.js` already contains the requested web app configuration.
2. In **Authentication → Sign-in method**, enable **Email/Password** and **Google**. Add the domain you use to run/host the app under **Authentication → Settings → Authorized domains**. For local development, use `localhost`.
3. Create a **Cloud Firestore** database. In **Firestore → Rules**, paste the complete contents of `firestore.rules` and publish.
4. In **Storage**, create a default bucket. In **Storage → Rules**, paste the complete contents of `storage.rules` and publish.
5. Serve these files from a static web origin, for example with VS Code Live Server, or any static-file host. Open the served `index.html`; ES modules and browser media devices do not work correctly from a `file://` URL. Calls require `localhost` or HTTPS, and users must allow microphone/camera access.
6. Open the app in two browsers (or browser profiles), create accounts with different nicknames, then search for a nickname to start a conversation. Try text, image, and audio/video calls.

The app creates its Firestore documents as users interact with it; no seed data or Cloud Functions are needed. It uses:

| Collection | Purpose |
| --- | --- |
| `users/{uid}` | Private profile, including Firebase Auth email and online status. A user can read/write only their own profile. |
| `userDirectory/{uid}` | Nickname, display name, avatar and presence fields used for authenticated user search and chat display. It intentionally contains no email. |
| `usernameClaims/{nickname}` | Unique nickname ownership. |
| `chats/{sortedUid1_sortedUid2}` | Two-person conversation metadata, latest message and per-user unread counts. |
| `chats/{chatId}/messages/{messageId}` | Messages, image URLs and read receipts. |
| `chats/{chatId}/typing/{uid}` | Temporary typing status. |
| `calls/{callId}` | WebRTC offer/answer, participants and call state. Candidate documents live under `offerCandidates` and `answerCandidates`. |

Security rules are important: do not leave Firestore or Storage in test mode. The rules permit authenticated users to search the public directory, but keep email addresses in each user's private `users/{uid}` document. Calls and image files are restricted to the chat's participants.

## Nicknames and account sign-in

Firebase's browser email/password provider requires an email address, while this app's sign-in form asks for a nickname. To keep the interface email-free and avoid a public nickname-to-real-email lookup, the app maps each nickname to an internal Firebase Auth address (`nickname@azerta.local`). The profile still has an `email` field; for nickname accounts, its value is that internal address. Google accounts use their Google email, which is only readable by the account owner under these rules.

Consequences of this design:

- Use the **Google** button to sign into Google accounts; Google users cannot use nickname/password unless they separately create a password account.
- Nickname accounts do not have a real email address for verification, password reset, or account recovery. Keep the password safe.
- If real email-based recovery is required, add an email field and implement an email-based sign-in/recovery flow instead of the internal nickname mapping.

## Static and free-tier notes

The app itself has no server and no paid third-party dependency. Firebase products have free quotas, but Firebase may require a billing account/Blaze plan to provision or use Cloud Storage for some projects, regions, or newly created buckets. Check the project's current Storage requirements before enabling uploads; if billing is not acceptable and the project requires Blaze, Firebase Storage uploads cannot be used for that project under a strict no-billing constraint.

## Calls

Calls are peer-to-peer. Firestore carries only call metadata and signaling candidates; audio/video flows between the two browsers. The included Google STUN servers work for many ordinary networks, but STUN alone cannot connect peers behind every strict NAT/firewall. If calls fail on those networks, configure a TURN service and add its ICE server credentials to `callConfiguration` in `app.js`; the app does not bundle or operate a TURN server. Both browsers need a modern WebRTC-capable browser, a secure origin, and camera/microphone permission.
