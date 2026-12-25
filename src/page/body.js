import {xiDachLogo} from '../../xi-dach/logo.js';
// Lưu ý: nội dung nằm trong template literal nên KHÔNG dùng backtick, dấu đô-la + ngoặc nhọn
// hay dấu gạch chéo ngược trong phần chuỗi này.
export const body = (hostname) => `  </style>
</head>
<body class="${hostname === 'game.mebidev.site' ? 'game-home' : ''}">
  <div class="card">
    <a class="domain-badge" id="gameLibraryLink" href="https://game.mebidev.site" target="_blank" rel="noopener noreferrer" aria-label="Mở thư viện game trong tab mới">${hostname}</a>
    <h1 id="homeTitle">Máy chủ local chưa bật 🐞</h1>
    <p class="sub" id="homeIntro">Đang chờ máy chủ kết nối lại. Trang sẽ tự tải khi máy chủ hoạt động.</p>
    <div class="status" id="homeStatus">Đang tự động thử kết nối lại...</div>
    <section class="game-library" id="homeLibrary" aria-label="Thư viện trò chơi" hidden>
      <div class="library-heading">
        <strong>CHỌN GAME</strong>
        <div class="game-search" role="search">
          <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
          <button id="openGameSearch" type="button" aria-keyshortcuts="Control+k Meta+k" aria-controls="gameQuery" aria-expanded="false">Tìm trò chơi… <kbd>Ctrl K</kbd></button>
          <input id="gameQuery" type="search" hidden aria-label="Tìm trò chơi" placeholder="Nhập tên hoặc từ khóa…" autocomplete="off" enterkeyhint="go" aria-controls="gameList">
          <button id="closeGameSearch" type="button" hidden aria-label="Đóng tìm kiếm">×</button>
        </div>
      </div>
      <a href="/mebi-bank" style="display:inline-flex;gap:10px;padding:12px 18px;margin:0 0 18px;border-radius:18px;background:#e4efff;color:#254478;box-shadow:0 5px 14px #30487019;text-decoration:none;font-weight:750">🏦 Mebi Bank</a>
      <div id="gameMatches" role="status" hidden></div>
      <nav class="tabs" id="gameList" aria-label="Danh sách game">
      <a class="tab on" href="/?game=flappy"><span class="game-icon">🐞</span><span><b>Flappy Bug</b><small>Vượt chướng ngại vật</small></span></a>
      <a class="tab" href="/?game=caro"><span class="game-icon">⭕</span><span><b>Caro</b><small>Đấu với máy hoặc bạn bè</small></span></a>
      <a class="tab" data-g="2048" href="/?game=2048"><span class="game-icon">🔢</span><span><b>2048</b><small>Ghép ô số</small></span></a>
      <a class="tab" href="/?game=wolf"><span class="game-icon">🐺</span><span><b>Ma sói</b><small>Trò chơi suy luận nhóm</small></span></a>
      <a class="tab" href="/?game=played"><span class="game-icon">🎮</span><span><b>YOU GOT PLAYED</b><small>Platformer đánh lừa</small></span></a>
      <a class="tab" href="/?game=motorways"><span class="game-icon">🚗</span><span><b>Mini Motorways</b><small>Nối đường và điều phối xe</small></span></a>
      <a class="tab tab-link" href="https://bangbang.mebidev.site/html5/" target="_blank" rel="noopener noreferrer"><span class="game-icon">🚀</span><span><b>Bang Bang</b><small>Đấu trường xe tăng online</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/co-ca-ngua"><span class="game-icon">🐴</span><span><b>Cờ Cá Ngựa 3D</b><small>Chơi với máy hoặc bạn bè</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/goc-tra-nho"><span class="game-icon">❧</span><span><b>Mebi Trà</b><small>Pha trà, chăm vườn · Bán hàng nhận công đức</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/chua-mebi"><span class="game-icon">🪷</span><span><b>Chùa Mebi</b><small>Không gian 3D thư giãn cùng mọi người</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/mebifarm"><span class="game-icon">🐔</span><span><b>MebiFarm</b><small>Chăm nông trại, thu trứng và đổi công đức</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/vuot-nguc"><span class="game-icon">🎙️</span><span><b>Vượt Ngục</b><small>Nói để nhảy, vượt chướng ngại vật</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/can-nang"><span class="game-icon">⚖️</span><span><b>Cân nặng của tôi</b><small>Ghi nhận cân nặng theo ngày</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/khien-hom"><span class="game-icon">⚰️</span><span><b>Khiêng Hòm</b><small>Hai người phối hợp nhảy và khom tránh chướng ngại</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/tower-city"><span class="game-icon">🏗️</span><span><b>Tower City</b><small>Xây tháp và quy hoạch thành phố</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/ai-la-trieu-phu"><span class="game-icon">💰</span><span><b>Ai Là Triệu Phú</b><small>Đấu trí 15 câu hỏi · Nhận đến 1.000 công đức</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/volley" data-keywords="bóng chuyền"><span class="game-icon">🏐</span><span><b>Mebi Volley</b><small>Bóng chuyền 3D · Tập với máy hoặc chơi cùng bạn bè</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/chibi-rush"><span class="game-icon">🏃</span><span><b>Chibi Rush</b><small>Đua vượt chướng ngại vật, tối đa 8 người</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/party-cats"><span class="game-icon">🐱</span><span><b>Party Cats</b><small>Đấu trường thú cưng 3D cùng bạn bè</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/snake"><span class="game-icon">🐍</span><span><b>MebiRắn.io</b><small>Lượn chuột, tăng tốc · 10 người mỗi đấu trường</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <!-- <button class="tab" data-g="sword">⚔️ Đấu kiếm</button>  -->
      <a class="tab tab-link" href="/ty-phu"><span class="game-icon">▦</span><span><b>Tỷ Phú Mebi</b><small>Cờ tỷ phú online 2–4 người</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/tien-len"><span class="game-icon">🃏</span><span><b>Tiến Lên</b><small>Chơi bài cùng bạn bè</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/uno"><span class="game-icon">🌈</span><span><b>UNO</b><small>Đấu bài sắc màu 2-4 người</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/bau-cua"><span class="game-icon">🦀</span><span><b>Bầu Cua Tôm Cá</b><small>Bàn chung · Nhiều người · Công đức</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/xi-dach"><span class="game-icon">${xiDachLogo}</span><span><b>Xì Dách</b><small>1–8 người · Nhà cái bot · Công đức</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/stickman-fight"><span class="game-icon">🥊</span><span><b>Stickman Showdown</b><small>Đối kháng người que</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/__game/bomb-arena"><span class="game-icon">✹</span><span><b>Bomb Arena</b><small>Đặt bom tranh đấu</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/mebi-battleship" data-keywords="bắn thuyền"><span class="game-icon"><svg width="1.35em" viewBox="0 0 48 48" aria-hidden="true"><path fill="#2878bc" d="M3 25h42L34 39H11z"/><path fill="#f67c44" d="M12 24V12h21v12M20 11V4h7v7"/><path stroke="white" stroke-width="4" d="M16 18h13M7 30h33"/><path stroke="#14b8b0" stroke-width="4" fill="none" d="M2 40q6 6 12 0t12 0t12 0t9 0"/></svg></span><span><b>MebiBattleShip</b><small>Bắn tàu · Đấu máy hoặc 1v1</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      <a class="tab tab-link" href="/mebi-fishing"><span class="game-icon">🎣</span><span><b>Mebi Fishing</b><small>Hội câu cá · 1–4 người</small></span><span class="launch-icon" aria-hidden="true">↗</span></a>
      </nav>
    </section>
    <main id="playScreen" hidden>
    <h1 id="playingTitle"></h1>
    <a class="back-to-library" href="/">← Tất cả trò chơi</a>
    <div class="game" id="gameBox"><canvas id="g"></canvas><div class="pg-touch" id="playedControls" hidden><div class="pg-touch-group"><button type="button" aria-label="Đi sang trái" data-played-control="left">←</button><button type="button" aria-label="Đi sang phải" data-played-control="right">→</button><button type="button" aria-label="Tạm dừng hoặc tiếp tục" data-played-control="pause">Ⅱ</button></div><button type="button" class="jump" aria-label="Nhảy" data-played-control="jump">NHẢY</button></div><iframe id="motorwaysFrame" title="Mini Motorways" data-src="/__game/mini-motorways" hidden></iframe></div>
    <div class="poolui" id="poolui" hidden>
      <div id="pMenu">
        <div class="row">
          <button class="mini" id="pSolo">Chơi một mình</button>
          <button class="mini" id="pCreate">Tạo phòng</button>
        </div>
        <div class="row">
          <input id="pCode" maxlength="4" placeholder="MÃ PHÒNG" autocomplete="off">
          <button class="mini" id="pJoin">Vào phòng</button>
        </div>
      </div>
      <button class="mini" id="pBack" hidden style="width:100%;margin-bottom:8px">Thoát về menu</button>
      <div class="pmsg" id="pMsg"></div>
    </div>
    <div class="poolui" id="caroui" hidden>
      <div id="cMenu">
        <div class="row">
          <button class="mini" id="cBot">Đấu với máy</button>
          <button class="mini" id="cCreate">Tạo phòng</button>
        </div>
        <div class="row">
          <input id="cCode" maxlength="4" placeholder="MÃ PHÒNG" autocomplete="off">
          <button class="mini" id="cJoin">Vào phòng</button>
        </div>
      </div>
      <button class="mini" id="cBack" hidden style="width:100%;margin-bottom:8px">Thoát về menu</button>
      <div class="pmsg" id="cMsg"></div>
    </div>
    <div class="poolui" id="game2048ui" hidden>
      <div id="g2048Menu">
        <div class="row">
          <button class="mini" id="g2048New">🔄 Ván mới</button>
          <button class="mini" id="g2048Undo">↩ Hoàn tác</button>
          <button class="mini" id="g2048Theme">🥚 Đổi Theme</button>
          <button class="mini" id="g2048Mode">Chế độ: Đơn</button>
        </div>
        <div class="row" id="g2048OnlineRow">
          <button class="mini" id="g2048Create">Tạo phòng 1v1</button>
          <input id="g2048Code" maxlength="4" placeholder="MÃ PHÒNG" autocomplete="off">
          <button class="mini" id="g2048Join">Vào phòng</button>
        </div>
      </div>
      <button class="mini" id="g2048Back" hidden style="width:100%;margin-bottom:8px">Thoát về chơi đơn</button>
      <div class="pmsg" id="g2048Msg"></div>
    </div>
    <div class="poolui" id="swordui" hidden>
      <div id="sMenu">
        <div class="row">
          <button class="mini" id="sBot">Đấu với máy</button>
          <button class="mini" id="sCreate">Tạo phòng</button>
        </div>
        <div class="row">
          <input id="sCode" maxlength="4" placeholder="MÃ PHÒNG" autocomplete="off">
          <button class="mini" id="sJoin">Vào phòng</button>
        </div>
      </div>
      <button class="mini" id="sBack" hidden style="width:100%;margin-bottom:8px">Thoát về menu</button>
      <div class="pmsg" id="sMsg"></div>
      <div class="swkeys">
        <span><kbd>A</kbd><kbd>D</kbd> đi</span>
        <span><kbd>W</kbd> nhảy</span>
        <span><kbd>S</kbd> cúi</span>
        <span><kbd>←</kbd><kbd>→</kbd> hạ / nâng vai</span>
        <span><kbd>↑</kbd><kbd>↓</kbd> duỗi / co khuỷu</span>
        <span><kbd>Space</kbd> chém</span>
      </div>
    </div>
    <div class="wstage" id="wolfui" data-ph="lobby" hidden>
      <div id="wMenu" class="wmenu">
        <div>
          <h2 class="wtitle">Ma sói</h2>
          <p class="wlead">Từ 5 đến 12 người, mỗi người một thiết bị. Server giữ vai trò và luật chơi, nên không ai nhìn thấy bài của người khác.</p>
          <input id="wName" maxlength="12" placeholder="Tên của bạn" autocomplete="off">
          <div class="row">
            <button class="mini" id="wCreate">Tạo phòng</button>
            <input id="wCode" maxlength="4" placeholder="MÃ PHÒNG" autocomplete="off">
            <button class="mini" id="wJoin">Vào phòng</button>
          </div>
        </div>
        <div class="wroles">
          <div data-r="wolf"><i class="ric"></i><span><b>🐺 Sói</b>Mỗi đêm cả bầy chọn một người để cắn.</span></div>
          <div data-r="villager"><i class="ric"></i><span><b>🏘️ Dân làng</b>Thảo luận, quan sát và bỏ phiếu treo cổ Sói.</span></div>
          <div data-r="seer"><i class="ric"></i><span><b>🔮 Tiên tri</b>Mỗi đêm soi một người xem có phải Sói không.</span></div>
          <div data-r="guard"><i class="ric"></i><span><b>🛡️ Bảo vệ</b>Che chở một người khỏi bị cắn mỗi đêm.</span></div>
          <div data-r="witch"><i class="ric"></i><span><b>🧪 Phù thủy</b>Một bình cứu, một bình độc dùng một lần.</span></div>
          <div data-r="hunter"><i class="ric"></i><span><b>🏹 Thợ săn</b>Khi chết được bắn hạ một người.</span></div>
        </div>
      </div>
      <div id="wGame" hidden>
        <div class="whead">
          <div class="wroomtag"><b id="wRoom"></b><button class="mini small" id="wBack">Thoát phòng</button></div>
          <div class="wbanner">
            <div class="wsky" id="wSky"></div>
            <svg class="wscene" viewBox="0 0 400 100" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><path d="M0 100 V74 Q70 52 140 70 T280 64 T400 60 V100Z" fill="currentColor" opacity="0.45"/><g fill="currentColor"><path d="M210 78 L232 56 L254 78Z"/><rect x="214" y="78" width="36" height="22"/><path d="M290 74 L308 56 L326 74Z"/><rect x="293" y="74" width="30" height="26"/><rect x="262" y="60" width="5" height="12" opacity="0.7"/></g><g class="tr" fill="currentColor"><path d="M350 100 L362 62 L374 100Z"/><path d="M372 100 L382 70 L392 100Z"/><path d="M180 100 L190 72 L200 100Z"/></g><rect class="win" x="226" y="84" width="8" height="8" rx="1"/><rect class="win" x="302" y="82" width="7" height="8" rx="1"/></svg>
            
            <h2 class="wphase" id="wPhase"></h2>
            <div class="wsub" id="wSub"></div>
          </div>
          <div class="wtimer" id="wTimer" hidden><span id="wTimeNum"></span></div>
        </div>
        <div class="wgrid">
          <div class="wmobile-tabs" role="group" aria-label="Điều hướng ván chơi trên điện thoại">
            <button class="mini small" type="button" data-mobile-tab="act" aria-controls="wMid" aria-pressed="true">Hành động</button>
            <button class="mini small" type="button" data-mobile-tab="players" aria-controls="wPlayersPanel" aria-pressed="false">Người chơi</button>
            <button class="mini small" type="button" data-mobile-tab="chat" aria-controls="wChatPanel" aria-pressed="false">Chat</button>
          </div>
          <section class="wcol wleft" id="wPlayersPanel">
            <h3>Người chơi <span id="wPCount"></span></h3>
            <div class="wplayers" id="wPlayers"></div>
          </section>
          <section class="wcol wmid mobile-active" id="wMid">
            <div class="wrole" id="wRole"></div>
            <div class="wact" id="wAct"></div>
          </section>
          <section class="wcol wright" id="wChatPanel">
            <h3>Diễn biến</h3>
            <div class="wlog" id="wLog"></div>
            <div class="wchatbox" id="wChat"></div>
            <div class="row"><input id="wText" maxlength="200" placeholder="Nhắn tin..." autocomplete="off"><button class="mini" id="wSend">Gửi</button></div>
          </section>
        </div>
      </div>
      <div class="pmsg" id="wMsg"></div>
    </div>
    <div class="hint" id="hint"></div>
    <div class="status" id="st">Đang tự động thử kết nối lại...</div>
    <button class="btn" id="reload">Tải lại trang</button>
    </main>
  </div>

`;
