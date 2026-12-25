import { drawAvatar } from './avatar.js';

const fields = [
  ['Màu da', 'Sáng', 'Mật ong', 'Nâu', 'Nâu đậm'],
  ['Kiểu tóc', 'Mái xéo', 'Hai búi', 'Tóc bob', 'Tóc xoăn'],
  ['Nón', 'Không nón', 'Lưỡi trai', 'Len', 'Tai gấu'],
  ['Trang phục', 'Cổ điển', 'Cánh gió', 'Tia chớp', 'Sọc dọc']
];
const storageKey = 'volley-look';
const $ = id => document.getElementById(id);

function portrait(canvas, look, side, front = true, time = 1) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height * 0.92);
  const scale = canvas.height / 258;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#10182935';
  ctx.beginPath();
  ctx.ellipse(0, 0, 64, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  drawAvatar(ctx, look, side, front, time);
  ctx.restore();
}

export function thumbnail(look, side) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 136;
  canvas.setAttribute('aria-hidden', 'true');
  portrait(canvas, look, side);
  return canvas;
}

export function createWardrobe(onSave) {
  const dialog = $('wardrobe');
  let saved = 0;
  try {
    const value = Number(localStorage.getItem(storageKey));
    if (Number.isInteger(value) && value >= 0 && value <= 255) saved = value;
  } catch {}
  let draft = saved;
  let side = 0;
  let front = true;
  const choices = [];
  // Pack four independent two-bit choices into one byte for snapshots.
  fields.forEach(([title, ...names], field) => {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    group.append(legend);
    names.forEach((name, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      const canvas = thumbnail(saved, side);
      button.append(canvas, name);
      const shift = field * 2;
      const variant = () => (draft & ~(3 << shift)) | (index << shift);
      button.onclick = () => {
        draft = variant();
        refresh();
      };
      choices.push(() => {
        button.setAttribute('aria-pressed', String(variant() === draft));
        portrait(canvas, variant(), side);
      });
      group.append(button);
    });
    $('options').append(group);
  });

  function refresh() {
    for (const draw of choices) draw();
    $('turn').textContent = front ? 'Xem sau lưng' : 'Xem mặt trước';
  }

  function animate(time) {
    if (!dialog.open) return;
    portrait($('model'), draft, side, front, time / 1000);
    requestAnimationFrame(animate);
  }

  $('customize').onclick = () => {
    draft = saved;
    front = true;
    dialog.returnValue = 'cancel';
    refresh();
    dialog.showModal();
    requestAnimationFrame(animate);
  };
  $('turn').onclick = () => {
    front = !front;
    refresh();
  };
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'save') return;
    saved = draft;
    try { localStorage.setItem(storageKey, String(saved)); } catch {}
    portrait($('portrait'), saved, side);
    onSave(saved);
  });

  return {
    get look() { return saved; },
    show(team, playing) {
      side = team;
      $('customize').hidden = playing;
      if (playing && dialog.open) dialog.close('cancel');
      if (!playing) portrait($('portrait'), saved, side);
      if (dialog.open) refresh();
    }
  };
}
