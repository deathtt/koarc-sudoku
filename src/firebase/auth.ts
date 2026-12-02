// src/firebase/auth.ts
import {
  GoogleAuthProvider,
  OAuthProvider,
  signInWithCredential,
  signInWithCustomToken,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import * as AppleAuthentication from "expo-apple-authentication";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import { auth, isFirebaseConfigured } from "./config";
import { Platform } from "react-native";

WebBrowser.maybeCompleteAuthSession();

const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const googleAndroidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
const discordClientId = process.env.EXPO_PUBLIC_DISCORD_CLIENT_ID;
const discordAuthUrl = process.env.EXPO_PUBLIC_DISCORD_AUTH_URL;
const redirectUri = AuthSession.makeRedirectUri({ scheme: "koarcsudoku", path: "oauth" });

function requireFirebase() {
  if (!isFirebaseConfigured) {
    throw new Error("Firebase is not configured. Add the EXPO_PUBLIC_FIREBASE_* values and rebuild the app.");
  }
}

// ---------- Google Sign-In ----------
export function useGoogleSignIn() {
  const nativeClientId = Platform.OS === "ios" ? googleIosClientId : googleAndroidClientId;
  const clientId = Platform.OS === "web" ? googleWebClientId : nativeClientId;
  const [request, , promptAsync] = AuthSession.useAuthRequest(
    clientId
      ? {
          clientId,
          scopes: ["openid", "profile", "email"],
          redirectUri,
          responseType: "id_token",
          extraParams: { nonce: "koarc-sudoku" },
        }
      : null,
    { authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth" }
  );

  async function signInWithGoogle() {
    requireFirebase();
    if (Platform.OS === "web") {
      // Firebase handles the browser redirect/popup and provider configuration.
      return signInWithPopup(auth, new GoogleAuthProvider());
    }
    if (!clientId) {
      throw new Error(`Google ${Platform.OS} OAuth client ID is missing. Set EXPO_PUBLIC_GOOGLE_${Platform.OS === "ios" ? "IOS" : "ANDROID"}_CLIENT_ID.`);
    }
    if (!request) throw new Error("Google sign-in is still initializing. Please try again.");
    const result = await promptAsync();
    if (result.type !== "success" || !result.params.id_token) {
      throw new Error("Google sign-in was cancelled or failed. Check the OAuth redirect URI and client ID.");
    }
    const credential = GoogleAuthProvider.credential(result.params.id_token);
    return signInWithCredential(auth, credential);
  }

  return { signInWithGoogle, request };
}

// ---------- Apple Sign-In (iOS only) ----------
export async function signInWithApple() {
  requireFirebase();
  if (Platform.OS !== "ios") throw new Error("Apple Sign-In is only available on iOS.");
  const appleCredential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });
  const provider = new OAuthProvider("apple.com");
  const credential = provider.credential({ idToken: appleCredential.identityToken ?? undefined });
  return signInWithCredential(auth, credential);
}

// ---------- Discord Sign-In ----------
export function useDiscordSignIn() {
  const [request, , promptAsync] = AuthSession.useAuthRequest(
    discordClientId
      ? {
          clientId: discordClientId,
          scopes: ["identify", "email"],
          redirectUri,
          responseType: "code",
        }
      : null,
    { authorizationEndpoint: "https://discord.com/api/oauth2/authorize" }
  );

  async function signInWithDiscord() {
    requireFirebase();
    if (!discordClientId) throw new Error("Discord OAuth is not configured. Set EXPO_PUBLIC_DISCORD_CLIENT_ID and register this app's redirect URI with Discord.");
    if (!discordAuthUrl) throw new Error("Discord sign-in backend URL is missing. Set EXPO_PUBLIC_DISCORD_AUTH_URL to the deployed discordAuth function URL.");
    if (!request) throw new Error("Discord sign-in is still initializing. Please try again.");

    const result = await promptAsync();
    if (result.type !== "success" || !result.params.code) {
      throw new Error("Discord sign-in was cancelled or failed. Check the registered redirect URI.");
    }

    const response = await fetch(discordAuthUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: result.params.code, redirectUri }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.firebaseToken) {
      throw new Error(payload.error || `Discord sign-in backend returned HTTP ${response.status}.`);
    }
    return signInWithCustomToken(auth, payload.firebaseToken);
  }

  return { signInWithDiscord, request };
}

export function signOut() {
  return firebaseSignOut(auth);
}

export function subscribeToAuthChanges(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}
