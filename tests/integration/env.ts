// Test-only configuration. Never used outside the test runner.
process.env.DATABASE_URL ??= "postgres://study@localhost:5432/study_track_test";
process.env.BETTER_AUTH_SECRET ??= "test-secret-test-secret-test-secret-0123";
process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
process.env.GITHUB_CLIENT_ID ??= "test-client-id";
process.env.GITHUB_CLIENT_SECRET ??= "test-client-secret";
process.env.ALLOWED_GITHUB_IDS ??= "144957108";
