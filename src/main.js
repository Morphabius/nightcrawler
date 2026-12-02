import Phaser from 'phaser';
import CastleScene from './CastleScene.js';
import TrainingScene from './TrainingScene.js';

const config = {
    type: Phaser.AUTO,
    width: 1024,
    height: 768,
    parent: 'game-container',
    backgroundColor: '#06040c',
    pixelArt: true,
    input: {
        gamepad: true
    },
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 1024,
        height: 768
    },
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 1200 },
            debug: false
        }
    },
    scene: [CastleScene, TrainingScene]
};

const game = new Phaser.Game(config);

function updateSceneButtons(activeKey) {
    document.querySelectorAll('[data-scene]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.scene === activeKey);
    });
}

window.switchGameScene = (targetKey) => {
    ['CastleScene', 'TrainingScene'].forEach((key) => {
        if (key !== targetKey && game.scene.isActive(key)) {
            game.scene.stop(key);
        }
    });
    if (!game.scene.isActive(targetKey)) {
        game.scene.start(targetKey);
    }
    updateSceneButtons(targetKey);
};

document.querySelectorAll('[data-scene]').forEach((btn) => {
    btn.addEventListener('click', () => {
        window.switchGameScene(btn.dataset.scene);
        btn.blur();
    });
});

const toggleHintBtn = document.getElementById('toggle-controls');
const controlsPanel = document.getElementById('controls-panel');
if (toggleHintBtn && controlsPanel) {
    toggleHintBtn.addEventListener('click', () => {
        controlsPanel.classList.toggle('collapsed');
        toggleHintBtn.textContent = controlsPanel.classList.contains('collapsed')
            ? 'Controles ▾'
            : 'Controles ▴';
        toggleHintBtn.blur();
    });
}

updateSceneButtons('CastleScene');
