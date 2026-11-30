import './style.css';
import Phaser from 'phaser';
import { installControls } from './input';
import { PlayScene } from './play';

installControls();

const parent = document.getElementById('game');
if (!parent) throw new Error('Missing #game');

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  width: 240,
  height: 160,
  backgroundColor: '#1a2144',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  banner: false,
  audio: { noAudio: true },
  input: {
    keyboard: false,
    mouse: false,
    touch: false,
    gamepad: false,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 240,
    height: 160,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 880 },
      fixedStep: true,
    },
  },
  scene: [PlayScene],
});

const refresh = () => game.scale.refresh();
const observer = new ResizeObserver(refresh);
observer.observe(parent);
requestAnimationFrame(refresh);
