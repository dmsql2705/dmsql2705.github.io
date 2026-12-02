/* 올라운더는 오늘도 일을 구해요 — C안(구직 서류) 디자인 시안
   주소(#/...)가 화면을 정한다. 새로 고침이나 주소 복사에도 같은 화면이 열린다.
   화면 구성: 왼쪽 이력서 + 오른쪽 탭 / 근무 기록표(게이지) / 화면 창(방 그림) + 서류철 */
(function () {
  "use strict";

  var TABS = ["요약", "배경", "과정", "결과", "배운 점"];
  var PROJECTS = (window.PROJECTS || []).slice().sort(function (a, b) { return a.order - b.order; });
  var SCENES = window.SCENES || {};
  var byId = {};
  PROJECTS.forEach(function (p) { byId[p.id] = p; });

  var $ = function (id) { return document.getElementById(id); };
  var screen = $("screen"), menu = $("menu"), layer = $("file-layer"), file = $("file");
  var toast = $("toast"), resume = $("resume"), timecard = $("timecard"), folder = $("folder");

  var behindRoute = null;   // 서류철 뒤에 깔린 화면의 주소
  var openedInSite = false; // 사이트 안에서 눌러 연 서류철이면 true (닫을 때 뒤로 가기)
  var lastFocus = null;
  var busy = false;         // 당겨지는 그림이 재생되는 동안 다른 입력을 막는다
  var pendingCut = false;   // 좌우로 돌 때 다음 장면에 깜빡임을 넣는다

  /* ---------- 작은 도구 ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function paras(text) {
    return String(text || "").split("\n").filter(Boolean).map(function (t) {
      return "<p>" + esc(t).replace(/https?:\/\/[^\s<)]+/g, function (u) {
        return '<a href="' + u + '" target="_blank" rel="noopener">' + u + "</a>";
      }) + "</p>";
    }).join("");
  }
  function parse() {
    var h = location.hash.replace(/^#\/?/, "");
    var parts = h.split("/").filter(Boolean).map(decodeURIComponent);
    return { parts: parts, key: parts[0] || "" };
  }
  function go(hash) { location.hash = hash; }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장이 안 되는 환경이면 넘어간다 */ } }
  };

  /* ---------- 도트 아이콘: 글자 그림을 SVG로 바꾼다 ----------
     k 잉크 / y 노랑 / c 크림 / p 분홍 / o 올리브 / w 흰색 / b 갈색 / r 빨강 / . 투명 */
  var PAL = { k: "#5b1a2b", y: "#f3b42c", c: "#fbf1da", p: "#ef9f95", o: "#a9b05a", w: "#ffffff", b: "#b5733a", r: "#c8323a" };
  var ICONS = {
    bowl: ["...w.w.w....", "..wcwcwcw...", ".wcwcwcwcw..", "kkkkkkkkkkkk", "kppppppppppk", ".kppppppppk.", ".kpkpkpkppk.", "..kppppppk..", "...kkkkkk...", "...kkppkk...", "..kkkkkkkk.."],
    bolt: [".....kkkk", "....kyyk.", "...kyyk..", "..kyyk...", ".kyyyyyk.", ".kkkyyk..", "...kyyk..", "..kyyk...", "..kyk....", "..kk....."],
    coin: ["..kkkkk..", ".kyyyyyk.", "kyykkkyyk", "kyykyyyyk", "kyyykkyyk", "kyyyyykyk", "kyykkkyyk", ".kyyyyyk.", "..kkkkk.."],
    case: ["....kkkkk....", "....k...k....", ".kkkkkkkkkkk.", ".kbbbbbbbbbk.", ".kbbbbbbbbbk.", ".kkkkkykkkkk.", ".kbbbbybbbbk.", ".kbbbbbbbbbk.", ".kkkkkkkkkkk."],
    docs: ["...kkkkkkk.", "...kcccccck", ".kkkkkkkcck", ".kcccccckck", ".kckkkkckck", ".kccccccckk", ".kckkkkck..", ".kcccccck..", ".kckkkcck..", ".kcccccck..", ".kkkkkkkk.."],
    folder: [".kkkk......", "k....kkkkkk", "k.........k", "kkkkkkkkkkk", "k.........k", "k.........k", "k.........k", "kkkkkkkkkkk"],
    people: ["..kk....kk..", ".kcck..kcck.", ".kcck..kcck.", "..kk....kk..", ".kkkk..kkkk.", "kcccckkcccck", "kcccckkcccck", "kkkkkkkkkkkk"],
    cal: [".k..k..k..k.", "kkkkkkkkkkkk", "kppppppppppk", "kkkkkkkkkkkk", "kcckcckcckck", "kcccccccccck", "kcckcckcckck", "kcccccccccck", "kkkkkkkkkkkk"],
    pencil: ["........kk", ".......kpk", "......kyyk", ".....kyyk.", "....kyyk..", "...kyyk...", "..kyyk....", ".kcck.....", ".kkk......", "kk........"],
    star: [".....k.....", ".....k.....", "....kyk....", "kkkkyyykkkk", ".kyyyyyyyk.", "..kyyyyyk..", "..kyykyyk..", ".kyk...kyk.", ".kk.....kk."],
    spark: ["...k...", "...k...", "..kyk..", "kkyyykk", "..kyk..", "...k...", "...k..."],
    check: ["kkkkkkkkk", "k.......k", "k.....kkk", "k....kk.k", "kk..kk..k", "k.kkk...k", "k..k....k", "k.......k", "kkkkkkkkk"],
    phone: [".kkkkkkk.", ".kccccck.", ".kckkkck.", ".kckkkck.", ".kccccck.", ".kckckck.", ".kccccck.", ".kckckck.", ".kccccck.", ".kkkkkkk."],
    mail: ["kkkkkkkkkkk", "kkccccccckk", "kckccccckck", "kcckccckcck", "kccckckccck", "kcccckcccck", "kkkkkkkkkkk"],
    left: ["....k", "...kk", "..kkk", ".kkkk", "kkkkk", ".kkkk", "..kkk", "...kk", "....k"],
    right: ["k....", "kk...", "kkk..", "kkkk.", "kkkkk", "kkkk.", "kkk..", "kk...", "k...."],
    down: ["kkkkkkkkk", ".kkkkkkk.", "..kkkkk..", "...kkk...", "....k...."],
    x: ["kk.....kk", "kkk...kkk", ".kkk.kkk.", "..kkkkk..", "...kkk...", "..kkkkk..", ".kkk.kkk.", "kkk...kkk", "kk.....kk"],
    arrow: ["......k.....", "......kk....", "......kpk...", "kkkkkkkppk..", "kppppppppppk.", "kpppppppppppk", "kppppppppppk.", "kkkkkkkppk..", "......kpk...", "......kk....", "......k....."],
    leaf: ["......o", ".....oo", "..o.oo.", ".oo.o..", ".ooo.o.", "..ooooo", "o..oo..", "oo.o...", ".ooo...", "..o....", ".o.....", "o......"],
    paw: [".k...k.", "kpk.kpk", ".k...k.", "...k...", ".kkpkk.", "kpppppk", ".kkkkk."]
  };
  function px(name, scale, cls) {
    var rows = ICONS[name] || [], h = rows.length, w = 0, rects = "";
    rows.forEach(function (row, y) {
      w = Math.max(w, row.length);
      var x = 0;
      while (x < row.length) {
        var ch = row[x];
        if (!PAL[ch]) { x++; continue; }
        var run = 1;
        while (row[x + run] === ch) run++;
        rects += '<rect x="' + x + '" y="' + y + '" width="' + run + '" height="1" fill="' + PAL[ch] + '"/>';
        x += run;
      }
    });
    scale = scale || 2;
    return '<svg class="px ' + (cls || "") + '" viewBox="0 0 ' + w + " " + h + '" width="' + w * scale + '" height="' + h * scale +
      '" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' + rects + "</svg>";
  }

  /* 코드로 그린 클립 두 가지 */
  var PAPERCLIP = '<svg class="paperclip" viewBox="0 0 30 80" aria-hidden="true"><path d="M9 70V18a6 6 0 0 1 12 0v46a10 10 0 0 1-20 0V12A11 11 0 0 1 23 12v52" fill="none" stroke="#9aa0a6" stroke-width="3.2" stroke-linecap="round"/><path d="M9 70V18a6 6 0 0 1 12 0v46a10 10 0 0 1-20 0V12A11 11 0 0 1 23 12v52" fill="none" stroke="#e8ecef" stroke-width="1.2" stroke-linecap="round" transform="translate(-.6 -.6)"/></svg>';
  var TCLIP = '<img class="tclip" src="img/deco/clip_t.png" alt="" aria-hidden="true" draggable="false">';
  var BINDER_OLD = '<svg class="binder" viewBox="0 0 70 60" aria-hidden="true"><path d="M20 26 14 4M50 26l6-22" stroke="#7d8389" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M14 4h42" stroke="#7d8389" stroke-width="3" stroke-linecap="round"/><path d="M6 26h58l-6 30H12z" fill="#2d2a2e"/><path d="M10 28h50" stroke="#55505a" stroke-width="2"/></svg>';

  var TAPES = ["tape2_pink2", "tape2_yellow2", "tape2_lime1", "tape2_kraft1", "tape2_pink4", "tape2_olive1", "tape2_yellow1", "tape2_kraft2", "tape2_pink1", "tape2_lime2", "tape2_olive2", "tape2_pink3"];
  function tape(i, cls, rot) {
    return '<img class="tape ' + (cls || "") + '" src="img/deco/' + TAPES[i % TAPES.length] + '.png" alt="" style="--r:' + (rot || 0) + 'deg" draggable="false">';
  }

  /* ---------- 햄스터 ---------- */
  var FACE = { front: "hamster_front_32", right: "hamster_right_32", left: "hamster_right_32", back: "hamster_back_32" };
  var faceTimer = null;
  function setFace(dir, holdMs) {
    var el = document.querySelector(".tc-face .ham");
    if (!el) return;
    el.style.backgroundImage = "url(img/mascot/" + FACE[dir] + ".png)";
    el.style.backgroundPosition = "0 0";
    el.style.backgroundSize = "100% 100%";
    el.classList.toggle("flip", dir === "left");
    clearTimeout(faceTimer);
    if (dir !== "front") faceTimer = setTimeout(function () { setFace("front"); }, holdMs || 1400);
  }
  var squashing = false;
  function squash() {
    var el = document.querySelector(".tc-face .ham");
    if (!el || squashing) return;
    squashing = true;
    clearTimeout(faceTimer);
    el.classList.remove("flip");
    el.classList.add("squash");
    el.style.backgroundImage = "url(img/mascot/hamster_squash_sheet_128x32.png)";
    el.style.backgroundSize = "400% 100%";
    var frames = [[0, 70], [1, 110], [2, 90], [3, 110]], i = 0;
    var snd = $("squeak");
    if (snd) { try { snd.currentTime = 0; var pr = snd.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
    (function step() {
      if (i >= frames.length) { squashing = false; el.classList.remove("squash"); setFace("front"); return; }
      el.style.backgroundPosition = (frames[i][0] * 100 / 3) + "% 0";
      setTimeout(step, frames[i][1]);
      i++;
    })();
  }

  /* ---------- 게이지: 서류를 볼 때마다 채워진다 ---------- */
  var GAUGES = [
    { key: "밥", icon: "bowl", cls: "g-pink" },
    { key: "정신력", icon: "bolt", cls: "g-yellow" },
    { key: "토큰", icon: "coin", cls: "g-olive" }
  ];
  var CELLS = 6;
  var GAUGE_ICON = { "밥": "bowl", "정신력": "bolt", "토큰": "coin" };
  var viewed = store.get("allrounder.viewed", []);
  function gaugeHtml(g) {
    var total = PROJECTS.filter(function (p) { return p.gauge === g.key; }).length || 1;
    var got = PROJECTS.filter(function (p) { return p.gauge === g.key && viewed.indexOf(p.id) > -1; }).length;
    var on = Math.round(got / total * CELLS), cells = "";
    for (var i = 0; i < CELLS; i++) cells += "<i" + (i < on ? ' class="on"' : "") + "></i>";
    return '<div class="gauge ' + g.cls + '" title="' + g.key + " " + got + "/" + total + '">' +
      px(g.icon, 2) + '<span class="g-name">' + g.key + '</span><span class="cells">' + cells + "</span></div>";
  }
  function renderTimecard() {
    timecard.innerHTML =
      '<span class="tc-holes" aria-hidden="true"></span>' +
      gaugeHtml(GAUGES[0]) +
      '<button class="tc-face" type="button" aria-label="햄스터 누르기"><span class="ham"></span></button>' +
      gaugeHtml(GAUGES[1]) + gaugeHtml(GAUGES[2]) +
      '<span class="tc-count">서류 ' + viewed.length + "/" + PROJECTS.length + "</span>";
    setFace("front");
  }
  function markViewed(id) {
    if (viewed.indexOf(id) > -1) return;
    viewed.push(id);
    store.set("allrounder.viewed", viewed);
    timecard.querySelectorAll(".gauge").forEach(function (el, i) { el.outerHTML = gaugeHtml(GAUGES[i]); });
    var c = timecard.querySelector(".tc-count");
    if (c) c.textContent = "서류 " + viewed.length + "/" + PROJECTS.length;
    // 다 본 순간이 아니라, 마지막 서류를 닫을 때 축하 창을 띄운다(읽던 서류를 가리지 않게)
    if (viewed.length === PROJECTS.length) endingPending = true;
  }

  /* ---------- 서류를 다 봤을 때: 축하 창 + 코드로 만든 짧은 효과음 ---------- */
  var endingPending = false, endingEl = null;
  function clearJingle() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ac = new AC(), t0 = ac.currentTime + 0.02;
      var master = ac.createGain(); master.gain.value = 0.07; master.connect(ac.destination);
      // 도-미-솔-높은 도, 마지막 음은 길게 (8비트 게임의 '클리어' 느낌)
      [[523.25, 0, .11], [659.25, .11, .11], [783.99, .22, .11], [1046.5, .33, .42]].forEach(function (n) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = "square"; o.frequency.value = n[0];
        g.gain.setValueAtTime(0, t0 + n[1]);
        g.gain.linearRampToValueAtTime(1, t0 + n[1] + .01);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + n[1] + n[2]);
        o.connect(g); g.connect(master);
        o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + .02);
      });
      setTimeout(function () { ac.close && ac.close(); }, 1200);
    } catch (e) { /* 소리가 안 나는 환경이면 넘어간다 */ }
  }
  function closeEnding() {
    if (!endingEl) return;
    endingEl.remove(); endingEl = null;
    document.removeEventListener("keydown", endingKey);
  }
  function endingKey(e) { if (e.key === "Escape") closeEnding(); }
  function showEnding() {
    endingPending = false;
    closeEnding();
    endingEl = document.createElement("div");
    endingEl.id = "ending";
    endingEl.setAttribute("role", "dialog");
    endingEl.setAttribute("aria-modal", "true");
    endingEl.setAttribute("aria-labelledby", "ending-title");
    endingEl.innerHTML =
      '<div class="end-card">' +
        pieceTape(0) +
        '<img class="end-stamp" src="img/deco/stamp_check.png" alt="" aria-hidden="true">' +
        '<span class="end-ham" aria-hidden="true"></span>' +
        '<p class="end-kicker">서류 ' + PROJECTS.length + " / " + PROJECTS.length + "</p>" +
        '<h2 id="ending-title">서류를 다 보셨어요!</h2>' +
        '<div class="end-gauges">' + GAUGES.map(gaugeHtml).join("") + "</div>" +
        "<p class=\"end-msg\">끝까지 봐 주셔서 고맙습니다.<br>함께 일하고 싶으시면 편하게 연락 주세요.</p>" +
        '<div class="end-btns">' +
          '<button type="button" class="px-btn" data-end="contact">' + px("mail", 2) + "<span>연락하러 가기</span></button>" +
          '<button type="button" class="px-btn info" data-end="close"><span>더 둘러볼게요</span></button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(endingEl);
    endingEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-end]");
      if (e.target === endingEl || (b && b.dataset.end === "close")) { closeEnding(); return; }
      if (b && b.dataset.end === "contact") { closeEnding(); go("#/contact"); }
    });
    document.addEventListener("keydown", endingKey);
    endingEl.querySelector('[data-end="contact"]').focus();
    clearJingle();
    squash();
  }

  /* ---------- 이력서 (왼쪽) ---------- */
  function renderResume() {
    resume.innerHTML =
      PAPERCLIP + tape(0, "tape-resume", -8) + tape(3, "tape-resume2", -38) +
      '<div class="r-body">' +
      '<div class="r-head">' +
        '<div class="r-photo"><img src="img/mascot/hamster_front_32.png" alt="안경 쓴 햄스터 마스코트"><span class="r-shine" aria-hidden="true"></span></div>' +
        '<div class="r-name"><small>이름</small><b>지은비</b><small>희망 직무</small><span>콘텐츠 기획 · 디자인</span></div>' +
      "</div>" +
      '<ul class="r-lines">' +
        "<li>" + px("case", 2) + "<span>캐릭터를 쓰고, 그 캐릭터와 노는 규칙까지 설계합니다.</span></li>" +
        "<li>" + px("docs", 2) + "<span>지금 열린 방: AI & 창업의 방 · 서류 " + PROJECTS.length + "장</span></li>" +
      "</ul>" +
      '<div class="r-check"><b class="r-sub">강점</b><ul>' +
        "<li>" + px("check", 2) + "<span>캐릭터와 놀이 규칙을 함께 설계한다.</span></li>" +
        "<li>" + px("check", 2) + "<span>기획부터 화면까지 직접 만들고, 모자란 부분은 사람을 구해 채운다.</span></li>" +
        "<li>" + px("check", 2) + "<span>새 툴을 빨리 익혀 결과물로 만든다.</span></li>" +
      "</ul></div>" +
      '<div class="r-guide"><b class="r-sub">방 둘러보는 법</b><ul>' +
        "<li><span class=\"key\">" + px("left", 1) + "</span><span class=\"key\">" + px("right", 1) + "</span><span>화살표나 키보드로 방을 돌아요</span></li>" +
        "<li><span class=\"key wide\">클릭</span><span>물건을 누르면 가까이 가요</span></li>" +
        "<li><span class=\"key wide\">" + px("bowl", 1) + "</span><span>서류를 볼 때마다 게이지가 차요</span></li>" +
      "</ul></div>" +
      '<div class="r-contact">' +
        '<button type="button" data-copy="dmsql2705@gmail.com">' + px("mail", 2) + "<span>dmsql2705@gmail.com</span></button>" +
      "</div>" +
      "</div>";
  }

  /* ---------- 탭 ---------- */
  var MENU = [
    { key: "room", href: "#/room/north", label: "방 구경", cls: "t-yellow" },
    { key: "list", href: "#/list", label: "전체 목록", cls: "t-olive" },
    { key: "about", href: "#/about", label: "소개", cls: "t-pink" },
    { key: "contact", href: "#/contact", label: "연락", cls: "t-cream" }
  ];
  function renderMenu() {
    menu.innerHTML = MENU.map(function (m) {
      return '<a class="tab ' + m.cls + '" href="' + m.href + '" data-menu="' + m.key + '">' + px("folder", 2) + "<span>" + m.label + "</span></a>";
    }).join("");
  }

  /* ---------- 화면들 ---------- */
  // [확정 12/1] 버튼 글씨는 B(궁서체). A(손글씨) 그림 파일은 img/deco에 남겨 둔다.
  var HW_MODE = "B";
  function renderStart() {
    var B = HW_MODE === "B";
    screen.innerHTML =
      '<section class="start">' +
        // 구석 소품: 짐비 책상 위 문구류를 도트로 다시 찍은 것
        '<img class="stat st-memo" src="img/deco/px_memo.png" alt="" aria-hidden="true">' +
        '<img class="stat st-cutter" src="img/deco/px_cutter.png" alt="" aria-hidden="true">' +
        '<img class="stat st-glue" src="img/deco/px_glue.png" alt="" aria-hidden="true">' +
        '<img class="stat st-scissors" src="img/deco/px_scissors.png" alt="" aria-hidden="true">' +
        '<img class="stat st-cutter2" src="img/deco/px_cutter.png" alt="" aria-hidden="true">' +
        '<img class="stat st-clip" src="img/deco/px_clip.png" alt="" aria-hidden="true"><img class="stat st-clip2" src="img/deco/px_clip.png" alt="" aria-hidden="true">' +
        '<div class="title-wrap">' +
          '<img class="peek" src="img/mascot/hamster_front_32.png" alt="" aria-hidden="true">' +
          '<span class="peek-lines" aria-hidden="true"></span>' +
          px("leaf", 4, "leaf l") + px("leaf", 4, "leaf r") + px("spark", 4, "sp s1") + px("spark", 4, "sp s2") +
          '<div class="ribbon"><h1>올라운더는<br class="m-br"> 오늘도 일을 구해요</h1></div>' +
        "</div>" +
        '<p class="lead">' + px("spark", 2) + "<span>오늘도 지원해야지</span>" + px("spark", 2) + "</p>" +
        '<div class="doors' + (B ? " is-b" : "") + '">' +
          '<a class="door d-asap" href="#/list">' +
            '<span class="d-sticker" aria-hidden="true">급구</span>' +
            px("case", 5) +
            '<span class="d-text"><b>ASAP</b>' +
              (B ? '<span class="note"><span class="gung red">빨리빨리!!</span></span>' : '<span class="note"><img class="hw" src="img/deco/hw_fast.png" alt="빨리빨리!"><img class="stroke" src="img/deco/stroke_coral.png" alt=""></span>') +
              "<small>서류 " + PROJECTS.length + "장 바로 보기</small></span>" +
          "</a>" +
          '<a class="door d-rush" href="#/room/north">' +
            px("docs", 5) +
            '<span class="d-text"><b>No Rush</b>' +
              (B ? '<span class="note n2"><span class="gung">천천히 가볼까?</span></span>' : '<span class="note n2"><img class="hw" src="img/deco/hw_slow.png" alt="천천히 가볼까?"><img class="stroke" src="img/deco/stroke_pink.png" alt=""></span>') +
              "<small>방을 둘러보며 찾기</small></span>" +
          "</a>" +
        "</div>" +
      "</section>";
  }

  function renderList() {
    var tilts = [-1.2, 0.8, -0.4, 1.1, -0.9];
    var colors = ["c-yellow", "c-olive", "c-pink", "c-cream", "c-yellow"];
    screen.innerHTML =
      '<section class="paper-screen list-screen">' +
        '<header class="ps-head"><h2>지원 서류 목록</h2><p>카드를 누르면 서류철이 열려요. 다 본 서류에는 도장이 찍혀요.</p></header>' +
        '<ul class="cards">' + PROJECTS.map(function (p, i) {
          var seen = viewed.indexOf(p.id) > -1;
          return '<li style="--t:' + tilts[i % 5] + 'deg"><button class="card ' + colors[i % 5] + '" data-open="' + esc(p.id) + '">' +
            tape(i + 1, "tape-card", i % 2 ? 4 : -5) +
            '<span class="card-tab">No.' + (i + 1) + "</span>" +
            '<span class="card-item">' + esc(p.item) + "</span>" +
            "<h3>" + esc(p.name) + "</h3>" +
            '<p class="card-one">' + esc(p.oneLine) + "</p>" +
            '<p class="card-res">' + px("star", 2) + "<span>" + esc(p.result) + "</span></p>" +
            '<span class="card-gauge">' + px(GAUGE_ICON[p.gauge] || "star", 2) + "<span>" + esc(p.gauge) + " 게이지</span></span>" +
            (seen ? '<img class="seen" src="img/deco/stamp_check.png" alt="확인함">' : "") +
          "</button></li>";
        }).join("") + "</ul>" +
      "</section>";
  }

  function hitHtml(a) {
    var style = "left:" + (a.x / 3.2) + "%;top:" + (a.y / 1.8) + "%;width:" + (a.w / 3.2) + "%;height:" + (a.h / 1.8) + "%";
    var tag = '<span class="hit-tag' + (a.y < 20 ? " tag-in" : "") + '">' + esc(a.label) + "</span>";
    if (a.open) return '<button type="button" class="hit is-open" style="' + style + '" data-open="' + esc(a.open) + '" aria-label="' + esc(a.label) + '">' + tag + "</button>";
    if (a.go) return '<button type="button" class="hit" style="' + style + '" data-go="' + esc(a.go) + '" data-zoom="' + esc(a.zoom || "") + '" aria-label="' + esc(a.label) + '">' + tag + "</button>";
    return '<a class="hit" style="' + style + '" href="#/' + esc(a.page) + '" aria-label="' + esc(a.label) + '">' + tag + "</a>";
  }
  var WALLS = ["north", "east", "south", "west"];
  function renderRoom(sceneId) {
    var s = SCENES[sceneId];
    if (!s) { go("#/room/north"); return; }
    var wallKey = s.kind === "wall" ? sceneId : s.back;
    var compass = WALLS.map(function (w) { return '<i class="' + (w === wallKey ? "on" : "") + '"></i>'; }).join("");
    screen.innerHTML =
      '<div class="room' + (pendingCut ? " cut-in" : "") + '" data-scene="' + esc(sceneId) + '">' +
        '<img class="room-img" src="img/' + esc(s.image) + '" alt="' + esc(s.name) + '" width="320" height="180" draggable="false">' +
        s.areas.map(hitHtml).join("") +
        (s.left ? '<button type="button" class="arrow a-left" data-turn="' + s.left + '" data-dir="left" aria-label="왼쪽으로 돌기">' + px("left", 3) + "</button>" : "") +
        (s.right ? '<button type="button" class="arrow a-right" data-turn="' + s.right + '" data-dir="right" aria-label="오른쪽으로 돌기">' + px("right", 3) + "</button>" : "") +
        (s.back ? '<button type="button" class="back-btn" data-back="' + s.back + '" data-zoom="' + esc(s.zoom || "") + '">' + px("down", 2) + "<span>뒤로</span></button>" : "") +
        '<div class="scene-tag"><span class="compass" aria-hidden="true">' + compass + "</span>" + esc(s.name) + "</div>" +
      "</div>";
    pendingCut = false;
    renderRoomGuide(wallKey);
    // 다음에 쓸 당겨지기 그림을 미리 불러 둔다
    s.areas.forEach(function (a) { if (a.zoom) preloadZoom(a.zoom); });
    if (s.zoom) preloadZoom(s.zoom);
  }

  /* 모바일: 방 아래 '찾을 물건' 메모. 폰에서는 물건 이름표가 안 보이니 어디에 뭐가 있는지 알려 준다 */
  var WALL_NAME = { north: "북쪽 벽", east: "동쪽 벽", south: "남쪽 벽", west: "서쪽 벽" };
  function wallOf(id) {
    for (var k in SCENES) {
      var s = SCENES[k];
      if (s.areas.some(function (a) { return a.open === id; })) return s.kind === "wall" ? k : s.back;
    }
    return "north";
  }
  function renderRoomGuide(wallKey) {
    var main = document.querySelector(".main");
    var el = document.getElementById("room-guide");
    if (!el) { el = document.createElement("section"); el.id = "room-guide"; el.setAttribute("aria-label", "이 방에서 찾을 물건"); main.appendChild(el); }
    el.hidden = false;
    var found = PROJECTS.filter(function (p) { return viewed.indexOf(p.id) > -1; }).length;
    el.innerHTML =
      pieceTape(1) +
      '<header class="rg-head"><b>' + px("docs", 2) + "이 방에서 찾을 물건</b><span>" + found + " / " + PROJECTS.length + "</span></header>" +
      '<ul class="rg-list">' + PROJECTS.map(function (p) {
        var w = wallOf(p.id), here = w === wallKey, done = viewed.indexOf(p.id) > -1;
        return '<li class="' + (here ? "here" : "") + (done ? " done" : "") + '">' +
          '<button type="button" data-guide="' + w + '"' + (here ? ' aria-current="location"' : "") + ">" +
            '<span class="rg-box" aria-hidden="true">' + (done ? px("check", 2) : "") + "</span>" +
            '<span class="rg-item">' + esc(p.item) + "<small>" + esc(p.name) + "</small></span>" +
            '<span class="rg-wall">' + (here ? "여기 있어요" : WALL_NAME[w]) + "</span>" +
          "</button></li>";
      }).join("") + "</ul>" +
      '<p class="rg-tip">물건을 누르면 가까이 가요 · 화살표로 벽을 돌아요</p>';
  }
  function hideRoomGuide() { var el = document.getElementById("room-guide"); if (el) el.hidden = true; }

  var zoomCache = {};
  function zoomFrames(prefix) {
    var list = [];
    for (var i = 0; i < 10; i++) list.push("img/room/" + prefix + "_0" + i + ".png");
    return list;
  }
  function preloadZoom(prefix) {
    if (zoomCache[prefix]) return;
    zoomCache[prefix] = zoomFrames(prefix).map(function (src) { var im = new Image(); im.src = src; return im; });
  }
  function playZoom(prefix, reverse, done) {
    var img = screen.querySelector(".room-img");
    var room = screen.querySelector(".room");
    if (!img || !prefix) { done(); return; }
    preloadZoom(prefix);
    var frames = zoomFrames(prefix);
    if (reverse) frames.reverse();
    busy = true;
    room.classList.add("zooming");
    var i = 0;
    (function step() {
      if (i >= frames.length) { busy = false; done(); return; }
      img.src = frames[i++];
      setTimeout(step, 55);
    })();
  }

  function renderConstruction() {
    screen.innerHTML =
      '<section class="paper-screen construction">' +
        '<div class="caution" aria-hidden="true"><span>공사 중</span><span>공사 중</span><span>공사 중</span></div>' +
        '<header class="ps-head"><h2>아직 짓고 있는 방이에요</h2><p>12월에는 AI & 창업의 방만 열려 있어요. 다른 방은 문에 이름표만 붙여 뒀어요.</p></header>' +
        '<div class="doors-row">' +
          '<div class="mini-door md-1"><span class="tag-doodle">공간·건축의 방</span><i class="knob"></i></div>' +
          '<div class="mini-door md-2"><span class="tag-doodle">기획·전시의 방</span><i class="knob"></i></div>' +
          '<div class="mini-door md-3 open"><span class="tag-doodle">AI & 창업의 방</span><i class="knob"></i><b>지금 여기</b></div>' +
        "</div>" +
        '<a class="px-btn" href="#/room/south">' + px("left", 2) + "<span>방으로 돌아가기</span></a>" +
      "</section>";
  }

  /* 소개: 5점 만점 숙련도를 다섯 칸짜리 원으로 그린다(반 칸까지) */
  var SKILLS = [
    { name: "AI", sub: "글·이미지·코딩", score: 4.5 },
    { name: "포토샵", sub: "", score: 4 },
    { name: "일러스트레이터", sub: "", score: 3 }
  ];
  var TOOLS = [
    { head: "AI", items: ["Gemini", "ChatGPT", "Claude", "Claude Code", "Cursor", "PixAI", "파파고"] },
    { head: "디자인·제작", items: ["포토샵", "일러스트레이터", "블렌더"] }
  ];
  var INTRO = [
    "2018년, TRPG를 해 보고 싶어서 룰북부터 샀습니다. 그런데 같이 할 사람이 없었습니다. 그때 아쉬웠던 기억이 남아서, AI가 게임 마스터를 맡는 TRPG 사이트 LITR을 시작했습니다. 기획과 화면, 디자인은 제가 맡았고, 잘 모르는 백엔드는 함께할 팀원을 구해서 프로토타입까지 만들었습니다.",
    "캐릭터 챗도 같은 마음으로 만듭니다. 남해의 작은 마을에서 지내는 일상 챗, 북부대공과 계약결혼을 하는 로맨스 판타지, 웹소설을 옮긴 외주 챗까지 결이 다른 작품을 만들어 공개했습니다. 캐릭터 설정만 쓰고 끝내지 않고, 유저가 그 캐릭터와 오래 놀 수 있도록 상태 줄과 관계 수치, 명령어를 함께 짭니다. 외주에서는 클라이언트가 방향을 맡겨 준 만큼, 의뢰에 없던 이벤트 사이트까지 먼저 만들어 붙였습니다.",
    "만든다고 사람이 찾아오는 건 아니라는 것도 배웠습니다. 공들인 두모마을은 조용했고, 북부대공에는 사람이 몰렸습니다. 익숙한 장르에 목표가 분명한 제목을 붙인 것이 그 차이를 만들었다고 봅니다. 그래서 요즘은 설계만큼 \"누가, 왜 이걸 눌러 볼까\"를 먼저 생각합니다.",
    "AI 챗을 만들기 전에는 한인구조단에서 9개월 동안 홍보 기획파트 디자이너로 일했습니다. 국제 관광박람회 부스를 제안서부터 현장 지휘까지 맡았고, 홍보용 NFC 카드에 연결할 구조 요청 페이지를 AI로 코딩해 만들었습니다. 요양원을 카페로 바꾸는 리디자인도 했습니다. 이 사이트의 방 그림은 처음 써 본 블렌더로 만들었습니다. 해 본 적 없는 일도 일단 손대서 결과물까지 가져가는 편입니다.",
    "캐릭터를 쓰는 일과, 그 캐릭터가 사는 화면을 만드는 일 둘 다 하고 싶습니다. 그래서 오늘도 지원합니다."
  ];
  function ringSvg(score) {
    var cx = 50, cy = 50, R = 44, r = 28, gap = 4, out = "";
    function pt(rad, a) { return [cx + rad * Math.sin(a), cy - rad * Math.cos(a)]; }
    function seg(a0, a1, cls) {
      var p1 = pt(R, a0), p2 = pt(R, a1), p3 = pt(r, a1), p4 = pt(r, a0), big = a1 - a0 > Math.PI ? 1 : 0;
      return '<path class="' + cls + '" d="M' + p1 + "A" + R + "," + R + " 0 " + big + " 1 " + p2 + "L" + p3 + "A" + r + "," + r + " 0 " + big + " 0 " + p4 + 'Z"/>';
    }
    for (var k = 0; k < 5; k++) {
      var a0 = (k * 72 + gap / 2) * Math.PI / 180, a1 = ((k + 1) * 72 - gap / 2) * Math.PI / 180;
      out += seg(a0, a1, "off");
      var fill = Math.max(0, Math.min(1, score - k));
      if (fill > 0) out += seg(a0, a0 + (a1 - a0) * fill, "on");
    }
    return '<svg class="ring" viewBox="0 0 100 100" aria-hidden="true">' + out + "</svg>";
  }
  function renderAbout() {
    screen.innerHTML =
      '<section class="paper-screen about">' +
        '<header class="ps-head"><h2>자기소개서</h2><p>캐릭터를 쓰고, 그 캐릭터와 노는 규칙까지 설계합니다.</p></header>' +
        '<dl class="about-id">' +
          "<div><dt>이름</dt><dd>지은비</dd></div>" +
          "<div><dt>생년월일</dt><dd>1999.11.01</dd></div>" +
          "<div><dt>희망 직무</dt><dd>콘텐츠 기획 · 디자인</dd></div>" +
        "</dl>" +
        '<div class="about-top">' +
          '<div class="about-box"><h3>' + px("check", 2) + "숙련도</h3>" +
            '<ul class="skills">' + SKILLS.map(function (s) {
              return '<li aria-label="' + esc(s.name) + " 5점 만점에 " + s.score + '점">' + '<span class="ring-wrap">' + ringSvg(s.score) +
                '<b class="ring-num">' + s.score + "<small>/5</small></b></span>" +
                '<span class="sk-name">' + esc(s.name) + "</span>" + (s.sub ? '<small class="sk-sub">' + esc(s.sub) + "</small>" : "") + "</li>";
            }).join("") + "</ul>" +
          "</div>" +
          '<div class="about-box"><h3>' + px("case", 2) + "다루는 툴</h3>" +
            TOOLS.map(function (g) {
              return '<div class="tools"><span class="tools-head">' + esc(g.head) + "</span>" +
                g.items.map(function (x) { return '<span class="tool">' + esc(x) + "</span>"; }).join("") + "</div>";
            }).join("") +
          "</div>" +
          '<div class="about-box"><h3>' + px("star", 2) + "강점 3가지</h3><ol>" +
            "<li>캐릭터와 놀이 규칙을 함께 설계한다.</li>" +
            "<li>기획부터 화면까지 직접 만들고, 모자란 부분은 사람을 구해 채운다.</li>" +
            "<li>새 툴을 빨리 익혀 결과물로 만든다.</li>" +
          "</ol></div>" +
        "</div>" +
        '<article class="about-box about-letter"><h3>' + px("pencil", 2) + "어쩌다 올라운더가 됐냐면</h3>" +
          INTRO.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") +
        "</article>" +
      "</section>";
  }

  function renderContact() {
    screen.innerHTML =
      '<section class="paper-screen contact">' +
        '<div class="envelope">' +
          '<div class="env-flap" aria-hidden="true"></div>' +
          '<div class="env-letter">' +
            "<h2>연락 주세요</h2>" +
            "<p>새로운 프로젝트와 협업 제안은 언제든 환영합니다.</p>" +
            '<div class="env-rows">' +
              '<button type="button" class="px-btn info" data-copy="dmsql2705@gmail.com">' + px("mail", 2) + "<span>dmsql2705@gmail.com</span><small>복사</small></button>" +
            "</div>" +
          "</div>" +
          '<img class="env-stamp" src="img/deco/stamp_paw.png" alt="" aria-hidden="true">' +
        "</div>" +
      "</section>";
  }

  function renderScreen(r) {
    var type = r.key || "start";
    if (r.key !== "room") hideRoomGuide();
    switch (r.key) {
      case "": renderStart(); break;
      case "list": renderList(); break;
      case "room": renderRoom(r.parts[1] || "north"); break;
      case "construction": renderConstruction(); break;
      case "about": renderAbout(); break;
      case "contact": renderContact(); break;
      default: type = "start"; renderStart();
    }
    screen.className = "is-" + type;
    var current = { room: "room", construction: "room", list: "list", about: "about", contact: "contact" }[r.key];
    menu.querySelectorAll("[data-menu]").forEach(function (a) {
      if (a.dataset.menu === current) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }

  /* ---------- 서류철 ---------- */
  var FILE_TAB_COLORS = ["t-yellow", "t-olive", "t-pink", "t-cream", "t-yellow2"];
  var ROT = [-3, 2.4, -1.6, 3.2, -2.2, 1.4];
  /* 한 장(페이지)에 붙은 사진은 테이프 색을 하나로 맞춘다. 같은 색 안에서 모양만 바뀜 */
  var TAPE_SETS = [["pink2", "pink4", "pink1", "pink3"], ["lime1", "lime2"], ["yellow2", "yellow1"], ["olive1", "olive2"]];
  var pageTape = TAPE_SETS[0];
  function pieceTape(i) {
    return '<img class="tape tape-piece" src="img/deco/tape2_' + pageTape[i % pageTape.length] + '.png" alt="" style="--r:' + (i % 2 ? 6 : -7) + 'deg" draggable="false">';
  }
  var GALLERIES = [];
  function pieceHtml(x, i) {
    var cls = "piece" + (x.solo ? " solo" : "") + (x.pages ? " stack" : "") + (x.link ? " linked" : "");
    var open = '<figure class="' + cls + '"' + (x.wide ? " data-wide" : "") + ' style="--r:' + ROT[i % ROT.length] + 'deg">';
    var img = '<img src="img/projects/' + esc(x.file) + '" alt="' + esc(x.label) + '" loading="lazy" data-fallback="' + esc(x.label) + '">';
    var note = x.note ? '<span class="piece-note">' + esc(x.note) + "</span>" : "";
    // 누르면 바깥 글(기사)로 가는 조각
    if (x.link) {
      return open +
        '<a class="piece-inner" href="' + esc(x.link) + '" target="_blank" rel="noopener" aria-label="' + esc(x.label) + ' (새 창에서 열기)">' +
          '<span class="face front">' + img + "</span></a>" +
        pieceTape(i) + note + "</figure>";
    }
    // 여러 장을 한 묶음으로 넘겨 보는 조각
    if (x.pages) {
      GALLERIES.push({ label: x.label, pages: x.pages, tag: x.tag });
      return open +
        '<button type="button" class="piece-inner" data-gallery="' + (GALLERIES.length - 1) + '" aria-label="' + esc(x.label) + " 넘겨 보기\">" +
          '<span class="face front">' + img + "</span>" +
          '<span class="piece-pages">' + px("docs", 2) + "<b>" + x.pages.length + "장</b> 눌러서 넘겨 보기</span>" +
        "</button>" +
        pieceTape(i) + note + "</figure>";
    }
    return open +
      '<button type="button" class="piece-inner" data-flip aria-label="' + esc(x.label) + ' 뒤집어 보기">' +
        '<span class="face front">' + img + "</span>" +
        '<span class="face backside"><b>' + esc(x.label) + '</b>' +
          '<span class="zoom-btn" role="button" tabindex="0" data-zoomimg="img/projects/' + esc(x.file) + '" data-zoomlabel="' + esc(x.label) + '">크게 보기</span>' +
          '<small>다시 누르면 앞면</small></span>' +
      "</button>" +
      pieceTape(i) + note + "</figure>";
  }
  /* 사진이 1~3장뿐인 장은 사진을 키워서 판을 채운다(가장 크게 들어가는 크기를 찾아 고름) */
  function fitBoard() {
    var board = file.querySelector(".board");
    if (!board) return;
    board.classList.remove("fit", "c1", "c2", "c2l");
    board.style.removeProperty("--pw");
    if (window.matchMedia("(max-width: 899px)").matches) return;
    var pieces = Array.prototype.slice.call(board.querySelectorAll(":scope > .piece"));
    if (!pieces.length || pieces.length > 3 || board.querySelector(".pair")) return;
    var imgs = Array.prototype.slice.call(board.querySelectorAll(".piece img"));
    var waiting = imgs.filter(function (im) { return !im.complete; });
    if (waiting.length) {
      var left = waiting.length;
      waiting.forEach(function (im) {
        var done = function () { if (--left === 0) fitBoard(); };
        im.addEventListener("load", done, { once: true });
        im.addEventListener("error", done, { once: true });
      });
      return;
    }
    var refit = function () { imgs.forEach(function (im) { if (im._fit) im._fit(); }); };
    var tryLayout = function (cols, pw) {
      board.classList.add("fit");
      board.classList.toggle("c1", cols === 1);
      board.classList.toggle("c2", cols >= 2);
      // 3: 두 줄로 놓고 남는 마지막 한 장은 아래 줄 가운데에 크게
      board.classList.toggle("c2l", cols === 3);
      board.style.setProperty("--pw", pw + "%");
      refit();
      return board.scrollHeight <= board.clientHeight + 1;
    };
    var best = null;
    [1, 2, 3].forEach(function (cols) {
      if (cols === 2 && pieces.length < 2) return;
      if (cols === 3 && pieces.length !== 3) return;
      for (var pw = 100; pw >= 40; pw -= 4) {
        if (tryLayout(cols, pw)) {
          var area = pieces.reduce(function (a, pc) { return a + pc.offsetWidth * pc.offsetWidth / (parseFloat(pc.dataset.r) || 1.33); }, 0);
          if (!best || area > best.area) best = { cols: cols, pw: pw, area: area };
          break;
        }
      }
    });
    if (best) tryLayout(best.cols, best.pw);
    else { board.classList.remove("fit", "c1", "c2", "c2l"); board.style.removeProperty("--pw"); refit(); }
  }
  var fitTimer = null;
  window.addEventListener("resize", function () {
    if (layer.hidden) return;
    clearTimeout(fitTimer); fitTimer = setTimeout(fitBoard, 150);
  });

  /* 배운 점 장의 회고 카드: 글에 이미 있는 숫자와 사실만 그림으로 바꾼다 */
  function num(n) { return Number(n).toLocaleString("ko-KR"); }
  function barsHtml(rows, metric) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.value; }));
    return '<div class="lc-bars"><span class="lc-k">' + esc(metric) + "</span>" + rows.map(function (r) {
      return '<div class="lc-row' + (r.me ? " me" : "") + '"><span class="lc-lab">' + esc(r.label) + "</span>" +
        '<span class="lc-track"><i style="width:' + Math.max(2, r.value / max * 100) + '%"></i></span><b>' + num(r.value) + "</b></div>";
    }).join("") + "</div>";
  }
  function lessonHtml(L) {
    var body = "";
    if (L.type === "flow") {
      body = '<ol class="lc-flow">' + L.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") +
        '<li class="end">' + esc(L.end) + "</li></ol>";
    } else if (L.type === "bars") {
      body = barsHtml(L.rows, L.metric) + '<div class="lc-titles">' + L.titles.map(function (x) {
        return '<div><b>' + esc(x.name) + "</b>" + x.tags.map(function (g) { return '<span class="lc-tag' + (/✕/.test(g) ? " no" : "") + '">' + esc(g) + "</span>"; }).join("") + "</div>";
      }).join("") + "</div>";
    } else if (L.type === "anatomy") {
      body = '<div class="lc-anat">' + L.parts.map(function (x) {
        return '<span><b>' + esc(x.text) + "</b><small>" + esc(x.note) + "</small></span>";
      }).join('<em>+</em>') + "</div>" + barsHtml(L.rows, L.metric);
    } else if (L.type === "versus") {
      body = '<div class="lc-vs"><span></span>' + L.cols.map(function (c) { return "<b>" + esc(c) + "</b>"; }).join("") + "</div>" +
        L.metrics.map(function (m) {
          var max = Math.max.apply(null, m.values);
          return '<div class="lc-vsrow"><span class="lc-k">' + esc(m.label) + "</span>" + m.values.map(function (v, k) {
            return '<span class="lc-col' + (v === max ? " win" : "") + '"><span class="lc-track"><i style="width:' + (v / max * 100) + '%"></i></span><b>' + num(v) + "</b></span>";
          }).join("") + "</div>";
        }).join("");
    } else if (L.type === "tally") {
      var side = function (s, cls) { return '<div class="lc-side ' + cls + '"><b>' + esc(s.head) + "</b><ul>" + s.items.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>"; };
      body = '<div class="lc-tally">' + side(L.left, "in") + '<span class="lc-scale" aria-hidden="true">' + px("right", 3) + "</span>" + side(L.right, "out") + "</div>";
    }
    return '<figure class="lesson-card lt-' + L.type + '">' + pieceTape(0) +
      '<figcaption class="lc-title">' + px("star", 2) + esc(L.title) + "</figcaption>" + body +
      (L.foot ? '<p class="lc-foot">' + esc(L.foot) + "</p>" : "") +
      (L.memo ? '<span class="lc-memo">' + esc(L.memo) + "</span>" : "") + "</figure>";
  }

  function renderFile(p, tabIndex) {
    var tab = TABS[tabIndex], body = "";
    if (tab === "요약") {
      var s = p.summary;
      body = '<div class="sheet-text">' + paras(s.text) + "</div>" +
        '<dl class="facts">' +
          "<div>" + "<dt>" + px("people", 2) + "역할</dt><dd>" + esc(s.role) + "</dd></div>" +
          "<div>" + "<dt>" + px("cal", 2) + "기간</dt><dd>" + esc(s.period) + "</dd></div>" +
          "<div>" + "<dt>" + px("pencil", 2) + "툴</dt><dd>" + esc(s.tools) + "</dd></div>" +
          "<div>" + "<dt>" + px("star", 2) + "성과</dt><dd>" + esc(s.result) + "</dd></div>" +
        "</dl>";
      if (p.links && p.links.length) {
        body += '<div class="links">' + p.links.map(function (l) {
          var adult = l.adult === false ? false : p.adult;
          return '<a class="px-btn small" href="' + esc(l.url) + '" target="_blank" rel="noopener"><span>' + esc(l.label) + "</span>" +
            (adult ? "<small>로그인·성인 인증 후 열람</small>" : "") + "</a>";
        }).join("") + "</div>";
      }
    } else {
      body = '<div class="sheet-text">' + paras(p.tabs[tab]) + "</div>";
      if (tab === "배경" && p.sources) {
        body += '<p class="sources">출처: ' + p.sources.map(function (x) {
          return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.label) + "</a>";
        }).join(", ") + "</p>";
      }
    }
    GALLERIES = [];
    var pieces = p.pieces.filter(function (x) { return x.tab === tab; });
    var pIdx = Math.max(0, PROJECTS.indexOf(p));
    pageTape = TAPE_SETS[(pIdx * 2 + tabIndex) % TAPE_SETS.length];
    // 전·후처럼 짝인 사진은 한 줄에 나란히 놓고 가운데 화살표 스티커를 붙인다
    var boardHtml = "";
    for (var k = 0; k < pieces.length; k++) {
      var a = pieces[k], b = pieces[k + 1];
      if (a.pair && b && b.pair === a.pair) {
        // 화살표를 두 사진 사이에 둔다(폰에서 옆으로 넘길 때 전 → 후 순서로 보이게)
        boardHtml += '<div class="pair">' + pieceHtml(a, k) +
          '<span class="pair-arrow" aria-hidden="true">' + px("arrow", 4) + "</span>" + pieceHtml(b, k + 1) + "</div>";
        k++;
      } else boardHtml += pieceHtml(a, k);
    }
    var board = pieces.length
      ? boardHtml
      : (tab === "배운 점" && p.lesson ? lessonHtml(p.lesson) : '<p class="board-empty">이 장에는 붙일 조각이 없어요.</p>');

    file.innerHTML =
      '<div class="file-tabs" role="tablist" aria-label="서류 장">' + TABS.map(function (t, i) {
        return '<button type="button" role="tab" class="ftab ' + FILE_TAB_COLORS[i] + '" aria-selected="' + (i === tabIndex) + '" data-tab="' + i + '">' + px("folder", 2) + "<span>" + t + "</span></button>";
      }).join("") + "</div>" +
      '<button type="button" class="close" aria-label="서류철 닫기">' + px("x", 2) + "</button>" +
      '<span class="file-clip" aria-hidden="true">' + TCLIP + "</span>" +
      '<div class="file-body">' +
        '<div class="sheet">' +
          '<div class="sheet-title">' + px("leaf", 3, "leaf l") +
            '<h2 id="file-title">' + esc(p.name) + "</h2>" + px("leaf", 3, "leaf r") + "</div>" +
          '<p class="one">' + esc(p.oneLine) + "</p>" +
          '<div class="sheet-scroll' + (tab === "요약" ? "" : " big") + '" role="tabpanel">' + body + "</div>" +
        "</div>" +
        '<div class="board-wrap' + (pieces.length ? " has-pieces" : "") + '">' +
          '<div class="board' + (pieces.length === 1 ? " one" : "") + '">' + board + "</div>" +
          (pieces.length > 1 ? '<div class="swipe-hint" aria-hidden="true"><span>' + px("left", 1) + " 옆으로 넘겨 보기 " + px("right", 1) + '</span><b class="swipe-count">1 / ' + pieces.length + "</b></div>" : "") +
          '<img class="board-stamp" src="img/deco/stamp_paw.png" alt="" aria-hidden="true">' +
        "</div>" +
      "</div>";

    // 아직 없는 이미지는 '이미지 자리' 종이로 바꾼다
    file.querySelectorAll("img[data-fallback]").forEach(function (img) {
      // 사진 비율대로 폴라로이드 모양을 맞춘다(세로로 긴 신문은 세로로)
      var fitRatio = function () {
        if (!img.naturalWidth) return;
        var r = Math.max(0.55, Math.min(7, img.naturalWidth / img.naturalHeight));
        var inner = img.closest(".piece-inner"), piece = img.closest(".piece"), face = img.closest(".face");
        if (!inner || !piece || !face) return;
        piece.dataset.r = r;
        piece.style.setProperty("--pr", r);   // 폰에서 옆으로 넘기는 사진판: 사진 비율대로 너비를 정한다
        // 댓글처럼 옆으로 긴 조각은 사진판 한 줄을 다 쓴다
        piece.classList.toggle("wide", r > 2.3 || piece.hasAttribute("data-wide"));
        // 폴라로이드 여백을 뺀 안쪽이 사진 비율과 같아지도록 틀 크기를 맞춘다(사진이 잘리지 않게)
        var cs = getComputedStyle(face);
        var padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
        var padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
        var w = inner.clientWidth;
        if (w > padX) inner.style.setProperty("--ar", w / ((w - padX) / r + padY));
        else inner.style.setProperty("--ar", r);
      };
      img._fit = fitRatio;
      if (img.complete) fitRatio(); else img.addEventListener("load", fitRatio);
      img.addEventListener("error", function () {
        var piece = img.closest(".piece");
        var zb = piece && piece.querySelector(".zoom-btn");
        if (zb) zb.remove();
        var box = document.createElement("span");
        box.className = "empty";
        box.innerHTML = "<b>이미지 자리</b>" + esc(img.dataset.fallback);
        img.replaceWith(box);
      });
    });
    fitBoard();
    // 폰: 옆으로 넘기는 사진판에 지금 몇 번째 사진인지 표시
    var swipeBoard = file.querySelector(".board-wrap.has-pieces > .board");
    var swipeCount = file.querySelector(".swipe-count");
    if (swipeBoard && swipeCount) {
      var swipePieces = Array.prototype.slice.call(swipeBoard.querySelectorAll(".piece"));
      var swipeTick = null;
      swipeBoard.addEventListener("scroll", function () {
        if (swipeTick) return;
        swipeTick = requestAnimationFrame(function () {
          swipeTick = null;
          var box = swipeBoard.getBoundingClientRect(), mid = box.left + box.width / 2, best = 0, bestD = Infinity;
          swipePieces.forEach(function (pc, n) {
            var r = pc.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid);
            if (d < bestD) { bestD = d; best = n; }
          });
          swipeCount.textContent = (best + 1) + " / " + swipePieces.length;
        });
      }, { passive: true });
    }
  }

  function openFile(id, tabIndex) {
    var p = byId[id];
    if (!p) { go("#/list"); return; }
    if (layer.hidden) lastFocus = document.activeElement;
    renderFile(p, tabIndex);
    layer.hidden = false;
    document.body.style.overflow = "hidden";
    document.body.classList.add("file-open");
    markViewed(id);
    var sel = file.querySelector('[data-tab="' + tabIndex + '"]');
    (sel || file.querySelector(".close")).focus();
  }
  function hideFile() {
    if (layer.hidden) return;
    layer.hidden = true;
    document.body.style.overflow = "";
    document.body.classList.remove("file-open");
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    if (parse().key === "list") renderList(); // 도장 갱신
    if (endingPending) setTimeout(showEnding, 350);
  }
  function closeFile() {
    if (openedInSite) { openedInSite = false; history.back(); }
    else { go(behindRoute || "#/list"); }
  }

  /* ---------- 화면 크기: 방 그림을 정수 배율(4배/3배)로 맞춘다 ---------- */
  function fit() {
    var w = window.innerWidth, h = window.innerHeight;
    var mobile = w < 900;
    folder.classList.toggle("is-mobile", mobile);
    document.body.classList.toggle("is-mobile", mobile);
    var root = document.documentElement;
    if (mobile) { root.style.removeProperty("--s"); folder.classList.remove("tc-top", "tc-narrow"); return; }
    var resumeW = w >= 1600 ? 300 : 250;
    folder.style.setProperty("--rw", resumeW + "px");
    // 큰 배율부터 시도해서 가로와 세로가 모두 창 안에 들어오는 첫 배율을 고른다.
    // 정수 배율(4·3배)이 가장 또렷하고, 창이 작아지면 2.75 → 1.5배까지 줄인다.
    // 근무 기록표는 아래(below)가 기본, 세로가 모자라면 탭 줄 옆(top)으로 올린다.
    var scales = [4, 3, 2.75, 2.5, 2.25, 2, 1.75, 1.5], tries = [];
    scales.forEach(function (sc) { tries.push([sc, "below"], [sc, "top"]); });
    var desk = folder.parentNode, cs = getComputedStyle(desk);
    var padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 6; // 6: 서류철 아래 그림자
    var padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    var maxByWidth = (w - resumeW - 140) / 320;
    var mainEl = folder.querySelector(".main");
    // 창이 좁으면 근무 기록표를 촘촘한 모양으로 바꾼다(게이지 이름을 아이콘 아래로)
    folder.classList.toggle("tc-narrow", w < 1240);
    for (var i = 0; i < tries.length; i++) {
      var sc = tries[i][0], mode = tries[i][1];
      if (sc > maxByWidth + .01 && i < tries.length - 2) continue;
      root.style.setProperty("--s", sc);
      folder.classList.toggle("tc-top", mode === "top");
      var fitsH = folder.offsetHeight + padY <= h;
      var fitsW = folder.offsetWidth + padX <= w && mainEl.scrollWidth <= mainEl.clientWidth + 12; // 12: 뒤에 겹친 종이(살짝 비껴 놓음)만큼은 넘쳐도 괜찮다
      if (fitsH && fitsW) break;
    }
    // 이력서가 넘치면 안내 칸을 접는다
    var body = resume.querySelector(".r-body");
    resume.classList.remove("short");
    if (body && body.scrollHeight > body.clientHeight + 2) resume.classList.add("short");
  }

  /* ---------- 주소가 바뀔 때 ---------- */
  function route() {
    var r = parse();
    closeDrawer();
    if (r.key === "p") {
      var tabIndex = Math.max(0, Math.min(TABS.length - 1, parseInt(r.parts[2], 10) || 0));
      if (behindRoute === null) {               // 서류철 주소로 바로 들어온 경우
        behindRoute = "#/list";
        openedInSite = false;
        renderScreen({ key: "list", parts: ["list"] });
      }
      openFile(r.parts[1], tabIndex);
    } else {
      behindRoute = location.hash || "#/";
      hideFile();
      renderScreen(r);
    }
  }

  /* ---------- 누르기 ---------- */
  document.addEventListener("click", function (e) {
    var z = e.target.closest("[data-zoomimg]");
    if (z) { e.preventDefault(); e.stopPropagation(); openLightbox(z.dataset.zoomimg, z.dataset.zoomlabel); return; }
    var gn = e.target.closest("[data-gal]");
    if (gn) { e.preventDefault(); galleryMove(parseInt(gn.dataset.gal, 10)); return; }
    if (e.target.closest("#lightbox")) {
      // 묶음을 넘겨 볼 때는 사진·설명을 눌러도 닫히지 않는다(바깥이나 닫기 단추만)
      if (gal && e.target.closest(".gal-box") && !e.target.closest(".gal-close")) return;
      closeLightbox(); return;
    }
    var gd = e.target.closest("[data-guide]");
    if (gd) {
      var cur = parse().parts[1] || "north", target = gd.dataset.guide;
      if (cur !== target) { pendingCut = true; go("#/room/" + target); }
      var rm = screen.querySelector(".room"); if (rm) rm.scrollIntoView({ block: "nearest" });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    var g = e.target.closest("[data-gallery]");
    if (g) { e.preventDefault(); openGallery(parseInt(g.dataset.gallery, 10)); return; }
    var t = e.target.closest("[data-open],[data-tab],.close,[data-copy],[data-go],[data-back],[data-turn],[data-hw],[data-flip],.tc-face");
    if (!t) return;
    if (busy) { e.preventDefault(); return; }
    if (t.dataset.open) {
      e.preventDefault();
      openedInSite = true;
      go("#/p/" + t.dataset.open);
    } else if (t.dataset.tab) {
      var id = parse().parts[1];
      history.replaceState(null, "", "#/p/" + id + (t.dataset.tab === "0" ? "" : "/" + t.dataset.tab));
      openFile(id, parseInt(t.dataset.tab, 10));
    } else if (t.classList.contains("close")) {
      closeFile();
    } else if (t.dataset.go) {
      setFace("back", 900);
      var target = t.dataset.go;
      playZoom(t.dataset.zoom, false, function () { go("#/room/" + target); });
    } else if (t.dataset.back) {
      var back = t.dataset.back;
      setFace("front");
      playZoom(t.dataset.zoom, true, function () { go("#/room/" + back); });
    } else if (t.dataset.turn) {
      setFace(t.dataset.dir, 1200);
      pendingCut = true;
      go("#/room/" + t.dataset.turn);
    } else if (t.dataset.hw) {
      store.set("allrounder.hw", t.dataset.hw);
      renderStart();
    } else if (t.hasAttribute("data-flip")) {
      t.closest(".piece").classList.toggle("flipped");
    } else if (t.classList.contains("tc-face")) {
      squash();
    } else if (t.dataset.copy) {
      var text = t.dataset.copy;
      var done = function () { showToast("복사했어요: " + text); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { showToast(text); });
      } else { showToast(text); }
    }
  });
  layer.addEventListener("click", function (e) { if (e.target === layer) closeFile(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && lightbox) { closeLightbox(); return; }
    if (gal && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); galleryMove(e.key === "ArrowLeft" ? -1 : 1); return; }
    if ((e.key === "Enter" || e.key === " ") && document.activeElement && document.activeElement.dataset && document.activeElement.dataset.zoomimg) {
      e.preventDefault(); openLightbox(document.activeElement.dataset.zoomimg, document.activeElement.dataset.zoomlabel); return;
    }
    if (e.key === "Escape" && !layer.hidden) { closeFile(); return; }
    if (!layer.hidden || busy) return;
    var room = screen.querySelector(".room");
    if (!room || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    var btn = e.key === "ArrowLeft" ? room.querySelector(".a-left")
      : e.key === "ArrowRight" ? room.querySelector(".a-right")
      : (e.key === "ArrowDown" || e.key === "Backspace") ? room.querySelector(".back-btn") : null;
    if (btn) { e.preventDefault(); btn.click(); }
  });

  /* 사진 크게 보기 */
  var lightbox = null;
  function openLightbox(src, label) {
    closeLightbox();
    lightbox = document.createElement("div");
    lightbox.id = "lightbox";
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-label", label + " 크게 보기");
    lightbox.innerHTML = '<figure><img src="' + esc(src) + '" alt="' + esc(label) + '"><figcaption>' + esc(label) + '<small>아무 데나 누르면 닫혀요</small></figcaption></figure>';
    document.body.appendChild(lightbox);
  }
  function closeLightbox() { if (lightbox) { lightbox.remove(); lightbox = null; } gal = null; }

  /* 여러 장 묶음 넘겨 보기 */
  var gal = null;
  function openGallery(index) {
    var g = GALLERIES[index];
    if (!g) return;
    closeLightbox();
    gal = { label: g.label, pages: g.pages, tag: g.tag, i: 0 };
    lightbox = document.createElement("div");
    lightbox.id = "lightbox";
    lightbox.className = "gal";
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-label", g.label + " 넘겨 보기");
    lightbox.innerHTML =
      '<div class="gal-box">' +
        '<button type="button" class="gal-close" aria-label="닫기">' + px("x", 2) + "</button>" +
        '<button type="button" class="gal-nav prev" data-gal="-1" aria-label="앞 장">' + px("left", 3) + "</button>" +
        '<figure><img alt=""><figcaption class="gal-cap" aria-live="polite"></figcaption></figure>' +
        '<button type="button" class="gal-nav next" data-gal="1" aria-label="다음 장">' + px("right", 3) + "</button>" +
      "</div>";
    document.body.appendChild(lightbox);
    galleryShow();
    lightbox.querySelector(".gal-nav.next").focus();
  }
  function galleryShow() {
    if (!gal || !lightbox) return;
    var pg = gal.pages[gal.i];
    var img = lightbox.querySelector("img");
    img.src = "img/projects/" + pg.file;
    img.alt = gal.label + " " + (gal.i + 1) + "쪽: " + pg.title;
    lightbox.querySelector(".gal-cap").innerHTML =
      '<span class="gal-head"><b>' + (gal.i + 1) + " / " + gal.pages.length + "</b>" + esc(pg.title) + (gal.tag ? '<em class="gal-tag">' + esc(gal.tag) + "</em>" : "") + "</span>" +
      "<p>" + esc(pg.desc) + "</p>" +
      "<small>" + esc(gal.label) + " · 바깥을 누르면 닫혀요</small>";
  }
  function galleryMove(d) {
    if (!gal) return;
    gal.i = (gal.i + d + gal.pages.length) % gal.pages.length;
    galleryShow();
  }

  /* 모바일 서랍 */
  var drawerBtn = $("drawer-btn");
  function closeDrawer() { document.body.classList.remove("drawer-open"); drawerBtn.setAttribute("aria-expanded", "false"); }
  drawerBtn.addEventListener("click", function () {
    var open = !document.body.classList.contains("drawer-open");
    document.body.classList.toggle("drawer-open", open);
    drawerBtn.setAttribute("aria-expanded", String(open));
  });

  var toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2200);
  }

  renderResume();
  renderMenu();
  folder.insertAdjacentHTML("beforeend", '<span class="folder-clip" aria-hidden="true">' + TCLIP + "</span>");
  renderTimecard();
  fit();
  window.addEventListener("resize", fit);
  // 글씨체와 그림이 다 불러와지면 크기가 조금 달라지므로 한 번 더 맞춘다
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener("load", fit);
  window.addEventListener("hashchange", route);
  route();
})();
