(() => {
  const MOVES = {
    rock: { emoji: '✊', label: 'ROCK', beats: 'scissors' },
    paper: { emoji: '✋', label: 'PAPER', beats: 'rock' },
    scissors: { emoji: '✌', label: 'SCISSORS', beats: 'paper' },
  };
  const MOVE_KEYS = ['rock', 'paper', 'scissors'];

  const el = (id) => document.getElementById(id);
  const soundToggle = el('sound-toggle');
  const soundOnIcon = soundToggle?.querySelector('.sound-on-icon');
  const soundOffIcon = soundToggle?.querySelector('.sound-off-icon');
  const targetSelect = el('target-score-select');
  const targetLabel = el('target-label');
  const playerScoreEl = el('player-score');
  const computerScoreEl = el('computer-score');
  const roundCounterEl = el('round-counter');
  const streakEl = el('streak-indicator');
  const statusEl = el('status-message');
  const playerIconEl = el('player-icon');
  const playerLabelEl = el('player-label');
  const computerIconEl = el('computer-icon');
  const computerLabelEl = el('computer-label');
  const resetBtn = el('reset-match-btn');
  const historySummaryEl = el('history-summary');
  const historyListEl = el('history-list');
  const modalEl = el('match-modal');
  const modalBadgeEl = el('modal-badge');
  const modalHeadlineEl = el('modal-headline');
  const modalDescEl = el('modal-description');
  const modalStatsEl = el('modal-stats');
  const modalPlayAgainBtn = el('modal-play-again-btn');
  const confettiCanvas = el('confetti-canvas');
  const choiceButtons = Array.from(document.querySelectorAll('.choice-btn'));

  let soundEnabled = true;
  let audioCtx = null;
  let targetScore = Number(targetSelect?.value || 5);
  let playerScore = 0;
  let computerScore = 0;
  let round = 1;
  let streak = 0;
  let bestStreak = 0;
  let draws = 0;
  let matchOver = false;
  let history = [];

  function playTone(freq, duration = 0.09, type = 'sine') {
    if (!soundEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio restrictions
    }
  }

  function launchConfetti() {
    if (!confettiCanvas) return;
    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
    const colors = ['#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#38bdf8'];
    const particles = Array.from({ length: 90 }, () => ({
      x: Math.random() * confettiCanvas.width,
      y: -20 - Math.random() * 140,
      vx: (Math.random() - 0.5) * 4,
      vy: 3 + Math.random() * 4,
      size: 5 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.2,
    }));

    let frame = 0;
    function tick() {
      ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      frame += 1;
      if (frame < 120) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
    requestAnimationFrame(tick);
  }

  function updateTargetLabel() {
    if (!targetLabel) return;
    if (targetScore >= 999) {
      targetLabel.innerHTML = '<span class="highlight">ENDLESS</span> SURVIVAL MODE';
    } else {
      targetLabel.innerHTML = `FIRST TO <span class="highlight">${targetScore}</span> WINS THE MATCH`;
    }
  }

  function renderHistory() {
    const total = history.length;
    if (historySummaryEl) {
      historySummaryEl.textContent = `Total: ${total} | Wins: ${playerScore} | Draws: ${draws} | Losses: ${computerScore}`;
    }
    if (!historyListEl) return;
    if (total === 0) {
      historyListEl.innerHTML = '<div class="empty-history">Rounds will appear here as you play.</div>';
      return;
    }
    historyListEl.innerHTML = history
      .slice(0, 20)
      .map(
        (item) =>
          `<div class="history-row ${item.outcome}">` +
          `<span>Round ${item.round}: ${MOVES[item.player].emoji} ${MOVES[item.player].label} vs ${MOVES[item.computer].emoji} ${MOVES[item.computer].label}</span>` +
          `<strong>${item.outcome === 'win' ? 'WIN' : item.outcome === 'loss' ? 'LOSS' : 'DRAW'}</strong>` +
          `</div>`
      )
      .join('');
  }

  function updateUI() {
    if (playerScoreEl) playerScoreEl.textContent = String(playerScore);
    if (computerScoreEl) computerScoreEl.textContent = String(computerScore);
    if (roundCounterEl) roundCounterEl.textContent = `ROUND ${round}`;
    if (streakEl) {
      if (streak >= 2) {
        streakEl.style.display = 'inline-block';
        streakEl.textContent = `🔥 Streak: ${streak}`;
      } else {
        streakEl.style.display = 'none';
      }
    }
    choiceButtons.forEach((btn) => {
      btn.disabled = matchOver;
    });
    renderHistory();
  }

  function showMatchModal(playerWon) {
    matchOver = true;
    updateUI();
    if (!modalEl) return;
    modalBadgeEl.textContent = playerWon ? '🏆 MATCH COMPLETED' : '🤖 AI VICTORY';
    modalHeadlineEl.textContent = playerWon ? 'MATCH WON!' : 'MATCH LOST';
    modalHeadlineEl.style.color = playerWon ? 'var(--accent-cyan)' : 'var(--accent-rose)';
    modalDescEl.textContent = playerWon
      ? `You reached ${targetScore} wins first! Outstanding strategy.`
      : `The AI Bot reached ${targetScore} wins first. Ready for a rematch?`;
    modalStatsEl.textContent = `Final Score: ${playerScore} - ${computerScore} | Rounds: ${history.length} | Best Streak: ${bestStreak}`;
    modalEl.classList.add('active');
    modalEl.setAttribute('aria-hidden', 'false');
    if (playerWon) {
      playTone(660, 0.14);
      setTimeout(() => playTone(880, 0.2), 110);
      launchConfetti();
    } else {
      playTone(220, 0.24, 'triangle');
    }
  }

  function playRound(playerMove) {
    if (matchOver || !MOVES[playerMove]) return;
    const computerMove = MOVE_KEYS[Math.floor(Math.random() * MOVE_KEYS.length)];

    if (playerIconEl) playerIconEl.textContent = MOVES[playerMove].emoji;
    if (playerLabelEl) playerLabelEl.textContent = MOVES[playerMove].label;
    if (computerIconEl) computerIconEl.textContent = MOVES[computerMove].emoji;
    if (computerLabelEl) computerLabelEl.textContent = MOVES[computerMove].label;

    let outcome = 'draw';
    if (playerMove === computerMove) {
      draws += 1;
      streak = 0;
      if (statusEl) statusEl.textContent = `Draw! Both chose ${MOVES[playerMove].label}.`;
      playTone(380, 0.08);
    } else if (MOVES[playerMove].beats === computerMove) {
      outcome = 'win';
      playerScore += 1;
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
      if (statusEl) statusEl.textContent = `You win Round ${round}! ${MOVES[playerMove].label} beats ${MOVES[computerMove].label}.`;
      playTone(540, 0.11);
    } else {
      outcome = 'loss';
      computerScore += 1;
      streak = 0;
      if (statusEl) statusEl.textContent = `Computer wins Round ${round}! ${MOVES[computerMove].label} beats ${MOVES[playerMove].label}.`;
      playTone(260, 0.12, 'sawtooth');
    }

    history.unshift({ round, player: playerMove, computer: computerMove, outcome });
    round += 1;
    updateUI();

    if (targetScore < 999) {
      if (playerScore >= targetScore) showMatchModal(true);
      else if (computerScore >= targetScore) showMatchModal(false);
    }
  }

  function resetMatch() {
    playerScore = 0;
    computerScore = 0;
    round = 1;
    streak = 0;
    bestStreak = 0;
    draws = 0;
    matchOver = false;
    history = [];
    if (playerIconEl) playerIconEl.textContent = '?';
    if (playerLabelEl) playerLabelEl.textContent = 'READY';
    if (computerIconEl) computerIconEl.textContent = '?';
    if (computerLabelEl) computerLabelEl.textContent = 'WAITING';
    if (statusEl) statusEl.textContent = 'Choose your move to begin.';
    if (modalEl) {
      modalEl.classList.remove('active');
      modalEl.setAttribute('aria-hidden', 'true');
    }
    updateUI();
  }

  choiceButtons.forEach((btn) => {
    btn.addEventListener('click', () => playRound(btn.dataset.move));
  });

  resetBtn?.addEventListener('click', resetMatch);
  modalPlayAgainBtn?.addEventListener('click', resetMatch);

  targetSelect?.addEventListener('change', (e) => {
    targetScore = Number(e.target.value || 5);
    updateTargetLabel();
    resetMatch();
  });

  soundToggle?.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    if (soundOnIcon) soundOnIcon.style.display = soundEnabled ? 'block' : 'none';
    if (soundOffIcon) soundOffIcon.style.display = soundEnabled ? 'none' : 'block';
  });

  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    const key = e.key.toLowerCase();
    if (key === '1' || key === 'r') playRound('rock');
    else if (key === '2' || key === 'p') playRound('paper');
    else if (key === '3' || key === 's') playRound('scissors');
    else if (key === 'enter' && matchOver) resetMatch();
  });

  updateTargetLabel();
  updateUI();
})();
