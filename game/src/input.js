'use strict';
/* Tide of Gold — keyboard and mouse.
   Held keys steer and fire; W/S and Q/E/R are edge-triggered so one press
   means one sail change, one side swap, one drink of rum. A click on the sea
   sets a course the helm then follows. */

const Input = {
  keys: {},
  pressed: {},
  steerX: null,
  steerY: null,

  get left() { return !!this.keys['KeyA'] || !!this.keys['ArrowLeft']; },
  get right() { return !!this.keys['KeyD'] || !!this.keys['ArrowRight']; },
  get up() { return !!this.keys['KeyW'] || !!this.keys['ArrowUp']; },
  get down() { return !!this.keys['KeyS'] || !!this.keys['ArrowDown']; },
  get fire() { return !!this.keys['Space']; },

  /* Consume one edge-triggered press. */
  take: function (code) {
    if (this.pressed[code]) {
      this.pressed[code] = false;
      return true;
    }
    return false;
  },

  attach: function (canvas) {
    window.addEventListener('keydown', (ev) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
        ev.preventDefault();
      }
      if (!ev.repeat) this.pressed[ev.code] = true;
      this.keys[ev.code] = true;
      if (window.AudioSys) window.AudioSys.ensure();
    });
    window.addEventListener('keyup', (ev) => {
      this.keys[ev.code] = false;
    });
    window.addEventListener('blur', () => {
      this.keys = {};
    });
    canvas.addEventListener('pointerdown', (ev) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.steerX = (ev.clientX - rect.left) * scaleX;
      this.steerY = (ev.clientY - rect.top) * scaleY;
      if (window.AudioSys) window.AudioSys.ensure();
    });
  },
};
