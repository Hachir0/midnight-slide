"use strict";

// Connection lifecycle and pairing controls for two drivers.
// Manual WebRTC pairing. The alternative LAN host exposes a private stream to each player.
let link = null,
  pc = null,
  tabSignal = null,
  netRole = 0,
  netUp = false,
  lanOnly = false,
  flow = "",
  dialog = null,
  returnMode = null;
let latest = null,
  otherCar = null,
  peerModel = null,
  peerSkid = null,
  rxAt = 0,
  txAt = 0,
  netSeq = 0,
  peerSmokeAt = 0;
const relay = /^\/game\/[a-f0-9]{40}\/$/.test(location.pathname) && location.protocol === "http:";
let stream = null,
  pending = 0,
  remoteSeq = -1,
  lastPeerState = 0;
function openSheet(id) {
  if (dialog) return;
  hideMap();
  returnMode = mode;
  dialog = id;
  focusGame();
  mode = "pause";
  $(id).hidden = false;
  audio();
}
function closeSheet() {
  if (!dialog) return;
  if (dialog === "locations") cancelMapJob();
  $(dialog).hidden = true;
  dialog = null;
  mode = returnMode;
  returnMode = null;
  focusGame();
  last = performance.now();
  audio();
}
function note(text) {
  $("netText").textContent = text;
}
function connectionUI() {
  let title = netUp ? "В сети · 2/2" : relay ? "Комната LAN" : flow ? "Подключение" : "С другом";
  $("duoName").textContent = title;
  $("netOptions").textContent = netUp ? "Подключено" : "Подключение";
  $("duo").classList.toggle("live", netUp);
  $("directBox").hidden = relay || netUp;
  $("transport").hidden = !!flow;
  $("setupButtons").hidden = !!flow;
  $("inWrap").hidden = !["offer", "join"].includes(flow);
  $("outWrap").hidden = !["offer", "answer"].includes(flow);
  $("cancelPair").hidden = !(flow || netUp || (relay && stream));
  $("cancelPair").textContent = netUp || stream ? "Отключиться" : "Начать заново";
  $("goPair").hidden = !netUp && !relay;
  $("fallback").hidden = netUp || relay;
  $("goPair").textContent = relay && !stream ? "Войти в комнату" : "Выехать";
  $("protocol").textContent = lanOnly
    ? "В одной сети Wi-Fi или LAN обменяйтесь двумя кодами. Внешний сервер не используется."
    : "Оба откройте этот HTML. Создай заезд, передай код другу и вставь его ответ. Для прямой связи используется STUN Cloudflare. Коды могут содержать IP-адреса, отправляйте их только друг другу.";
  $("wan").classList.toggle("selected", !lanOnly);
  $("lan").classList.toggle("selected", lanOnly);
  $("inLabel").textContent =
    flow === "offer" ? "2   ·   Вставь ответ друга" : "Вставь приглашение друга";
  $("outLabel").textContent =
    flow === "offer" ? "1   ·   Отправь приглашение" : "Передай этот ответ другу";
  $("accept").textContent = flow === "offer" ? "Подключиться" : "Создать ответ";
  $("copy").textContent = "Копировать";
}
function showNet() {
  openSheet("pair");
  connectionUI();
  if (netUp)
    note("Связь установлена. Нажмите «Выехать» каждый на своём ПК. Для дуэли нажмите G во время езды.");
}
function stopTabSignal() {
  tabSignal?.close();
  tabSignal = null;
}
function networkReady() {
  stopTabSignal();
  if (race || invite) endRace();
  halfDelay = peerClock = 0;
  closedRace = 0;
  netUp = true;
  heardEvent = 0;
  hornUntil = 0;
  lastDistant = -1000;
  flow = "";
  connectionUI();
  note("Вы в одной комнате. Оба нажмите «Выехать». Для дуэли нажмите G во время езды.");
  if (mode === "play") info("Друг подключился");
}
function disconnect(msg = "") {
  stopTabSignal();
  if (race?.duo || invite) endRace();
  netUp = false;
  flow = "";
  remoteSeq = -1;
  rxAt = 0;
  lastPeerState = 0;
  latest = null;
  otherCar = null;
  peerSkid = null;
  peerModel = null;
  let old = pc;
  pc = null;
  link = null;
  if (old) old.close();
  if (stream) stream.close();
  stream = null;
  $("inCode").value = $("outCode").value = "";
  $("accept").disabled = false;
  connectionUI();
  note(msg);
}
function chooseMethod(local) {
  lanOnly = local;
  note("");
  connectionUI();
}
function encode(c) {
  return "MS31." + (lanOnly ? "L" : "I") + "." + (c.type === "offer" ? "A" : "B") + "." + btoa(c.sdp);
}
function decode(wanted) {
  let parts = $("inCode").value.replace(/\s+/g, "").split(".");
  if (parts.length !== 4 || parts[0] !== "MS31" || parts[2] !== wanted)
    throw Error(
      "Нужен полный код " + (wanted === "A" ? "приглашения" : "ответа") + " из этой версии игры.",
    );
  if (parts[1] !== (lanOnly ? "L" : "I"))
    throw Error("У вас разные режимы сети. Вернитесь назад и выберите одинаковый режим.");
  let s = atob(parts[3]);
  if (
    s.length > 11500 ||
    !s.startsWith("v=0") ||
    !/m=application /.test(s) ||
    /m=(audio|video) /.test(s)
  )
    throw Error("Неверный код");
  return { type: wanted === "A" ? "offer" : "answer", sdp: s };
}
function onChannel(c, owner) {
  if (owner !== pc || link) return;
  c.binaryType = "arraybuffer";
  link = c;
  c.onmessage = (e) => {
    if (c === link) receive(e.data);
  };
  c.onopen = () => {
    if (c === link) networkReady();
  };
  c.onclose = () => {
    if (c === link) disconnect("Связь закрыта. Можно создать новый заезд.");
  };
}
// Sample before failure: Chrome can drop the candidate pairs from getStats()
// as soon as ICE fails. Only use counters, never expose addresses or codes.
async function lanCheck(conn) {
  const stats = await conn.getStats();
  const pairs = [...stats.values()].filter((s) => s.type === "candidate-pair");
  if (!pairs.length) return "Браузер не нашёл подходящую пару адресов.";
  if (pairs.some((p) => p.requestsSent > 0) && pairs.every((p) => p.responsesReceived === 0))
    return "Запросы по UDP остались без ответа.";
  return "";
}
function makePeer(isGuest) {
  let conn = new RTCPeerConnection({
    iceServers: lanOnly ? [] : [{ urls: "stun:stun.cloudflare.com:3478" }],
  });
  pc = conn;
  netRole = isGuest ? 1 : 0;
  if (isGuest && read("paint", null) === null && modelId === 0) {
    paintIndex = 4;
    settings();
  }
  let issue = "";
  if (lanOnly) {
    conn.oniceconnectionstatechange = () => {
      const checking = () => pc === conn && !netUp && conn.iceConnectionState === "checking";
      if (!checking()) return;
      setTimeout(async () => {
        if (!checking()) return;
        const hint = await lanCheck(conn).catch(() => "");
        if (!checking() || !hint) return;
        issue = hint;
        const action = isGuest ? "Передай ответ создателю заезда." : "Проверьте, что вы в одной сети.";
        note(action + " " + issue + " Продолжаю подключение…");
      }, 5000);
    };
  }
  conn.onconnectionstatechange = () => {
    if (conn !== pc) return;
    if (conn.connectionState === "failed") {
      if (lanOnly && !netUp) {
        const reason = issue || "Прямая связь по локальной сети не установлена.";
        disconnect(reason + " Обменяйтесь свежими кодами или откройте LAN-комнату по ссылке.");
      } else disconnect("Прямая связь недоступна. Попробуйте LAN-комнату через Radmin VPN или Tailscale.");
      return;
    }
    if (conn.connectionState === "disconnected") note("Связь прервалась, ждём восстановления…");
    if (conn.connectionState === "connected" && netUp) note("Связь установлена.");
  };
  conn.ondatachannel = (e) => onChannel(e.channel, conn);
  if (!isGuest) onChannel(conn.createDataChannel("bay09", { ordered: false, maxRetransmits: 0 }), conn);
  return conn;
}
async function gather(conn, desc) {
  await conn.setLocalDescription(desc);
  if (conn.iceGatheringState !== "complete")
    await new Promise((resolve) => {
      let end = () => {
        clearTimeout(timer);
        conn.onicegatheringstatechange = null;
        resolve();
      };
      let timer = setTimeout(end, lanOnly ? 3200 : 6200);
      conn.onicegatheringstatechange = () => {
        if (conn.iceGatheringState === "complete") end();
      };
    });
  if (conn !== pc) return;
  let d = conn.localDescription;
  if (!d.sdp.includes("a=candidate:"))
    throw Error(
      "Браузер не нашёл доступный сетевой адрес. Попробуйте Chrome или Edge либо комплект LAN.",
    );
  trySameBrowser(conn);
  $("outCode").value = encode(d);
  return !lanOnly && !/typ srflx/.test(d.sdp)
    ? " Внешний адрес не найден. Если связи нет, попробуйте комплект LAN."
    : "";
}
// A host and guest in the same browser partition may have no working route
// through their network adapters. Match the offer and its exact UDP ports
// locally. Only a probe and its reply cross the channel, never the invite.
function trySameBrowser(conn) {
  if (!lanOnly || typeof BroadcastChannel === "undefined") return;
  const guest = conn.localDescription.type === "answer";
  const offer = guest ? conn.remoteDescription : conn.localDescription;
  const fingerprint = offer.sdp.match(/^a=fingerprint:sha-256 ([\da-f:]+)/im)?.[1];
  const hosts = [...offer.sdp.matchAll(/^a=(candidate:\S+ 1 udp \d+ )[\w.-]+\.local (\d{1,5}) typ host\b/gim)];
  if (!hosts.length || !fingerprint) return;
  const key = JSON.stringify([fingerprint, ...hosts.map((m) => m[2])]);
  try {
    const signal = new BroadcastChannel("midnight-slide/ice/" + key);
    tabSignal = signal;
    signal.onmessage = ({ data }) => {
      if (pc !== conn || tabSignal !== signal || netUp) return;
      if (!guest) {
        if (data === "probe") signal.postMessage("ready");
        return;
      }
      if (data !== "ready") return;
      stopTabSignal();
      for (const [, prefix, port] of hosts) {
        const candidate = prefix + "127.0.0.1 " + port + " typ host";
        conn.addIceCandidate({ candidate, sdpMLineIndex: 0 }).catch(() => {});
      }
    };
    if (guest) signal.postMessage("probe");
  } catch {
    // Storage isolation can block BroadcastChannel. Normal ICE continues.
    stopTabSignal();
  }
}
function explain(e) {
  return e.name === "Error"
    ? e.message
    : "Не удалось обработать код. Используйте свежие коды из Chrome или Edge и проверьте режим сети.";
}
async function offer() {
  disconnect();
  flow = "pending";
  connectionUI();
  note("Собираю адреса для подключения…");
  let conn;
  try {
    conn = makePeer(false);
    let warning = await gather(conn, await conn.createOffer());
    if (pc !== conn) return;
    flow = "offer";
    connectionUI();
    note("Друг выбирает «Ввести код» и присылает тебе ответ." + warning);
  } catch (e) {
    if (!conn || pc === conn) disconnect(explain(e));
  }
}
async function accept() {
  let conn;
  try {
    let join = flow === "join",
      d = decode(join ? "A" : "B");
    $("accept").disabled = true;
    if (join) {
      note("Готовлю ответ…");
      conn = makePeer(true);
      await conn.setRemoteDescription(d);
      let warn = await gather(conn, await conn.createAnswer());
      if (pc !== conn || netUp) return;
      flow = "answer";
      connectionUI();
      note("Скопируй ответ и отправь создателю заезда. Оставь игру открытой." + warn);
    } else {
      conn = pc;
      await conn.setRemoteDescription(d);
      if (pc !== conn || netUp) return;
      flow = "waiting";
      connectionUI();
      note("Устанавливаю соединение…");
    }
    setTimeout(() => {
      if (pc === conn && !netUp)
        note(
          "Соединения пока нет. Убедитесь, что ответ вставлен у создателя. Если прямая связь блокируется, используйте комплект LAN.",
        );
    }, 24000);
  } catch (e) {
    if (!conn) note(explain(e));
    else if (conn === pc) disconnect(explain(e));
  } finally {
    $("accept").disabled = false;
  }
}
function beginRelay() {
  if (!relay || stream) return;
  let source = new EventSource("events");
  stream = source;
  note("Ждём второго игрока. Ссылку для друга показывает окно сервера.");
  source.addEventListener("seat", (ev) => {
    netRole = Number(ev.data);
    if (netRole === 1 && read("paint", null) === null && modelId === 0) paintIndex = 4;
    settings();
  });
  source.addEventListener("online", () => {
    remoteSeq = -1;
    networkReady();
  });
  source.addEventListener("away", () => {
    netUp = false;
    latest = otherCar = null;
    peerModel = null;
    remoteSeq = -1;
    connectionUI();
    note("Ждём друга. Его адрес подключения есть в окне сервера.");
  });
  source.addEventListener("busy", () => {
    if (stream === source) disconnect("Эта ссылка уже открыта. У каждого игрока своя ссылка.");
  });
  source.onmessage = (ev) => {
    if (stream === source) receive(ev.data);
  };
  source.onerror = () => {
    if (stream === source) {
      netUp = false;
      otherCar = latest = null;
      peerModel = null;
      connectionUI();
      note("Сервер недоступен. Проверьте сеть и окно сервера. Повторяю попытку…");
    }
  };
  connectionUI();
}
function initNet() {
  $("wan").onclick = () => chooseMethod(false);
  $("lan").onclick = () => chooseMethod(true);
  $("host").onclick = offer;
  $("join").onclick = () => {
    disconnect();
    flow = "join";
    connectionUI();
    $("inCode").focus();
  };
  $("accept").onclick = accept;
  $("copy").onclick = async () => {
    let el = $("outCode");
    el.select();
    let ok = false;
    try {
      await navigator.clipboard.writeText(el.value);
      ok = true;
    } catch {
      try {
        ok = document.execCommand("copy");
      } catch {}
    }
    $("copy").textContent = ok ? "Скопировано" : "Ctrl + C";
  };
  $("cancelPair").onclick = () => disconnect(relay ? "Можно вернуться в комнату." : "");
  $("closePair").onclick = closeSheet;
  $("netBadge").onclick = $("netOptions").onclick = $("duo").onclick = showNet;
  $("goPair").onclick = () => {
    if (relay && !stream) {
      beginRelay();
      return;
    }
    closeSheet();
    if (mode === "pause") pause();
    if (mode === "menu") {
      stopAt = 0;
      start();
    }
  };
  window.addEventListener("pagehide", () => {
    stopTabSignal();
    stream?.close();
    pc?.close();
  });
  setInterval(() => {
    if (netUp && mode === "pause" && performance.now() - txAt > 650) {
      sendState();
      txAt = performance.now();
    }
  }, 1000);
  connectionUI();
  if (relay) beginRelay();
}
