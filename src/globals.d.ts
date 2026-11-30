export {};

declare global {
  interface Window {
    __mallow?: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      grounded: boolean;
      puffs: number;
      paused: boolean;
    };
  }
}
