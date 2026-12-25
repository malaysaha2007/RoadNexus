import { useColors } from "@/services/appTheme";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, AppState, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, signOut, useAccount } from "../../services/api";
import {
  cancelPrompt, requestRecovery, savePin, showPrompt, unlock, updateMethod, useLock, verifyPin,
  type Prompt,
} from "../../services/appLock";
import SettingsSection from "../settings/SettingsSection";
import SettingsRow from "../settings/SettingsRow";
import SettingsToggleRow from "../settings/SettingsToggleRow";
import { Field, LinkButton, useFormStyles } from "./FormUI";

export function LockSettings() {
  const { config } = useLock();
  if (Platform.OS === "web") return null;
  return (
    <SettingsSection title="APP SECURITY">
      <SettingsToggleRow icon="lock-closed-outline" title="App Lock"
        subtitle="Require a six-digit PIN when you open or return to RoadNexus on this phone."
        value={!!config} onValueChange={() => showPrompt(config ? "disable" : "enable")} />
      {config && <>
        <SettingsToggleRow icon="finger-print-outline" title="Biometric unlock"
          subtitle="Use a fingerprint or supported face recognition. Your PIN stays available."
          value={config.biometric} onValueChange={() => showPrompt("biometric")} />
        <SettingsRow icon="keypad-outline" title="Change app PIN" onPress={() => showPrompt("change")} />
        <SettingsRow icon="lock-closed-outline" title="Lock now" onPress={() => showPrompt("unlock")} />
      </>}
    </SettingsSection>
  );
}

export function LockOverlay() {
  const { prompt, generation, config } = useLock();
  if (!prompt) return null;
  return <LockModal prompt={prompt} generation={generation} biometric={!!config?.biometric} />;
}

type LockProps = { prompt: Prompt; generation: number; biometric: boolean };

function LockModal(props: LockProps) {
  const [shown, setShown] = useState(false);
  return (
    <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={cancelPrompt}
      onShow={() => setShown(true)}>
      <LockPanel key={props.generation} {...props} shown={shown} />
    </Modal>
  );
}

function LockPanel({ prompt, generation, biometric, shown }: LockProps & { shown: boolean }) {
  const COLORS = useColors();
  const s = useFormStyles();
  const account = useAccount();
  const [stage, setStage] = useState<"current" | "new" | "confirm">(prompt === "enable" ? "new" : "current");
  const [pin, setPin] = useState("");
  const [first, setFirst] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const isUnlock = prompt === "unlock";
  const [autoPending, setAutoPending] = useState(isUnlock && biometric);
  const attempted = useRef(false);

  // Wait for both the native modal and the foreground. The biometric dialog
  // itself can change AppState, so only start once per lock generation.
  useEffect(() => {
    if (!shown || !autoPending || attempted.current) return;
    function start(state: string | null | undefined) {
      if (state !== "active" || attempted.current) return;
      attempted.current = true;
      void unlock(generation).then(success => {
        if (success && account) void api("/auth/session").catch(() => undefined);
      }).catch(err => {
        setError(err instanceof Error ? err.message : "Use your app PIN to continue.");
      }).finally(() => setAutoPending(false));
    }
    const subscription = AppState.addEventListener("change", start);
    start(AppState.currentState);
    return () => subscription.remove();
  }, [shown, autoPending, generation, account]);

  async function submit(useBiometric = false) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      if (!useBiometric && pin.length !== 6) throw new Error("Enter all six digits.");
      if (isUnlock) {
        const success = await unlock(generation, useBiometric ? undefined : pin);
        if (success && account) void api("/auth/session").catch(() => undefined);
      } else if (stage === "current") {
        if (!await verifyPin(pin, generation)) return;
        if (prompt === "change") setStage("new");
        else await updateMethod(generation);
      } else if (stage === "new") {
        setFirst(pin);
        setStage("confirm");
      } else {
        if (pin !== first) {
          setFirst("");
          setStage("new");
          throw new Error("PINs did not match. Choose your PIN again.");
        }
        await savePin(pin, generation);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setPin("");
      working.current = false;
      setBusy(false);
    }
  }

  function recover() {
    Alert.alert("Reset your app PIN?",
      "This signs you out. Verify this account again by email to remove its lock, then set a new PIN in Settings.",
      [{ text: "Cancel", style: "cancel" }, {
        text: "Sign out", onPress: () => {
          requestRecovery();
          void signOut().catch(() => Alert.alert("Could not sign out", "Please try again."));
        },
      }]);
  }

  if (autoPending) return (
    <View style={[s.screen, { alignItems: "center", justifyContent: "center", gap: 16 }]}>
      <Ionicons name="finger-print-outline" size={50} color={COLORS.cyan} />
      <Text style={s.title}>Unlock RoadNexus</Text>
      <ActivityIndicator color={COLORS.cyan} />
    </View>
  );

  const title = isUnlock ? "RoadNexus is locked"
    : stage === "new" ? "Choose your app PIN"
    : stage === "confirm" ? "Confirm your PIN"
    : prompt === "change" ? "Change app PIN"
    : prompt === "disable" ? "Turn off App Lock"
    : biometric ? "Turn off biometrics" : "Enable biometrics";

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <View style={s.card}>
          <View style={s.body}>
            <View style={s.row}>
              <Ionicons name="lock-closed" color={COLORS.cyan} size={24} />
              <Text style={s.hint}>ROADNEXUS</Text>
            </View>
            <Text style={s.title}>{title}</Text>
            <Text style={s.copy}>{stage === "new" ? "Choose six digits just for RoadNexus on this phone."
              : stage === "confirm" ? "Enter the same six digits again."
              : isUnlock ? "Enter your app PIN to continue." : "Enter your current app PIN to confirm."}</Text>
            <Field label="App PIN" icon="keypad-outline" secureTextEntry keyboardType="number-pad"
              autoFocus={isUnlock && biometric} autoComplete="off" maxLength={6} value={pin} editable={!busy} style={{letterSpacing:8,fontSize:22}}
              onChangeText={value => setPin(value.replace(/\D/g, ""))} onSubmitEditing={() => submit()} />
            {!!error && <Text accessibilityRole="alert" style={s.alert}>{error}</Text>}
            <Pressable accessibilityRole="button" disabled={busy} style={s.action} onPress={() => submit()}>
              <Text style={s.actionText}>{busy ? "Please wait..." : isUnlock ? "Unlock" :
                stage === "confirm" ? "Save PIN" : stage === "current" && prompt === "disable" ? "Turn off" : "Continue"}</Text>
            </Pressable>
            {isUnlock && biometric && (
              <Pressable accessibilityRole="button" disabled={busy} style={[s.row, {justifyContent:"center", minHeight:48}]}
                onPress={() => submit(true)}>
                <Ionicons name="finger-print-outline" size={26} color={COLORS.cyan} />
                <Text style={s.link}>Use biometrics</Text>
              </Pressable>
            )}
            {isUnlock || stage === "current"
              ? <LinkButton title="Forgot PIN?" disabled={busy} onPress={recover} /> : null}
            {!isUnlock && <LinkButton title="Cancel" disabled={busy} onPress={cancelPrompt} />}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
