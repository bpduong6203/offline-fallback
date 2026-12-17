import { ships } from './rules.js';
import { colors } from './catalog.js';

export const harbor = `<svg viewBox="0 0 660 320" aria-hidden="true" class="harbor">
<circle cx="465" cy="116" r="89" fill="#fff0ae"/>
<path fill="#fff" d="M63 91q4-23 30-20q26-55 63-7q35-3 39 27M369 58q4-16 21-14q23-37 47-4q27 0 29 18"/>
<path fill="none" stroke="#24526e" stroke-width="4" stroke-linecap="round" d="M272 68q12-4 18 8q4-13 17-15m-73-8q9-3 14 6q3-9 12-10"/>
<path fill="#68babe" d="M0 182Q90 126 196 164T410 154Q535 90 660 152V250H0"/>
<path fill="#2db5c2" d="M0 187H660V320H0z"/>
<path fill="#28758a" d="M359 197L427 150L566 139L660 168V214Z"/>
<path fill="#238779" d="M395 174q10-46 60-42q50-58 115-14q77-2 90 49z"/>
<g stroke="#214761" stroke-width="4" stroke-linejoin="round">
<path fill="#fff7e3" d="M476 165L490 56H523L539 165Z"/>
<path fill="#f46143" stroke="none" d="M489 80H524L528 103H486ZM483 125H531L535 149H480Z"/>
<path fill="#ffda75" d="M488 55V25H525V55Z"/>
<path fill="#eb6046" d="M477 28L506 8L536 28ZM480 55H533V64H480Z"/>
<path fill="#feeed0" d="M546 170V138H602V170"/>
<path fill="#fc8150" d="M535 141L564 118H586L615 141Z"/>
<path d="M506 25V53M506 9V1M569 153V170M506 110V120"/>
</g>
<g fill="none" stroke="#9df5df" stroke-width="5" stroke-linecap="round"><path d="M43 220h75m297 36h128m-320 28h117m-253-17h59m390-42h68m-83 66h101"/></g>
<g stroke="#143855" stroke-width="6" stroke-linejoin="round">
<path fill="#295476" d="M159 198V122H202V173M277 154V81"/>
<path fill="#ff6546" d="M277 81L333 95L277 108ZM150 122H210V141H150Z"/>
<path fill="#fff9e7" d="M123 209V166H212V121H307L333 177H365V201Z"/>
<path fill="#32809a" d="M220 139H313L322 158H220Z"/>
<path d="M250 138V157M282 138V157"/>
<path fill="#ffb149" d="M201 123V113H319V123Z"/>
<path fill="#254e73" d="M86 192H230L257 178H440L386 254H142Z"/>
<path fill="#ff6940" d="M114 223H409L385 257H144Z"/>
<g fill="#fff"><circle cx="278" cy="202" r="9"/><circle cx="316" cy="202" r="9"/><circle cx="354" cy="202" r="9"/></g>
</g>
<path fill="#dffff5" d="M29 249Q83 251 115 236Q145 264 185 243Q209 262 244 251Q311 270 371 242Q399 256 451 222Q438 255 391 263H119Z"/>
</svg>`;

export function model(type, tier = 0, step = 1) {
  const vertical = Math.abs(step) === 10;
  const width = ships[type][0] * 40,
    c = colors[tier] || colors[0],
    sub = type === 'SUBMARINE';
  const detail = [
    'M8 12h12v16H8Z',
    'M6 28L22 12M11 28L27 12',
    'M6 20q7-14 14 0t14 0',
    'M6 14l11 12 11-12',
    'M6 24l13-12-4 15 14-12',
    'M6 12q8 16 16 0M6 20q8 16 16 0',
    'M16 10l3 7 8 3-8 3-3 7-3-7-8-3 8-3Z',
  ][tier];
  const transform = {
    1: '',
    10: 'translate(40 0) rotate(90)',
    [-1]: `translate(${width} 40) rotate(180)`,
    [-10]: `translate(0 ${width}) rotate(270)`,
  }[step];
  return `<svg class="model ${tier >= 4 ? 'shine' : ''}" viewBox="0 0 ${vertical ? 40 : width} ${vertical ? width : 40}" aria-hidden="true"><g transform="${transform}">
 <path fill="${c}" stroke="#143049" stroke-width="2.5" d="M${sub ? 17 : 5} 5H${width - 30}Q${width - 9} 7 ${width - 2} 20Q${width - 9} 33 ${width - 30} 35H${sub ? 17 : 5}Q${sub ? -11 : 1} 20 ${sub ? 17 : 5} 5Z"/>
 <path stroke="#ffffffa8" fill="none" d="M13 9H${width - 28}L${width - 9} 20L${width - 28} 31H13"/>
 <path d="${detail}" stroke="#ffde81" stroke-width="2" fill="none"/>
 ${
   type === 'CARRIER'
     ? '<rect x="30" y="11" width="142" height="17" rx="3" fill="#172f4a"/><path d="M32 20H171" stroke="white" stroke-dasharray="9 4"/>'
     : `<rect x="${width / 2 - 11}" y="10" width="23" height="20" rx="${sub ? 10 : tier + 1}" fill="#dceeee"/><rect x="${width / 2 - 4}" y="14" width="10" height="12" rx="2" fill="#174060"/>
 ${sub ? '' : Array.from({ length: type === 'BATTLESHIP' ? 2 : 1 }, (_, i) => `<circle cx="${width - 23 - 21 * i}" cy="20" r="7" fill="#ffca76"/><path stroke="#172e47" stroke-width="4" d="M${width - 23 - 21 * i} 20h12"/>`).join('')}`
 }
 </g></svg>`;
}
export function effect(tier, state) {
  const symbol = ['◎', '◌', '✦', '❄', 'ϟ', '♨', '✷'][tier];
  return `<i aria-hidden="true" style="--fx:${colors[tier]}" class="fx t${tier} ${state}">${symbol}</i>`;
}
