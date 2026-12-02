'use strict';

const motionButton = document.querySelector('.graph-motion');
const graphPreview = motionButton.closest('.graph-preview');

graphPreview.dataset.motion = 'playing';
motionButton.hidden = false;

motionButton.addEventListener('click', () => {
  const wasPaused = graphPreview.dataset.motion === 'paused';
  graphPreview.dataset.motion = wasPaused ? 'playing' : 'paused';
  motionButton.textContent = wasPaused ? 'Pausar animação' : 'Retomar animação';
});
