import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Platform, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BACKEND_URL } from "@/config/api";
import { saveToken } from "@/utils/token";

export default function LoginScreen() {
  const router = useRouter();

  const handleSocialLogin = async (
    provider: "google" | "kakao"
  ) => {
    try {
      // 웹에서는 기존 로그인 방식 유지
      if(Platform.OS === "web") {
        window.location.href = `${BACKEND_URL}/oauth2/authorization/${provider}`;
        return;
      }

      // 앱에서는 앱 전용 OAuth 시작 주소 사용
      const authUrl = `${BACKEND_URL}/api/auth/mobile/${provider}`;

      // OAuth 성공 후 앱으로 돌아올 주소
      const redirectUrl = "gather://login-callback";

      const result = await WebBrowser.openAuthSessionAsync(
        authUrl,
        redirectUrl
      );

      if(result.type !== "success" || !result.url) {
        return;
      }

      // 딥링크 URL에서 JWT 추출
      const callbackUrl = new URL(result.url);
      const params = new URLSearchParams(
        callbackUrl.hash.startsWith("#")
          ? callbackUrl.hash.substring(1)
          : callbackUrl.hash
      );

      const accessToken = params.get("accessToken");

      if(!accessToken) {
        throw new Error("로그인 토큰을 받지 못했습니다.");
      }

      // JWT를 기기에 저장
      await saveToken(accessToken);

      // 로그인 완료 후 홈으로 이동
      router.replace("/home");

    } catch(error) {
      console.error("소셜 로그인 오류:", error);

      Alert.alert(
        "로그인 실패",
        error instanceof Error
          ? error.message
          : "로그인 중 오류가 발생했습니다."
      );
    }
  };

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
