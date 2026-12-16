export const dailyView=`
<style>
:host{letter-spacing:normal;text-transform:none;font:14px/1.45 system-ui;color:#23445a}
*{box-sizing:border-box}
button,input{font:inherit;border:0;border-radius:14px;padding:11px 16px;color:inherit}
button,summary{cursor:pointer;font-weight:700}
button{background:#fff;box-shadow:0 4px 12px #25446217}
button:disabled{cursor:default}
button:focus-visible,summary:focus-visible{outline:3px solid #05777c}
#entry{position:relative;display:flex;align-items:center;gap:10px;flex-wrap:wrap;max-width:100%}
#entry.ready:after{content:"";position:absolute;right:-3px;top:-3px;border:2px solid white;width:10px;height:10px;border-radius:50%;background:#ef4362;animation:pulse 2s infinite}
#wallet{color:#15645b}
dialog{width:min(720px,90vw);max-width:none;max-height:92dvh;border:none;border-radius:27px;padding:26px;background:linear-gradient(145deg,#f8fcff,#dfedf9);color:inherit;text-align:center;box-shadow:0 18px 70px #15345242}
dialog::backdrop{background:#18335570;backdrop-filter:blur(4px)}
#close{float:right;padding:4px;width:34px;font-size:18px}
h2{font-size:clamp(19px,4vw,27px);margin:0 34px 5px;color:#174b71}
p{margin:6px 0 14px}
#stats{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;margin:16px 0 7px;font-weight:650}
#track{display:flex;gap:8px;align-items:center;margin:4px 0 13px}
#track div{flex:1;border-radius:12px;background:#ccdeef;box-shadow:inset 1px 2px 4px #31507018}
#fill{display:block;height:9px;border-radius:12px;background:linear-gradient(90deg,#1687be,#21b99d);transition:width .45s;width:0}
#cards{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
#cards button{border:2px solid transparent;padding:11px 0;display:grid;justify-items:center;gap:4px;background:#edf4fb;color:#50647b;font-size:13px}
#cards i{font:26px/1.5 system-ui}
#cards strong{font-size:18px}
#cards small{font-size:11px}
#cards button:last-child{background:#fff0cd;color:#804806}
#cards button.AVAILABLE{border-color:#137ebb;background:#fff;color:#085d92;animation:pulse 2s infinite}
#cards button.CLAIMED{background:#d6f5e8;color:#10644c}
#cards button.MISSED{background:#e6e9ed;color:#556071;filter:grayscale(1)}
#bonus{display:flex;align-items:center;text-align:left;gap:12px;margin:18px 0 12px;padding:15px;border-radius:17px;background:linear-gradient(115deg,#fff7d6,#ffdea5);color:#814713}
#bonus b{font-size:16px}
#bonus em{font:32px system-ui}
#bonus.active,#track .active{filter:drop-shadow(0 0 8px #ffc04e)}
#claim,#login button{background:#116db0;color:white;padding:14px 24px;width:100%;font-size:16px}
#claim:disabled{background:#d3e6f3;color:#345671}
#time{margin-top:7px;font-variant-numeric:tabular-nums}
#note{white-space:pre-line;color:#105d64;font-weight:650;margin:10px 0}
details{text-align:left;padding-top:8px}
input{display:block;width:100%;margin:10px 0;background:white}
@keyframes pulse{50%{box-shadow:0 0 0 5px #419fee29}}
@keyframes appear{from{opacity:0;transform:scale(.95)}}
@media(prefers-reduced-motion:no-preference){dialog[open]{animation:appear .23s}dialog[open] #cards button{transition:background .25s}}
@media(prefers-reduced-motion:reduce){*,:after{transition:none!important;animation:none!important}}
@media(max-width:690px){dialog{width:calc(100vw - 24px);padding:16px}#cards{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}#cards button:last-child{grid-column:span 2}#cards button{padding:6px 0;font-size:12px}#cards i{font-size:22px}#stats,#bonus{font-size:12px}#bonus{padding:10px;gap:6px}#bonus b{font-size:14px}#claim{padding:12px 4px}}
</style>
<button id="entry" type="button" aria-haspopup="dialog">🗓️ Điểm danh 🎁 <span id="wallet"></span></button>
<dialog aria-labelledby="title">
<button id="close" aria-label="Đóng">×</button>
<h2 id="title">Điểm danh mỗi ngày</h2>
<form id="login" hidden>
<p>Vui lòng đăng nhập để nhận thưởng.</p>
<input name="username" aria-label="Tên đăng nhập" autocomplete="username" placeholder="Tên đăng nhập" required>
<input name="password" aria-label="Mật khẩu" type="password" autocomplete="current-password" placeholder="Mật khẩu" required>
<button>Đăng nhập</button>
</form>
<section id="content" hidden>
<p id="subtitle"></p>
<div id="stats"></div>
<div id="track"><div><b id="fill"></b></div><span>🎁</span></div>
<div id="cards"></div>
<div id="bonus"><em>🎁</em><div><b></b><br><span></span></div></div>
<button id="claim"></button>
<div id="time"></div>
</section>
<div id="note" role="status"></div>
<details hidden><summary>Thể lệ điểm danh</summary><p id="rules"></p></details>
</dialog>`;
