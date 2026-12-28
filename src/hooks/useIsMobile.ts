import { useEffect, useState } from "react";

const MOBILE_QUERY = "(max-width: 767px)";
const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile/i;

function detectMobile(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent ?? "";
  if (MOBILE_UA.test(ua)) return true;
  return window.matchMedia(MOBILE_QUERY).matches;
}

/**
 * true на мобильных устройствах (Android/iOS) и на узких экранах,
 * где приложение отображает MobileLayout.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(detectMobile);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(detectMobile());
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return isMobile;
}
