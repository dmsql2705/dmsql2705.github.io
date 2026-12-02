/* 방 안의 장면 8개.
   image: img/ 안의 그림 파일. 방 그림은 320x180이고, 화면 크기에 맞춰 4배(1280x720) 또는 3배(960x540)로 보여 준다.
   left/right: 좌우 화살표로 가는 장면. back: 가까이 본 장면에서 돌아가는 곳.
   zoom: 벽 → 가까이로 갈 때 재생할 10장 묶음(_00~_09)의 앞부분 이름. 돌아갈 때는 거꾸로 재생한다.
   areas: 누르는 영역. x, y, w, h는 320x180 그림 기준 픽셀이다(12/1 그림에서 잰 값). */
window.SCENES = {
  "north": {
    name: "북쪽 벽", kind: "wall", image: "room/v10_N.png",
    left: "west", right: "east",
    areas: [ { label: "책상 가까이 보기", go: "north-desk", zoom: "zoom_N", x: 98, y: 72, w: 140, h: 92 } ]
  },
  "north-desk": {
    name: "북쪽 책상 앞", kind: "close", image: "room/zoom_N_09.png", back: "north", zoom: "zoom_N",
    areas: [
      { label: "계약서·펜 → 북부대공(남)", open: "north-m", x: 0, y: 0, w: 160, h: 180 },
      { label: "맥주잔·대검 → 북부 여대공(여)", open: "north-f", x: 160, y: 0, w: 160, h: 180 }
    ]
  },
  "east": {
    name: "동쪽 벽", kind: "wall", image: "room/v09_E.png",
    left: "north", right: "south",
    areas: [
      { label: "서핑보드 가까이 보기", go: "east-board", zoom: "zoom_E_board", x: 98, y: 58, w: 34, h: 100 },
      { label: "폴더폰 가까이 보기", go: "east-phone", zoom: "zoom_E_phone", x: 178, y: 82, w: 52, h: 84 }
    ]
  },
  "east-board": {
    name: "서핑보드 앞", kind: "close", image: "room/zoom_E_board_09.png", back: "east", zoom: "zoom_E_board",
    areas: [ { label: "서핑보드 → 두모마을", open: "dumo", x: 128, y: 5, w: 64, h: 170 } ]
  },
  "east-phone": {
    name: "폴더폰 앞", kind: "close", image: "room/zoom_E_phone_09.png", back: "east", zoom: "zoom_E_phone",
    areas: [ { label: "폴더폰 → 연애는 선택 결혼은 필수", open: "outsource", x: 128, y: 8, w: 64, h: 140 } ]
  },
  "south": {
    name: "남쪽 벽", kind: "wall", image: "room/v09_S.png",
    left: "east", right: "west",
    areas: [ { label: "문 열어 보기", page: "construction", x: 132, y: 58, w: 56, h: 100 } ]
  },
  "west": {
    name: "서쪽 벽", kind: "wall", image: "room/v09_W.png",
    left: "south", right: "north",
    areas: [ { label: "주사위 가까이 보기", go: "west-dice", zoom: "zoom_W_dice", x: 118, y: 98, w: 84, h: 76 } ]
  },
  "west-dice": {
    name: "주사위 앞", kind: "close", image: "room/zoom_W_dice_09.png", back: "west", zoom: "zoom_W_dice",
    areas: [ { label: "주사위 → LITR", open: "litr", x: 104, y: 40, w: 114, h: 102 } ]
  }
};
