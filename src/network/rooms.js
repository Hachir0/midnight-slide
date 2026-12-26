"use strict";

// Only the Worker build has a same-origin WebSocket endpoint.
let roomsEnabled = false, roomMode = false, room = null;
const roomAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function parseRoomCode(value) {
  const code = value.trim().split("#room=").pop().replace(/[\s-]/g, "").toUpperCase();
  return code.length === 10 && [...code].every((c) => roomAlphabet.includes(c)) ? code : "";
}

function roomUI() {
  $("rooms").hidden = !roomsEnabled;
  $("rooms").classList.toggle("selected", roomMode);
  $("roomSetup").hidden = !roomMode || !!room;
  $("roomShare").hidden = !room?.ready || room.role !== "host" || netUp;
  $("protocol").hidden = roomMode;
  $("setupButtons").hidden = roomMode || !!flow;
  $("fallback").hidden = roomMode || netUp || relay;
  $("wan").classList.toggle("selected", !roomMode && !lanOnly);
  $("lan").classList.toggle("selected", !roomMode && lanOnly);
  if (room) {
    $("roomCode").value = room.code.slice(0, 5) + "-" + room.code.slice(5);
    $("roomLink").value = location.origin + "/#room=" + room.code;
  }
}

function stopRoom() {
  const previous = room;
  room = null;
  if (!previous) return;
  clearTimeout(previous.retry);
  clearInterval(previous.watch);
  previous.socket?.close(1000);
  $("roomLink").value = $("roomCode").value = "";
  $("joinCode").value = "";
}

function waitForRoom(message) {
  if (netUp && mode === "play") info(message);
  if (race?.duo || invite) endRace();
  netUp = false;
  remoteSeq = -1;
  latest = otherCar = peerModel = peerSkid = null;
  lastPeerState = rxAt = 0;
  flow = "room";
  connectionUI();
  note(message);
}

function connectRoom(session) {
  const url = new URL("/rooms", location.origin);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(url, ["slide-v1", session.role, session.code, session.key]);
  session.socket = socket;
  let lastMessage = performance.now();
  function lost(code) {
    if (room !== session || session.socket !== socket) return;
    clearInterval(session.watch);
    session.socket = null;
    socket.close();
    session.ready = false;
    const reason = {
      4001: "Комната не найдена. Проверь код и попроси друга открыть комнату.",
      4002: "Место занято. В комнате могут быть только два игрока.",
      4003: "Подключение заменено.",
      4004: "Сервер отклонил игровые данные. Обнови страницу.",
      4005: "Организатор закрыл комнату.",
    }[code];
    if (reason || session.attempts >= 5) {
      const message = reason || "Сервер недоступен. Проверь интернет или попробуй позже.";
      if (mode === "play") info(message, 4);
      disconnect(message);
      return;
    }
    waitForRoom("Восстанавливаем соединение…");
    const delay = Math.min(8000, 1000 * 2 ** session.attempts++);
    session.retry = setTimeout(() => connectRoom(session), delay);
  }
  socket.onclose = (event) => lost(event.code);
  session.watch = setInterval(() => {
    if (performance.now() - lastMessage > 20000) lost();
    else if (socket.readyState === WebSocket.OPEN) socket.send("ping");
  }, 7000);
  socket.onmessage = ({ data }) => {
    if (room !== session || session.socket !== socket) return;
    lastMessage = performance.now();
    if (data === "online" || data === "waiting") {
      session.attempts = 0;
      session.ready = true;
      if (data === "online") {
        remoteSeq = -1;
        networkReady();
      } else waitForRoom("Отправь другу ссылку или код. Ждём второго игрока…");
    } else if (data === "away") {
      waitForRoom("Друг отключился. Ждём его возвращения…");
    } else if (netUp && data[0] === "[") receive(data);
  };
}

function openRoom(host) {
  const code = host
    ? Array.from(crypto.getRandomValues(new Uint8Array(10)), (v) => roomAlphabet[v % 32]).join("")
    : parseRoomCode($("joinCode").value);
  if (!code) return note("Вставь ссылку или код из 10 символов.");
  disconnect();
  netRole = host ? 0 : 1;
  room = {
    role: host ? "host" : "guest", code, attempts: 0,
    key: crypto.randomUUID().replaceAll("-", ""),
  };
  $("copyRoom").textContent = "Копировать ссылку";
  waitForRoom("Подключаемся…");
  connectRoom(room);
}

function initRooms() {
  roomsEnabled = document.documentElement.hasAttribute("data-online") && window.isSecureContext;
  if (!roomsEnabled) return;
  roomMode = true;
  $("wan").textContent = "WebRTC";
  $("lan").textContent = "LAN";
  $("rooms").onclick = () => {
    roomMode = true;
    note("");
    connectionUI();
  };
  $("hostRoom").onclick = () => openRoom(true);
  $("joinRoom").onclick = () => openRoom(false);
  $("joinCode").onkeydown = (event) => {
    if (event.key === "Enter") openRoom(false);
  };
  $("copyRoom").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("roomLink").value);
      $("copyRoom").textContent = "Скопировано";
    } catch {
      $("roomLink").select();
      $("copyRoom").textContent = "Ctrl + C";
    }
  };
  if (location.hash.startsWith("#room=")) {
    $("joinCode").value = parseRoomCode(location.hash);
    history.replaceState(null, "", location.pathname);
    showNet();
    note($("joinCode").value ? "Друг пригласил тебя в заезд. Нажми «Войти»." : "Некорректная ссылка.");
  }
}
