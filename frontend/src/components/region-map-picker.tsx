import { useRef, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { WebView } from "react-native-webview";

import {
  readMapSelection,
  type RegionMapPickerProps,
} from "@/utils/map-selection";

function getMapPage(): URL | null {
  const value = process.env.EXPO_PUBLIC_MAP_PAGE_URL?.trim();

  if (!value) return null;

  try {
    const url = new URL(value);

    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

const page = getMapPage();

function isMapPage(value: string): boolean {
  if (!page) return false;

  try {
    const url = new URL(value);

    return (
      url.origin === page.origin &&
      url.pathname === page.pathname &&
      url.search === page.search
    );
  } catch {
    return false;
  }
}

// 앱 안에서 지도와 목록이 차지하는 높이를 조절해
// ‘이 위치 선택’ 버튼이 목록 아래에 보이도록 합니다.
const mobileLayout = `
  (() => {
    const mapElement = document.getElementById("map");

    if (!mapElement || document.getElementById("gather-mobile-layout")) {
      return;
    }

    const style = document.createElement("style");
    style.id = "gather-mobile-layout";

    style.textContent = [
      "html, body { height: 100%; margin: 0; }",
      "body { display: flex; flex-direction: column; box-sizing: border-box; padding: 10px; }",
      "#search-form, #confirm { flex: 0 0 auto; }",
      "#status { min-height: 0; max-height: 38px; margin: 6px 0; overflow-y: auto; }",
      "#map { flex: 1 1 0; min-height: 0; }",
      "#results { flex: 0 0 30%; max-height: none; min-height: 0; overflow-y: auto; margin-top: 6px; }",
      "#results:empty { display: none; }",
      "#confirm { min-height: 44px; margin-top: 6px; }"
    ].join(" ");

    document.head.appendChild(style);

    const form = document.getElementById("search-form");
    const query = document.getElementById("query");

    if (form && query) {
      form.addEventListener("submit", () => query.blur());
    }

    if (typeof ResizeObserver === "function") {
      new ResizeObserver(() => {
        if (
          typeof map !== "undefined" &&
          map &&
          typeof map.relayout === "function"
        ) {
          map.relayout();
        }
      }).observe(mapElement);
    }
  })();

  true;
`;

export default function RegionMapPicker({
  onSelect,
}: RegionMapPickerProps) {
  const { height } = useWindowDimensions();
  const pageVerified = useRef(false);
  const [error, setError] = useState("");

  if (!page) {
    return (
      <Text style={styles.error}>
        앱의 지도 주소를 확인해 주세요.
      </Text>
    );
  }

  const origin = page.origin;
  const frameHeight = Math.max(
    320,
    Math.min(460, Math.round(height * 0.65)),
  );

  return (
    <View>
      <View style={[styles.frame, { height: frameHeight }]}>
        <WebView
          source={{ uri: page.href }}
          originWhitelist={[origin]}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          nestedScrollEnabled
          setSupportMultipleWindows={false}
          injectedJavaScript={mobileLayout}
          onShouldStartLoadWithRequest={({ url }) =>
            url === "about:blank" || isMapPage(url)
          }
          onLoadStart={() => {
            pageVerified.current = false;
            setError("");
          }}
          onLoad={({ nativeEvent }) => {
            pageVerified.current = isMapPage(nativeEvent.url);
          }}
          onMessage={({ nativeEvent }) => {
            const { url, data } = nativeEvent;

            const androidOriginOnly =
              Platform.OS === "android" &&
              (url === origin || url === origin + "/");

            if (
              !pageVerified.current ||
              (!isMapPage(url) && !androidOriginOnly)
            ) {
              setError("지도 주소를 확인하지 못했어요. 지도를 다시 열어 주세요.");
              return;
            }

            const selected = readMapSelection(data);

            if (!selected) {
              setError("장소 정보를 읽지 못했어요. 다른 검색 결과를 선택해 주세요.");
              return;
            }

            setError("");
            onSelect(selected);
          }}
          onError={() => {
            pageVerified.current = false;
            setError("지도 페이지를 열지 못했어요.");
          }}
          onHttpError={({ nativeEvent }) => {
            if (isMapPage(nativeEvent.url)) {
              setError(
                `지도 페이지 요청에 실패했어요. (${nativeEvent.statusCode})`,
              );
            }
          }}
        />
      </View>

      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    marginTop: 12,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#F0FAF6",
  },
  error: {
    marginTop: 8,
    color: "#A43737",
    fontSize: 13,
    lineHeight: 20,
  },
});