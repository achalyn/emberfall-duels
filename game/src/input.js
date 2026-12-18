// input.js — mouse and keyboard, translated into game commands.
//
// Clicks delegate on data-action attributes the render layer stamps onto
// cards, lanes and buttons, so re-rendering the table never loses a handler.
// Keyboard play is first-class: number keys pick a hand card, arrows move
// the lane focus, Enter plays, E ends the turn, H/P/M open help, pause and
// mute. Both routes funnel into the same command handler in main.js.

export function attachClicks(root, onCommand) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target || target.disabled) return;
    onCommand(target.dataset.action, target.dataset, event);
  });
}

const KEY_COMMANDS = {
  e: 'end-turn', E: 'end-turn', ' ': 'end-turn',
  h: 'help', H: 'help',
  p: 'pause', P: 'pause',
  m: 'mute', M: 'mute',
  Enter: 'confirm',
  ArrowLeft: 'lane-left',
  ArrowRight: 'lane-right',
  ArrowUp: 'lane-left',
  ArrowDown: 'lane-right',
  Escape: 'escape',
};

export function attachKeyboard(onCommand) {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^[1-8]$/.test(event.key)) {
      onCommand('select-card', { index: String(Number(event.key) - 1) }, event);
      return;
    }
    const command = KEY_COMMANDS[event.key];
    if (command) {
      if (event.key === ' ' || event.key.startsWith('Arrow')) event.preventDefault();
      onCommand(command, {}, event);
    }
  });
}
