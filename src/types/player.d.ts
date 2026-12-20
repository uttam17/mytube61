import type { YouTubePlayer } from 'react-youtube';

declare global {
  interface Window {
    __powerHourPlayer?: YouTubePlayer | null;
    lastAdvanceTime?: number;
    webkitRequestFullscreen?: () => Promise<void> | void;
  }

  interface Document {
    webkitFullscreenElement?: Element | null;
  }

  interface HTMLElement {
    webkitRequestFullscreen?: () => Promise<void> | void;
  }
}

export {};
