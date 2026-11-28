import { GameEngine } from './game/GameEngine';

const container = document.getElementById('game-container')!;
const engine = new GameEngine(container);

document.getElementById('btn-start')!.addEventListener('click', () => {
  engine.startNewGame();
});

document.getElementById('btn-resume')!.addEventListener('click', () => {
  engine.resumeGame();
});

document.getElementById('btn-restart-pause')!.addEventListener('click', () => {
  engine.startNewGame();
});

document.getElementById('btn-retry')!.addEventListener('click', () => {
  engine.startNewGame();
});

const sensSlider = document.getElementById('sens-slider') as HTMLInputElement;
const sensVal = document.getElementById('sens-val')!;
sensSlider.addEventListener('input', () => {
  const v = parseFloat(sensSlider.value);
  sensVal.textContent = v.toFixed(1);
  engine.setSensitivity(v);
});
