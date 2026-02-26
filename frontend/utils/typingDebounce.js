class TypingDebounce {
  constructor() {
    this.typingStates = new Map(); // { chatId: { isTyping, timeout } }
    this.TYPING_TIMEOUT = 3000; // Stop showing typing indicator after 3 seconds of inactivity
  }

  startTyping(chatId, userId, onStart) {
    const state = this.typingStates.get(chatId) || {};

    if (!state.isTyping) {
      state.isTyping = true;
      console.log(`[TypingDebounce] User ${userId} started typing in ${chatId}`);
      if (onStart) {
        onStart();
      }
    }

    if (state.timeout) {
      clearTimeout(state.timeout);
    }

    state.timeout = setTimeout(() => {
      this.stopTyping(chatId, userId, () => {});
    }, this.TYPING_TIMEOUT);

    this.typingStates.set(chatId, state);
  }

  stopTyping(chatId, userId, onStop) {
    const state = this.typingStates.get(chatId);

    if (state) {
      if (state.timeout) {
        clearTimeout(state.timeout);
      }

      if (state.isTyping) {
        state.isTyping = false;
        console.log(`[TypingDebounce] User ${userId} stopped typing in ${chatId}`);
        if (onStop) {
          onStop();
        }
      }

      this.typingStates.set(chatId, state);
    }
  }

  isUserTyping(chatId) {
    const state = this.typingStates.get(chatId);
    return state ? state.isTyping : false;
  }

  cleanup(chatId) {
    const state = this.typingStates.get(chatId);
    if (state && state.timeout) {
      clearTimeout(state.timeout);
    }
    this.typingStates.delete(chatId);
  }

  cleanupAll() {
    for (const [chatId, state] of this.typingStates.entries()) {
      if (state.timeout) {
        clearTimeout(state.timeout);
      }
    }
    this.typingStates.clear();
  }

  resetTyping(chatId) {
    const state = this.typingStates.get(chatId);
    if (state) {
      if (state.timeout) {
        clearTimeout(state.timeout);
      }
      state.isTyping = false;
      state.timeout = null;
      this.typingStates.set(chatId, state);
    }
  }
}

const typingDebounce = new TypingDebounce();
export default typingDebounce;
