import { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WebView } from "react-native-webview";

import {
  readMapSelection,
  type RegionMapPickerProps,
} from "@/utils/map-selection";

function getPageUrl(): string | null {
  const value =
    process.env.EXPO_PUBLIC_MAP_PAGE_URL?.trim();

  if (!value) return null;

  try {
    const url = new URL(value);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

export default function RegionMapPicker({
  onSelect,
}: RegionMapPickerProps) {
  const [error, setError] = useState("");
  const pageUrl = getPageUrl();

  if (!pageUrl) {
    return (
      <Text style={styles.error}>
        모바일 지도 주소가 없어요. .env.local의
        EXPO_PUBLIC_MAP_PAGE_URL을 설정해 주세요.
      </Text>
    );
  }

  const expected = new URL(pageUrl);

  function isMapPage(value: string): boolean {
    try {
      const url = new URL(value);
      return (
        url.origin === expected.origin &&
        url.pathname === expected.pathname &&
        url.search === expected.search
      );
    } catch {
      return false;
    }
  }

  return (
    <View>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}

      <View style={styles.frame}>
        <WebView
          source={{ uri: pageUrl }}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          setSupportMultipleWindows={false}
          originWhitelist={[expected.origin]}
          onShouldStartLoadWithRequest={(request) =>
            request.url === "about:blank" ||
            isMapPage(request.url)
          }
          onMessage={(event) => {
            if (!isMapPage(event.nativeEvent.url)) return;

            const selected = readMapSelection(
              event.nativeEvent.data,
            );

            if (selected) onSelect(selected);
          }}
          onError={() =>
            setError(
              "지도 페이지에 연결하지 못했어요. 웹 서버 실행 상태와 지도 주소를 확인해 주세요.",
            )
          }
          onHttpError={(event) => {
            setError(
              `지도 페이지 요청 실패 (${event.nativeEvent.statusCode})`,
            );
          }}
          renderLoading={() => (
            <View style={styles.loading}>
              <ActivityIndicator color="#124E46" />
            </View>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    height: 610,
    overflow: "hidden",
    borderRadius: 14,
    marginTop: 12,
  },
  webview: {
    flex: 1,
    backgroundColor: "#F0FAF6",
  },
    loading: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F0FAF6",
    },
  error: {
    marginTop: 12,
    color: "#A43737",
    fontSize: 13,
    lineHeight: 21,
  },
});