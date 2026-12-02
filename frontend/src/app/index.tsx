import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BACKEND_URL } from "@/config/api";

export default function LoginScreen() {
  const router = useRouter();

  function handleSocialLogin(provider: "google" | "kakao") {
    window.location.href = `${BACKEND_URL}/oauth2/authorization/${provider}`;
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.heroSection}>
          <Image
            source={require("@/assets/images/gather_logo.png")}
            style={styles.gatherLogo}
            contentFit="contain"
            accessibilityLabel="Gather 로고"
          />
          <ThemedText type="title" style={styles.brandName}>
            Gather
          </ThemedText>
          <ThemedText style={styles.title}>
            약속의 모든 결정을{"\n"}한곳에서
          </ThemedText>
          <ThemedText style={styles.description}>
            일정 조율부터 만남 지역, 함께 갈 장소까지{"\n"}
            친구들과 차근차근 정해요.
          </ThemedText>
        </ThemedView>

        <ThemedView style={styles.buttonSection}>
          <Pressable
            accessibilityRole="button"
            onPress={() => handleSocialLogin("google")}
            style={[styles.button, styles.googleButton]}
          >
            <Image
              source={require("../../assets/images/google_icon.png")}
              style={styles.providerIcon}
              contentFit="contain"
            />
            <ThemedText style={styles.buttonText}>구글로 계속하기</ThemedText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => handleSocialLogin("kakao")}
            style={[styles.button, styles.kakaoButton]}
          >
            <Image
              source={require("../../assets/images/kakao_icon.png")}
              style={styles.providerIcon}
              contentFit="contain"
            />
            <ThemedText style={styles.buttonText}>카카오로 계속하기</ThemedText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/joinmeeting", params: { mode: "guest" } })}
            style={[styles.button, styles.inviteButton]}
          >
            <Ionicons name="link-outline" size={20} color="#124E46" />
            <ThemedText style={[styles.buttonText, styles.inviteText]}>
              초대코드로 참여
            </ThemedText>
          </Pressable>
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#F0FAF6",
  },
  safeArea: {
    flex: 1,
    width: "100%",
    maxWidth: 440,
    paddingHorizontal: 24,
    paddingBottom: 35,
  },
  heroSection: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 32,
    backgroundColor: "#F0FAF6",
  },
  gatherLogo: {
    width: 128,
    height: 128,
    borderRadius: 32,
  },
  brandName: {
    fontSize: 28,
    color: "#124E46",
    textAlign: "center",
    marginTop: 5,
  },
  title: {
    fontSize: 26,
    lineHeight: 36,
    color: "#124E46",
    textAlign: "center",
    marginTop: 20,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: "#68756F",
    textAlign: "center",
    marginTop: 12,
  },
  buttonSection: {
    width: "100%",
    paddingTop: 24,
    backgroundColor: "#F0FAF6",
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  providerIcon: {
    width: 20,
    height: 20,
  },
  googleButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D8DFDB",
  },
  kakaoButton: {
    backgroundColor: "#FEE500",
    marginTop: 10,
  },
  inviteButton: {
    backgroundColor: "#DDF5ED",
    marginTop: 10,
  },
  buttonText: {
    color: "#19221E",
    fontSize: 16,
    fontWeight: "700",
  },
  inviteText: {
    color: "#124E46",
  },
});
