import { useEffect, useState } from 'react';

export interface DeviceInfo {
  isMobile: boolean;
  isTouch: boolean;
  isPortrait: boolean;
  /** True for phones and tablets in BOTH portrait and landscape; strictly false on desktop. */
  isHandheld: boolean;
}

export function useDeviceInfo(): DeviceInfo {
  const getInfo = (): DeviceInfo => {
    if (typeof window === 'undefined') {
      return { isMobile: false, isTouch: false, isPortrait: false, isHandheld: false };
    }
    const width = window.innerWidth;
    const height = window.innerHeight;
    const isTouch =
      'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const minDim = Math.min(width, height);
    const maxDim = Math.max(width, height);
    // Identifies phones and tablets across portrait & landscape without affecting desktops/laptops
    const isHandheld = isTouch && minDim <= 1024 && maxDim <= 1366;
    // Ensures landscape phones (e.g. 844×390, 932×430) retain mobile UI & compact 2-col sheet
    const isMobile = width <= 768 || (isTouch && height <= 560);
    return {
      isMobile,
      isTouch,
      isPortrait: height > width,
      isHandheld,
    };
  };

  const [info, setInfo] = useState<DeviceInfo>(getInfo);

  useEffect(() => {
    const handleResize = () => setInfo(getInfo());
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return info;
}
