// Test helper: pretend the player is signed in so soft-gates don't redirect.

import { useAuthSession } from "./session";

export function signInForTests(userId = "u-you"): void {
  useAuthSession.setState({ token: "test-jwt", userId, cookieSession: true });
}

export function signOutForTests(): void {
  useAuthSession.setState({ token: "", userId: "", cookieSession: false });
}
