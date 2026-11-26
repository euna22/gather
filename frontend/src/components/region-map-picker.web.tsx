import { useEffect, useRef } from "react";

import {
  readMapSelection,
  type RegionMapPickerProps,
} from "@/utils/map-selection";

export default function RegionMapPicker({
  onSelect,
}: RegionMapPickerProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (
        event.origin !== window.location.origin ||
        event.source !== frameRef.current?.contentWindow
      ) {
        return;
      }

      const selected = readMapSelection(event.data);

      if (selected) onSelect(selected);
    }

    window.addEventListener("message", receive);

    return () => {
      window.removeEventListener("message", receive);
    };
  }, [onSelect]);

  return (
    <iframe
      ref={frameRef}
      title="카카오 지도 지역 검색"
      src="/kakao-picker.html"
      style={{
        display: "block",
        width: "100%",
        height: 610,
        marginTop: 12,
        border: "1px solid #D5E8E0",
        borderRadius: 14,
        background: "#F0FAF6",
      }}
    />
  );
}