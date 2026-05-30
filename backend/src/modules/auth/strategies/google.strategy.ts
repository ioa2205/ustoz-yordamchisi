// Placeholder. Google OAuth is implemented manually via `GoogleAuthService`
// rather than `passport-google-oauth20` because we need fine-grained control
// of the one-time-use `state` parameter (stored in Redis with a 10 min TTL).
// Phase 4's frontend hits `GET /auth/google/url` → `GET /auth/google/callback`
// directly; passport's reply-helper indirection isn't worth the extra surface.
export {}
