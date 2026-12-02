import { WORLD } from './world-config.js';
import { audio } from './audio.js';

export class HUD {
  constructor() {
    this.livesElem = document.getElementById('hud-lives');
    this.bugsElem = document.getElementById('hud-bugs');
    this.coinsElem = document.getElementById('hud-coins');
    this.altitudeElem = document.getElementById('hud-altitude');
    this.interactPrompt = document.getElementById('interact-prompt');
    this.interactBtn = document.getElementById('btn-interact-npc');
    this.bossBarContainer = document.getElementById('boss-health-container');
    this.bossBarFill = document.getElementById('boss-health-fill');
    this.dialogueBox = document.getElementById('n64-dialogue-box');
    this.dialogueText = document.getElementById('dialogue-content');
    this.dialogueSpeaker = document.getElementById('dialogue-speaker');
    this.dialogueHint = this.dialogueBox ? this.dialogueBox.querySelector('.dialogue-hint') : null;
    this.victoryScreen = document.getElementById('victory-screen');
    this.gameOverScreen = document.getElementById('game-over-screen');
    this.jumpCharge = document.getElementById('jump-charge');
    this.jumpChargeFill = document.getElementById('jump-charge-fill');
    this.jumpChargeLabel = document.getElementById('jump-charge-label');

    this.currentSpeaker = '';
    this.currentText = '';
    this.textIndex = 0;
    this.typewriterTimer = null;
    this.isTyping = false;
    this.dialogueQueue = [];
    this.onDialogueClose = null;
    this.onDialogueNext = null;
    this.lastDismissedKey = null;
    this.activeNearNpc = null;

    if (this.interactBtn) {
      this.interactBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.interactBtn.blur();
        if (this.activeNearNpc && this.dialogueBox.style.display !== 'flex') {
          this.activeNearNpc.interact(this);
        }
      });
    }

    if (this.dialogueBox) {
      this.dialogueBox.addEventListener('click', (e) => {
        e.stopPropagation();
        this.advanceDialogue();
      });
    }
  }

  update(player, level, boss) {
    if (this.jumpCharge) {
      const showChargeBar = player.isChargingJump && player.chargeTime >= 0.12;
      const ratio = Math.min(Math.max(0, player.chargeTime - 0.1) / 0.35, 1);
      this.jumpCharge.hidden = !showChargeBar;
      this.jumpCharge.setAttribute('aria-valuenow', Math.round(ratio * 100));
      this.jumpChargeFill.style.transform = `scaleX(${ratio})`;
      this.jumpChargeLabel.textContent = ratio >= 1 ? '¡SUELTA PARA SALTAR!' : 'CARGANDO SALTO';
    }
    // 1. Contador de vidas, bichos y monedas
    if (this.livesElem) this.livesElem.textContent = `x ${player.lives}`;
    if (this.bugsElem) this.bugsElem.textContent = `${player.bugsEaten % 10} / 10`;
    if (this.coinsElem) this.coinsElem.textContent = `x ${player.coins.toString().padStart(2, '0')}`;

    // La subida no abre conversaciones: E y espacio quedan para jugar.
    this.activeNearNpc = null;
    if (this.interactBtn) this.interactBtn.style.display = 'none';

    // 2. Altitud y sector del ascenso / progreso del río
    if (this.altitudeElem) {
      if (window.__game && window.__game.currentLevel === 3) {
        this.altitudeElem.textContent = '🚁 NIVEL 3: DESEMBOCADURA — ¡LANZA BASURA AL HELICÓPTERO!';
      } else if (window.__game && window.__game.currentLevel === 2) {
        const startZ = 8.0;
        const totalDist = 232.0;
        const distTraveled = Math.max(0, Math.min(totalDist, Math.round(startZ - player.position.z)));
        const pct = Math.min(100, Math.max(0, Math.round((distTraveled / totalDist) * 100)));
        let zone = "Orilla de Partida";
        if (player.position.z <= -218) zone = "¡META - SANTUARIO SAGRADO!";
        else if (player.position.z <= -158) zone = "El Gran Desfiladero y Rápidos Finales";
        else if (player.position.z <= -140) zone = "Islote Cascada (Checkpoint 2)";
        else if (player.position.z <= -78) zone = "Cañón de Troncos Inestables";
        else if (player.position.z <= -60) zone = "Islote Tortuga (Checkpoint 1)";
        else if (player.position.z <= 0) zone = "Rápidos de los Tres Troncos";

        this.altitudeElem.textContent = `🌊 RÍO: ${pct}% (${distTraveled}m/${Math.round(totalDist)}m) - ${zone}`;
      } else {
        const height = Math.max(0, Math.round(player.position.y));
        let zoneName = "Base del Tronco";
        if (height >= WORLD.SUMMIT_Y) zoneName = "¡CIMA - ZONA DEL EXTERMINADOR!";
        else if (height >= 82) zoneName = "La carrera de la copa";
        else if (height >= 62) zoneName = "Las balsas de lianas";
        else if (height >= 40) zoneName = "El puente de las tres hojas";
        else if (height > 32) zoneName = "Camino al Segundo Descanso";
        else if (height > 22) zoneName = "Sector Tuberías TALACORP";
        else if (height > 10) zoneName = "Hojas y Lianas de la Selva";

        this.altitudeElem.textContent = `ALT: ${Math.min(height, WORLD.TRUNK_HEIGHT)}/${WORLD.TRUNK_HEIGHT}m - ${zoneName}${player.fallDamageFlash > 0 ? ` · ¡CAÍDA! −${player.lastFallDamage}` : player.fallDamageUnlocked ? " · Caídas >8m: daño" : ""}`;
      }
      const potionTags = [];
      if (player.highJumpTimer > 0) potionTags.push(`🦘 Salto ${Math.ceil(player.highJumpTimer)}s`);
      if (player.hasWaterBounce) potionTags.push('💧 Agua 1x');
      if (player.hasRobotDisguise) potionTags.push('🤖 Disfraz');
      if (potionTags.length > 0) {
        this.altitudeElem.textContent += ` · ${potionTags.join(' · ')}`;
      }
    }

    // 3. Barra del Jefe si está activo (transform scaleX para 60fps sin reflows)
    const bossTitle = this.bossBarContainer?.querySelector('.boss-title');
    if (window.__game && window.__game.currentLevel === 3 && level) {
      if (level.bossState !== 'defeated') {
        this.bossBarContainer.style.display = 'block';
        if (bossTitle) {
          bossTitle.textContent = level.bossPhase === 2
            ? '🔥 PATO LEMUS - ¡MODO FURIA!'
            : 'PATO LEMUS - HELICÓPTERO TALACORP';
        }
        const ratio = Math.max(0, level.bossHp / level.bossMaxHp);
        this.bossBarFill.style.transform = `scaleX(${ratio})`;
      } else {
        this.bossBarContainer.style.display = 'none';
      }
    } else if (window.__game && window.__game.currentLevel === 2) {
      this.bossBarContainer.style.display = 'none';
    } else if (boss && boss.state !== 'dormant' && boss.state !== 'defeated' && (player.position.y >= WORLD.TRUNK_HEIGHT || (boss.hp < boss.maxHp && player.position.y >= WORLD.TRUNK_HEIGHT - 5))) {
      this.bossBarContainer.style.display = 'block';
      if (bossTitle) bossTitle.textContent = 'TALABOT TITÁN - SERIE 64';
      const ratio = Math.max(0, boss.hp / boss.maxHp);
      this.bossBarFill.style.transform = `scaleX(${ratio})`;
    } else {
      this.bossBarContainer.style.display = 'none';
    }
  }

  showDialogue(speaker, textOrLines, onClose = null, onNext = null) {
    const lines = Array.isArray(textOrLines) ? [...textOrLines] : [textOrLines];
    const initialText = lines.shift() || '';
    const dialogueKey = `${speaker}:::${initialText}`;

    // Si ya se está mostrando exactamente este diálogo (mismo orador y texto)
    if (this.dialogueBox.style.display === 'flex' && this.currentSpeaker === speaker && this.currentText === initialText) {
      return;
    }

    // Si este diálogo ya fue descartado o avanzado y la caja está cerrada, no reactivarlo en bucles de frame
    if (this.dialogueBox.style.display !== 'flex' && this.lastDismissedKey === dialogueKey) {
      return;
    }

    document.body.classList.add('in-dialogue');
    this.currentSpeaker = speaker;
    this.dialogueQueue = lines;
    this.onDialogueClose = onClose;
    this.onDialogueNext = onNext;

    if (this.dialogueSpeaker) this.dialogueSpeaker.textContent = speaker;
    if (this.interactBtn) this.interactBtn.style.display = 'none';
    this.dialogueBox.style.display = 'flex';

    this.startTypewriter(initialText);
  }

  startTypewriter(text) {
    this.currentText = text;
    this.textIndex = 0;
    this.dialogueText.textContent = '';
    this.isTyping = true;
    this.updateDialogueHint();

    if (this.typewriterTimer) clearInterval(this.typewriterTimer);

    this.typewriterTimer = setInterval(() => {
      if (this.textIndex < this.currentText.length) {
        this.dialogueText.textContent += this.currentText[this.textIndex];
        this.textIndex++;
        if (this.textIndex % 2 === 0) {
          audio.playBlab();
        }
      } else {
        clearInterval(this.typewriterTimer);
        this.typewriterTimer = null;
        this.isTyping = false;
        this.updateDialogueHint();
      }
    }, 28);
  }

  updateDialogueHint() {
    if (!this.dialogueHint) return;
    if (this.isTyping) {
      this.dialogueHint.textContent = '⏩ [ESPACIO: Omitir]';
    } else {
      const hasMore = (this.dialogueQueue && this.dialogueQueue.length > 0) || Boolean(this.onDialogueNext);
      this.dialogueHint.textContent = hasMore ? '▶ [ESPACIO: Siguiente]' : '▼ [ESPACIO: Continuar]';
    }
  }

  advanceDialogue() {
    if (this.dialogueBox.style.display !== 'flex') return;

    // 1. Si aún está escribiéndose letra por letra: COMPLETAR INMEDIATAMENTE
    if (this.isTyping) {
      if (this.typewriterTimer) {
        clearInterval(this.typewriterTimer);
        this.typewriterTimer = null;
      }
      this.textIndex = this.currentText.length;
      this.dialogueText.textContent = this.currentText;
      this.isTyping = false;
      audio.playBlab();
      this.updateDialogueHint();
      return;
    }

    // 2. Si ya está completo: PASAR AL SIGUIENTE TEXTO EN COLA
    if (this.dialogueQueue && this.dialogueQueue.length > 0) {
      const nextLine = this.dialogueQueue.shift();
      audio.playBlab();
      this.startTypewriter(nextLine);
      return;
    }

    // 3. Si no hay más texto en cola: avanzar de fase en cinemáticas o cerrar
    this.lastDismissedKey = `${this.currentSpeaker}:::${this.currentText}`;
    const nextCb = this.onDialogueNext;
    this.onDialogueNext = null;

    if (nextCb) {
      nextCb();
    } else {
      this.closeDialogue();
    }
  }

  closeDialogue() {
    document.body.classList.remove('in-dialogue');
    this.dialogueBox.style.display = 'none';
    if (this.typewriterTimer) {
      clearInterval(this.typewriterTimer);
      this.typewriterTimer = null;
    }
    this.isTyping = false;
    this.dialogueQueue = [];
    if (this.onDialogueClose) {
      const cb = this.onDialogueClose;
      this.onDialogueClose = null;
      cb();
    }
  }

  showGameOver(onRestart, onContinue) {
    this.gameOverScreen.style.display = 'flex';
    const continueBtn = document.getElementById('btn-continue-checkpoint');
    const isFinalBoss = Boolean(window.__game && window.__game.currentLevel === 3);
    if (continueBtn) {
      continueBtn.style.display = isFinalBoss ? 'none' : 'inline-block';
      continueBtn.onclick = () => {
        this.gameOverScreen.style.display = 'none';
        if (onContinue) onContinue();
      };
    }
    const restartBtn = document.getElementById('btn-restart');
    restartBtn.onclick = () => {
      this.gameOverScreen.style.display = 'none';
      if (onRestart) onRestart();
    };
  }

  showVictory(options = {}) {
    this.victoryScreen.style.display = 'flex';
    const victoryLevel = typeof options === 'object' ? (options.level || 1) : 1;
    const title = this.victoryScreen.querySelector('h1');
    const story = this.victoryScreen.querySelector('.story-card');
    const restartBtn = document.getElementById('btn-victory-restart');
    let nextBtn = document.getElementById('btn-victory-next-level');
    let shopBtn = document.getElementById('btn-victory-shop');

    if (!nextBtn) {
      nextBtn = document.createElement('button');
      nextBtn.id = 'btn-victory-next-level';
      nextBtn.className = 'btn-n64';
      nextBtn.style.background = '#27ae60';
      nextBtn.style.borderColor = '#2ecc71';
      nextBtn.style.marginBottom = '10px';
      if (restartBtn && restartBtn.parentNode) {
        restartBtn.parentNode.insertBefore(nextBtn, restartBtn);
      }
    }

    if (!shopBtn) {
      shopBtn = document.createElement('button');
      shopBtn.id = 'btn-victory-shop';
      shopBtn.className = 'btn-n64';
      shopBtn.style.background = '#7c3aed';
      shopBtn.style.borderColor = '#c084fc';
      shopBtn.style.marginBottom = '10px';
      shopBtn.textContent = '🧪 TIENDA DEL PANTANO';
      if (restartBtn && restartBtn.parentNode) {
        restartBtn.parentNode.insertBefore(shopBtn, restartBtn);
      }
    }

    if (victoryLevel === 3) {
      shopBtn.style.display = 'none';
      nextBtn.style.display = 'none';
      if (title) title.innerHTML = `¡VICTORIA TOTAL!<br><span style="font-size: 16px; color: #f1c40f;">¡GRACIAS POR JUGAR!</span>`;
      if (story) story.innerHTML = `¡Increíble, Frogbert! Derribaste a Pato Lemus con la misma basura de TALACORP. ¡El pantano queda a salvo!<br><br><strong style="color:#facc15;">DJX Games</strong> <span style="color:#94a3b8;">powered by</span> <strong style="color:#2ecc71;">Bonilla Corps</strong><br>Créditos: <strong>Dany • Jules • Xander</strong>`;
      if (restartBtn) {
        restartBtn.textContent = '🏠 REGRESAR AL INICIO';
        restartBtn.onclick = () => {
          this.victoryScreen.style.display = 'none';
          if (options.onReturnToMenu) options.onReturnToMenu();
        };
      }
    } else if (victoryLevel === 2) {
      nextBtn.style.display = 'inline-block';
      shopBtn.style.display = 'inline-block';
      shopBtn.onclick = () => {
        this.victoryScreen.style.display = 'none';
        if (options.onOpenShop) options.onOpenShop();
      };
      if (title) title.innerHTML = `¡NIVEL 2 COMPLETADO!<br><span style="font-size: 16px; color: #f1c40f;">¡HAS CRUZADO EL RÍO CONTAMINADO!</span>`;
      if (story) story.innerHTML = `¡Extraordinario, Frogbert! Llegaste al Santuario al final del río, pero Pato Lemus sobrevuela la desembocadura en su helicóptero.<br><strong>¡Agarra basura del río y lánzasela para derribarlo!</strong>`;
      nextBtn.textContent = '🚁 CONTINUAR AL NIVEL 3 (PATO LEMUS)';
      nextBtn.onclick = () => {
        this.victoryScreen.style.display = 'none';
        if (options.onNextLevel) options.onNextLevel();
      };
      if (restartBtn) {
        restartBtn.textContent = '🌊 REPETIR NIVEL 2 (RÍO)';
        restartBtn.onclick = () => {
          this.victoryScreen.style.display = 'none';
          if (options.onReplayLevel2) options.onReplayLevel2();
        };
      }
    } else {
      nextBtn.style.display = 'inline-block';
      shopBtn.style.display = 'inline-block';
      shopBtn.onclick = () => {
        this.victoryScreen.style.display = 'none';
        if (options.onOpenShop) options.onOpenShop();
      };
      if (title) title.innerHTML = `¡NIVEL 1 COMPLETADO!<br><span style="font-size: 16px; color: #f1c40f;">EL EXTERMINADOR HA CAÍDO</span>`;
      if (story) story.innerHTML = `¡Gran trabajo, Frogbert! Talabot Titán ha caído al vacío, pero TALACORP ha bloqueado el cauce del río con troncos.<br><strong>¡Avanza río abajo saltando de tronco en tronco hasta llegar al final del río!</strong>`;
      nextBtn.textContent = '🌊 CONTINUAR AL NIVEL 2 (EL RÍO)';
      nextBtn.onclick = () => {
        this.victoryScreen.style.display = 'none';
        if (options.onNextLevel) options.onNextLevel();
      };
      if (restartBtn) {
        restartBtn.textContent = '🔄 REPETIR NIVEL 1';
        restartBtn.onclick = () => {
          this.victoryScreen.style.display = 'none';
          if (typeof options === 'function') options();
          else if (options.onRestartLevel1) options.onRestartLevel1();
        };
      }
    }
  }
}
