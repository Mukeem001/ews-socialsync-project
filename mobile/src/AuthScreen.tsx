import { useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiRequest, responseError } from "./api";
import { Card, Notice, PrimaryButton, useUiStyles } from "./ui";
import { useTheme } from "./ThemeContext";
import type { ThemeColors } from "./theme";

type AuthMode = "login" | "register";

export default function AuthScreen({
  onAuthenticated,
  initialError = "",
}: {
  onAuthenticated: () => Promise<void>;
  initialError?: string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const uiStyles = useUiStyles();
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);

  async function submit() {
    setError("");
    if (mode === "register" && !name.trim()) {
      setError("Enter your name to create an account.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    if (mode === "register" && password.length < 12) {
      setError("Use a password with at least 12 characters.");
      return;
    }

    setBusy(true);
    try {
      const response = await apiRequest(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...(mode === "register" ? { name: name.trim() } : {}),
          email: email.trim(),
          password,
        }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await onAuthenticated();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to connect to SocialSync.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandMark}>
          <Text style={styles.brandGlyph}>S</Text>
        </View>
        <Text style={styles.brand}>SocialSync</Text>
        <Text style={styles.heading}>
          {mode === "login" ? "Your socials, in sync." : "Create your account"}
        </Text>
        <Text style={styles.description}>
          {mode === "login"
            ? "Sign in to plan, create, and manage your social content."
            : "One workspace for your social accounts and content."}
        </Text>

        <Card style={styles.formCard}>
          {error ? <Notice tone="error">{error}</Notice> : null}
          {mode === "register" ? (
            <View>
              <Text style={uiStyles.fieldLabel}>Name</Text>
              <TextInput
                autoComplete="name"
                autoCapitalize="words"
                maxLength={80}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor={colors.muted}
                returnKeyType="next"
                style={uiStyles.field}
                value={name}
              />
            </View>
          ) : null}
          <View>
            <Text style={uiStyles.fieldLabel}>Email</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              maxLength={254}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.muted}
              returnKeyType="next"
              style={uiStyles.field}
              value={email}
            />
          </View>
          <View>
            <Text style={uiStyles.fieldLabel}>Password</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              onChangeText={setPassword}
              onSubmitEditing={() => void submit()}
              placeholder="At least 12 characters"
              placeholderTextColor={colors.muted}
              returnKeyType="go"
              secureTextEntry
              style={uiStyles.field}
              value={password}
            />
            {mode === "login" ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  Alert.alert(
                    "Password reset unavailable",
                    "Password reset has not been set up for this SocialSync account yet. Please contact your administrator.",
                  )
                }
                style={styles.forgotPassword}
              >
                <Text style={styles.forgotPasswordText}>Forgot password?</Text>
              </Pressable>
            ) : null}
          </View>
          <PrimaryButton
            busy={busy}
            label={mode === "login" ? "Sign in" : "Create account"}
            onPress={() => void submit()}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setMode((current) => (current === "login" ? "register" : "login"));
              setError("");
            }}
            style={styles.switchMode}
          >
            <Text style={styles.switchText}>
              {mode === "login"
                ? "New to SocialSync? "
                : "Already have an account? "}
              <Text style={styles.switchAction}>
                {mode === "login" ? "Create account" : "Sign in"}
              </Text>
            </Text>
          </Pressable>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 36,
    backgroundColor: colors.background,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  brandMark: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: colors.purple,
    marginBottom: 12,
  },
  brandGlyph: { color: "#FFFFFF", fontSize: 24, fontWeight: "800" },
  brand: { color: colors.purple, fontSize: 13, fontWeight: "700" },
  heading: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.8,
    marginTop: 24,
  },
  description: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    maxWidth: 320,
  },
  formCard: { marginTop: 25, padding: 18, gap: 16 },
  forgotPassword: { alignSelf: "flex-end", paddingTop: 10, paddingBottom: 2 },
  forgotPasswordText: { color: colors.purple, fontSize: 13, fontWeight: "700" },
  switchMode: { alignItems: "center", paddingVertical: 4 },
  switchText: { color: colors.muted, fontSize: 13 },
  switchAction: { color: colors.purple, fontWeight: "700" },
  });
}
