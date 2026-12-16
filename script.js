(() => {
  const STARTING_BANKROLL = 1000;
  const RESHUFFLE_THRESHOLD = 15;
  const DEALER_DRAW_DELAY_MS = 380;

  const SUITS = ["♠", "♥", "♦", "♣"];
  const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const FACE_VALUES = {
    "2": 2,
    "3": 3,
    "4": 4,
    "5": 5,
    "6": 6,
    "7": 7,
    "8": 8,
    "9": 9,
    "10": 10,
    J: 10,
    Q: 10,
    K: 10,
    A: 11,
  };

  const els = {
    bankrollValue: document.getElementById("bankroll-value"),
    betValue: document.getElementById("bet-value"),
    deckCount: document.getElementById("deck-count"),
    resetBtn: document.getElementById("reset-btn"),
    dealerScore: document.getElementById("dealer-score"),
    dealerCards: document.getElementById("dealer-cards"),
    playerScore: document.getElementById("player-score"),
    playerCards: document.getElementById("player-cards"),
    statusBanner: document.getElementById("status-banner"),
    bettingControls: document.getElementById("betting-controls"),
    playingControls: document.getElementById("playing-controls"),
    roundOverControls: document.getElementById("round-over-controls"),
    chipButtons: Array.from(document.querySelectorAll("[data-chip]")),
    allInBtn: document.getElementById("all-in-btn"),
    clearBetBtn: document.getElementById("clear-bet-btn"),
    dealBtn: document.getElementById("deal-btn"),
    hitBtn: document.getElementById("hit-btn"),
    standBtn: document.getElementById("stand-btn"),
    doubleBtn: document.getElementById("double-btn"),
    rebetBtn: document.getElementById("rebet-btn"),
    newBetBtn: document.getElementById("new-bet-btn"),
    rebuyBtn: document.getElementById("rebuy-btn"),
  };

  const state = {
    bankroll: STARTING_BANKROLL,
    bet: 0,
    lastBet: 0,
    deck: [],
    playerHand: [],
    dealerHand: [],
    hideHoleCard: true,
    phase: "betting", // "betting" | "playing" | "dealer" | "roundOver"
    statusText: "Place a bet below to start a hand.",
    statusTone: "", // "" | "win" | "lose" | "push"
    dealerTimer: null,
  };

  function createShuffledDeck() {
    const cards = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ rank, suit });
      }
    }
    for (let i = cards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }

  function dealCard() {
    if (state.deck.length === 0) {
      state.deck = createShuffledDeck();
    }
    return state.deck.pop();
  }

  function handValue(hand) {
    let total = 0;
    let aces = 0;
    for (const card of hand) {
      total += FACE_VALUES[card.rank];
      if (card.rank === "A") {
        aces += 1;
      }
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces -= 1;
    }
    return total;
  }

  function isBlackjack(hand) {
    return hand.length === 2 && handValue(hand) === 21;
  }

  function isBust(hand) {
    return handValue(hand) > 21;
  }

  function formatMoney(amount) {
    const rounded = Math.round(amount * 100) / 100;
    if (Number.isInteger(rounded)) {
      return `$${rounded.toLocaleString("en-US")}`;
    }
    return `$${rounded.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function clearDealerTimer() {
    if (state.dealerTimer !== null) {
      window.clearTimeout(state.dealerTimer);
      state.dealerTimer = null;
    }
  }

  function createCardElement(card, faceDown = false) {
    const el = document.createElement("div");
    if (faceDown) {
      el.className = "card face-down";
      el.setAttribute("aria-label", "Face-down card");
      return el;
    }

    const isRed = card.suit === "♥" || card.suit === "♦";
    el.className = isRed ? "card red" : "card";
    el.setAttribute("aria-label", `${card.rank} of ${card.suit}`);

    const topCorner = document.createElement("div");
    topCorner.className = "card-corner";
    topCorner.innerHTML = `<span>${card.rank}</span><span>${card.suit}</span>`;

    const center = document.createElement("div");
    center.className = "card-center";
    center.textContent = card.suit;

    const bottomCorner = document.createElement("div");
    bottomCorner.className = "card-corner bottom";
    bottomCorner.innerHTML = `<span>${card.rank}</span><span>${card.suit}</span>`;

    el.append(topCorner, center, bottomCorner);
    return el;
  }

  function renderHands() {
    els.dealerCards.innerHTML = "";
    state.dealerHand.forEach((card, index) => {
      const faceDown = state.hideHoleCard && index === 1;
      els.dealerCards.appendChild(createCardElement(card, faceDown));
    });

    els.playerCards.innerHTML = "";
    state.playerHand.forEach((card) => {
      els.playerCards.appendChild(createCardElement(card, false));
    });

    if (state.dealerHand.length === 0) {
      els.dealerScore.textContent = "—";
    } else if (state.hideHoleCard) {
      els.dealerScore.textContent = `${FACE_VALUES[state.dealerHand[0].rank]} + ?`;
    } else {
      els.dealerScore.textContent = String(handValue(state.dealerHand));
    }

    els.playerScore.textContent =
      state.playerHand.length === 0 ? "—" : String(handValue(state.playerHand));
  }

  function renderControls() {
    const showBetting = state.phase === "betting";
    const showPlaying = state.phase === "playing";
    const showRoundOver = state.phase === "roundOver";

    els.bettingControls.classList.toggle("hidden", !showBetting);
    els.playingControls.classList.toggle("hidden", !showPlaying);
    els.roundOverControls.classList.toggle("hidden", !showRoundOver);

    els.chipButtons.forEach((btn) => {
      const value = Number(btn.dataset.chip);
      btn.disabled = !showBetting || state.bankroll < value;
    });

    els.allInBtn.disabled = !showBetting || state.bankroll <= 0;
    els.clearBetBtn.disabled = !showBetting || state.bet <= 0;
    els.dealBtn.disabled = !showBetting || state.bet <= 0;

    const canDouble =
      showPlaying && state.playerHand.length === 2 && state.bankroll >= state.bet;
    els.hitBtn.disabled = !showPlaying;
    els.standBtn.disabled = !showPlaying;
    els.doubleBtn.disabled = !canDouble;

    const outOfChips = state.bankroll < 1;
    const canRebet = state.lastBet > 0 && state.bankroll >= state.lastBet;
    els.rebetBtn.classList.toggle("hidden", !canRebet);
    els.rebetBtn.textContent = `Rebet ${formatMoney(state.lastBet)} & Deal`;
    els.newBetBtn.classList.toggle("hidden", outOfChips);
    els.rebuyBtn.classList.toggle("hidden", !outOfChips);
  }

  function render() {
    els.bankrollValue.textContent = formatMoney(state.bankroll);
    els.betValue.textContent = formatMoney(state.bet);
    els.deckCount.textContent = String(state.deck.length);

    els.statusBanner.textContent = state.statusText;
    els.statusBanner.className = state.statusTone
      ? `status-banner ${state.statusTone}`
      : "status-banner";

    renderHands();
    renderControls();
  }

  function setBet(newBet) {
    if (state.phase !== "betting") {
      return;
    }
    const clamped = Math.max(0, Math.min(newBet, state.bankroll + state.bet));
    state.bankroll = Math.round((state.bankroll + state.bet - clamped) * 100) / 100;
    state.bet = clamped;
    state.statusText =
      state.bet > 0 ? "Ready to deal!" : "Place a bet below to start a hand.";
    state.statusTone = "";
    render();
  }

  function finishRound() {
    const playerBJ = isBlackjack(state.playerHand);
    const dealerBJ = isBlackjack(state.dealerHand);
    const playerTotal = handValue(state.playerHand);
    const dealerTotal = handValue(state.dealerHand);

    let payout = 0;
    if (playerBJ && dealerBJ) {
      payout = state.bet;
      state.statusText = "Both have Blackjack! Push.";
      state.statusTone = "push";
    } else if (playerBJ) {
      const profit = Math.round(state.bet * 1.5 * 100) / 100;
      payout = state.bet + profit;
      state.statusText = `Blackjack! You win ${formatMoney(profit)}.`;
      state.statusTone = "win";
    } else if (dealerBJ) {
      payout = 0;
      state.statusText = `Dealer has Blackjack. You lose ${formatMoney(state.bet)}.`;
      state.statusTone = "lose";
    } else if (isBust(state.playerHand)) {
      payout = 0;
      state.statusText = `You busted! You lose ${formatMoney(state.bet)}.`;
      state.statusTone = "lose";
    } else if (isBust(state.dealerHand)) {
      payout = state.bet * 2;
      state.statusText = `Dealer busted! You win ${formatMoney(state.bet)}.`;
      state.statusTone = "win";
    } else if (playerTotal > dealerTotal) {
      payout = state.bet * 2;
      state.statusText = `You win ${formatMoney(state.bet)}!`;
      state.statusTone = "win";
    } else if (playerTotal < dealerTotal) {
      payout = 0;
      state.statusText = `Dealer wins. You lose ${formatMoney(state.bet)}.`;
      state.statusTone = "lose";
    } else {
      payout = state.bet;
      state.statusText = "Push! Your bet is returned.";
      state.statusTone = "push";
    }

    state.bankroll = Math.round((state.bankroll + payout) * 100) / 100;
    state.bet = 0;
    state.phase = "roundOver";

    if (state.bankroll < 1) {
      state.statusText += " Out of chips!";
    }

    render();
  }

  function runDealerTurn() {
    state.phase = "dealer";
    state.hideHoleCard = false;
    state.statusText = "Dealer's turn...";
    state.statusTone = "";
    render();

    function stepDealer() {
      if (handValue(state.dealerHand) < 17) {
        state.dealerHand.push(dealCard());
        render();
        state.dealerTimer = window.setTimeout(stepDealer, DEALER_DRAW_DELAY_MS);
        return;
      }
      state.dealerTimer = null;
      finishRound();
    }

    state.dealerTimer = window.setTimeout(stepDealer, DEALER_DRAW_DELAY_MS);
  }

  function startRound() {
    if (state.bet <= 0) {
      return;
    }

    clearDealerTimer();

    if (state.deck.length < RESHUFFLE_THRESHOLD) {
      state.deck = createShuffledDeck();
    }

    state.lastBet = state.bet;
    state.playerHand = [];
    state.dealerHand = [];
    state.hideHoleCard = true;

    for (let i = 0; i < 2; i += 1) {
      state.playerHand.push(dealCard());
      state.dealerHand.push(dealCard());
    }

    if (isBlackjack(state.playerHand) || isBlackjack(state.dealerHand)) {
      state.hideHoleCard = false;
      finishRound();
      return;
    }

    state.phase = "playing";
    state.statusText =
      state.bankroll >= state.bet ? "Hit, Stand, or Double?" : "Hit or Stand?";
    state.statusTone = "";
    render();
  }

  function hit() {
    if (state.phase !== "playing") {
      return;
    }

    state.playerHand.push(dealCard());
    const total = handValue(state.playerHand);

    if (total > 21) {
      state.hideHoleCard = false;
      finishRound();
      return;
    }

    if (total === 21) {
      runDealerTurn();
      return;
    }

    state.statusText = "Hit or Stand?";
    render();
  }

  function stand() {
    if (state.phase !== "playing") {
      return;
    }
    runDealerTurn();
  }

  function doubleDown() {
    if (state.phase !== "playing" || state.playerHand.length !== 2 || state.bankroll < state.bet) {
      return;
    }

    state.bankroll = Math.round((state.bankroll - state.bet) * 100) / 100;
    state.bet *= 2;
    state.playerHand.push(dealCard());

    if (isBust(state.playerHand)) {
      state.hideHoleCard = false;
      finishRound();
      return;
    }

    runDealerTurn();
  }

  function prepareNextBet() {
    clearDealerTimer();
    state.playerHand = [];
    state.dealerHand = [];
    state.hideHoleCard = true;
    state.phase = "betting";
    state.statusText = "Place a bet below to start a hand.";
    state.statusTone = "";
    render();
  }

  function rebetAndDeal() {
    if (state.phase !== "roundOver" || state.lastBet <= 0 || state.bankroll < state.lastBet) {
      return;
    }
    state.bankroll = Math.round((state.bankroll - state.lastBet) * 100) / 100;
    state.bet = state.lastBet;
    startRound();
  }

  function resetGame() {
    clearDealerTimer();
    state.bankroll = STARTING_BANKROLL;
    state.bet = 0;
    state.lastBet = 0;
    state.deck = createShuffledDeck();
    state.playerHand = [];
    state.dealerHand = [];
    state.hideHoleCard = true;
    state.phase = "betting";
    state.statusText = "Place a bet below to start a hand.";
    state.statusTone = "";
    render();
  }

  els.chipButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const amount = Number(btn.dataset.chip);
      setBet(state.bet + amount);
    });
  });

  els.allInBtn.addEventListener("click", () => {
    setBet(state.bet + Math.floor(state.bankroll));
  });

  els.clearBetBtn.addEventListener("click", () => {
    setBet(0);
  });

  els.dealBtn.addEventListener("click", startRound);
  els.hitBtn.addEventListener("click", hit);
  els.standBtn.addEventListener("click", stand);
  els.doubleBtn.addEventListener("click", doubleDown);
  els.rebetBtn.addEventListener("click", rebetAndDeal);
  els.newBetBtn.addEventListener("click", prepareNextBet);
  els.rebuyBtn.addEventListener("click", resetGame);
  els.resetBtn.addEventListener("click", resetGame);

  resetGame();
})();
