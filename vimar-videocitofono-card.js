/*
 * Vimar Videocitofono Card — stile Nexus (coerente con Nice / Irrigazione / Centrale Termica)
 * Monitor targa + Rispondi / Apriporta / Riaggancia + Non disturbare / Videosegreteria + stato SIP.
 * File singolo, custom element vanilla. Nessun build. Compatibile tema chiaro e scuro.
 */
const VERSION = "0.3.10";

// Interruttore per-dispositivo della plancia automatica: lo stesso della scheda
// "nexus-videocitofono-guardian" dell'integrazione Nexus Videocitofono (stessa chiave in
// localStorage, quindi vale per questo dispositivo/indirizzo). Sta anche qui perche' la plancia
// e' dappertutto, anche nelle dashboard fatte a mano senza la scheda del guardiano.
const NX_GUARD_KEY = "nexus_vdc_guardian";
const NX_GUARD_EVT = "nexus-vdc-guardian-changed";
const DISP_INATTIVA_MS = 15000;
const DISP_DOPO_CAMBIO_MS = 2000;
// Microfono chiesto con Rispondi/Autoaccensione ma collegamento non ancora aperto (Vimar): parte
// quando il collegamento si apre, solo entro questi tempi dal tocco. Aperto una volta, nella
// stessa conversazione si riapre anche dopo (card uscita e rientrata, Stato con un vuoto).
const NX_MIC_WAIT_MS = 30000;
const NX_MIC_AUTOSTART_MS = 10000;
// Card staccata e riattaccata entro questo tempo (colonne della vista ridisposte): senza sensore
// Stato la richiesta del microfono resta valida.
const NX_RELAYOUT_MS = 2000;
// Card staccata con qualcosa in sospeso: lo Stato si guarda ogni NX_DETACH_POLL_MS finche' c'e' una
// chiamata in corso; senza (a riposo, vuoto) al massimo per NX_DETACH_WATCH_MS dal distacco o
// dall'ultima volta che la chiamata si e' vista in corso (vedi _watchDetached).
const NX_DETACH_POLL_MS = 500;
const NX_DETACH_WATCH_MS = 600000;
// Riaggancia premuto altrove (vedi _riagganciata): conta solo una pressione di adesso, entro questo
// tempo dall'ora del dispositivo, in avanti o indietro.
const NX_RIAGG_MS = 60000;
// Microfono aperto in conversazione su una card che lascia la pagina: uscendo dalla plancia e
// tornando Lovelace crea una card NUOVA (salvo i pannelli che tiene in memoria, come la
// Panoramica). La card nuova lo riprende, col muto scelto, e riaccende l'audio della targa se era
// acceso, se lo Stato e' ancora la stessa conversazione (stesso last_changed: un vuoto o una fase
// nuova lo cambiano). Uno per sensore Stato, solo in questa pagina (ricaricandola si riparte
// da capo).
const NX_MIC_MEMO = {};
const NX_PRESS = {
  button: ["button", "press"], input_button: ["input_button", "press"],
  switch: ["switch", "turn_on"], light: ["light", "turn_on"],
  lock: ["lock", "unlock"], cover: ["cover", "open_cover"],
  script: ["script", "turn_on"], scene: ["scene", "turn_on"],
  automation: ["automation", "trigger"],
};
function nxGuardGet() { try { return localStorage.getItem(NX_GUARD_KEY) === "1"; } catch (e) { return false; } }
function nxGuardSet(on) {
  try { localStorage.setItem(NX_GUARD_KEY, on ? "1" : "0"); } catch (e) {}
  try { window.dispatchEvent(new CustomEvent(NX_GUARD_EVT, { detail: { on: !!on } })); } catch (e) {}
}

const STILE = `
  ha-card { display:block; overflow:hidden; }
  .corpo {
    --vc-verde:#2E9E6B; --vc-verde-scuro:#23805A;
    --vc-rosso:#DE4A51; --vc-rosso-scuro:#C93C43;
    --vc-ambra:#E39B32;
    --vc-testo: var(--primary-text-color,#1F2933);
    --vc-grigio: var(--secondary-text-color,#56616F);
    --vc-grigio-chiaro:#8C98A5;
    --vc-bordo: var(--divider-color,#E6EAEF);
    --vc-riquadro: var(--secondary-background-color,#F7F9FB);
    padding:14px;
    font-family: var(--paper-font-body1_-_font-family, inherit);
    color: var(--vc-testo);
  }
  .testata { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }
  .titolo { margin:0; font-size:17px; font-weight:500; letter-spacing:.2px; }
  .chip { display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:999px;
          font-size:11px; font-weight:500; background:var(--vc-riquadro); border:1px solid var(--vc-bordo); color:var(--vc-grigio); }
  .chip .pallino { width:8px; height:8px; border-radius:50%; background:var(--vc-grigio-chiaro); }
  .chip.ok { color:var(--vc-verde); border-color:var(--vc-verde); }
  .chip.ok .pallino { background:var(--vc-verde); }
  .chip.ko { color:var(--vc-rosso); border-color:var(--vc-rosso); }
  .chip.ko .pallino { background:var(--vc-rosso); }
  .chip.att { color:var(--vc-ambra); border-color:var(--vc-ambra); }
  .chip.att .pallino { background:var(--vc-ambra); }
  .testa-dx { display:flex; align-items:center; gap:8px; }
  .disp { width:30px; height:30px; border-radius:50%; display:none; align-items:center; justify-content:center; cursor:pointer;
          background:var(--vc-riquadro); border:1px solid var(--vc-bordo); color:var(--vc-grigio-chiaro); flex:none; }
  .disp.vis { display:inline-flex; }
  .disp.on { color:var(--vc-verde); border-color:var(--vc-verde); }
  .disp ha-icon { --mdc-icon-size:17px; }
  .dispriga { display:none; margin:-2px 0 12px; }
  .dispriga.on { display:block; }
  .dispriga .nm2 { display:flex; flex-direction:column; gap:3px; font-size:13px; color:var(--vc-testo); padding-right:12px; }
  .dispriga .sub { font-size:11px; color:var(--vc-grigio); line-height:1.3; }

  .schermo { position:relative; background:#141414; border-radius:14px; aspect-ratio:16/10;
             overflow:hidden; display:flex; align-items:center; justify-content:center; border:1px solid var(--vc-bordo); }
  .schermo iframe, .schermo img { position:absolute; inset:0; width:100%; height:100%; border:0; object-fit:cover; display:block; }
  .schermo .vlive { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; display:none; background:#141414; }
  .schermo .vlive.on { display:block; }
  .live { position:absolute; top:10px; left:11px; display:flex; align-items:center; gap:6px;
          background:rgba(0,0,0,.45); padding:3px 9px; border-radius:999px; color:#F2F2F2; font-size:11px; letter-spacing:.06em; }
  .live .pt { width:7px; height:7px; border-radius:50%; background:var(--vc-rosso); animation:vcpulse 1.5s ease-in-out infinite; }
  .ora { position:absolute; top:10px; right:12px; color:#C9C9C9; font-size:11px; }
  .parla { position:absolute; bottom:10px; left:50%; transform:translateX(-50%); display:flex; align-items:center; gap:6px;
           background:rgba(0,0,0,.55); color:#fff; padding:4px 12px; border-radius:999px; font-size:11px; letter-spacing:.02em; }
  .parla ha-icon { --mdc-icon-size:15px; }
  .mic { position:absolute; bottom:10px; left:50%; transform:translateX(-50%); display:none; align-items:center; gap:6px;
         background:var(--vc-verde); color:#fff; padding:4px 12px; border-radius:999px; font-size:11px; cursor:pointer; letter-spacing:.02em; }
  .mic.on { display:inline-flex; }
  .mic.muted { background:var(--vc-rosso); }
  .mic ha-icon { --mdc-icon-size:15px; }
  .spk { position:absolute; top:10px; right:12px; width:30px; height:30px; border-radius:50%;
         background:rgba(0,0,0,.45); display:flex; align-items:center; justify-content:center; cursor:pointer; color:#F2F2F2; }
  .spk ha-icon { --mdc-icon-size:17px; }
  .spk.on { background:var(--vc-verde); color:#fff; }
  .cdown { position:absolute; top:10px; left:50%; transform:translateX(-50%); display:none;
           align-items:center; gap:5px; background:rgba(0,0,0,.5); color:#F2F2F2; font-size:12px;
           padding:3px 10px; border-radius:999px; font-variant-numeric:tabular-nums; letter-spacing:.02em; }
  .cdown.on { display:inline-flex; }
  .cdown.warn { background:var(--vc-rosso); color:#fff; }
  .conn { position:absolute; inset:0; display:none; align-items:center; justify-content:center; gap:8px;
          background:rgba(20,20,20,.55); color:#E8E8E8; font-size:12px; letter-spacing:.02em; }
  .conn.on { display:flex; }
  .conn .dot { width:8px; height:8px; border-radius:50%; background:var(--vc-verde); animation:vcpulse 1s ease-in-out infinite; }
  .mirino { position:absolute; width:20px; height:20px; border-color:rgba(255,255,255,.3); }
  .mirino.bl { left:12px; bottom:12px; border-left:2px solid; border-bottom:2px solid; }
  .mirino.br { right:12px; bottom:12px; border-right:2px solid; border-bottom:2px solid; }
  .ph { text-align:center; color:#8A8A8A; }
  .ph ha-icon { --mdc-icon-size:58px; color:#CFCFCF; }
  .ph .t1 { font-size:13px; margin-top:6px; color:#C4C4C4; }
  .ph .t2 { font-size:11px; color:#6E6E6E; }

  .banner { display:none; align-items:center; gap:10px; margin-top:12px; padding:11px 14px; border-radius:12px;
            background:var(--vc-rosso); color:#fff; font-size:15px; font-weight:500; }
  .banner.on { display:flex; }
  .banner ha-icon { --mdc-icon-size:22px; animation:vcpulse 1.2s ease-in-out infinite; }
  .fpbanner { display:none; align-items:center; gap:10px; margin-top:12px; padding:11px 14px; border-radius:12px;
              background:var(--vc-ambra); color:#fff; font-size:15px; font-weight:500; }
  .fpbanner.on { display:flex; }
  .fpbanner ha-icon { --mdc-icon-size:22px; animation:vcpulse 1.2s ease-in-out infinite; }

  .comandi { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-top:12px; }
  .cmd { display:flex; flex-direction:column; align-items:center; gap:9px; cursor:pointer; user-select:none;
         background:var(--vc-riquadro); border:1px solid var(--vc-bordo); border-radius:14px; padding:14px 6px;
         transition:transform .07s, border-color .15s; }
  .cmd:hover { border-color:var(--vc-grigio-chiaro); }
  .cmd:active { transform:scale(.97); }
  .cmd .cer { width:52px; height:52px; border-radius:50%; display:flex; align-items:center; justify-content:center; }
  .cmd .cer ha-icon { --mdc-icon-size:26px; color:#fff; }
  .cmd .et { font-size:13px; font-weight:500; color:var(--vc-testo); }
  .cmd.verde .cer { background:var(--vc-verde); } .cmd.ambra .cer { background:var(--vc-ambra); } .cmd.rosso .cer { background:var(--vc-rosso); }
  .cmd.disab { opacity:.45; cursor:default; } .cmd.disab:active { transform:none; }

  .interruttori { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:10px; }
  .int { display:flex; align-items:center; justify-content:space-between; cursor:pointer;
         background:var(--vc-riquadro); border:1px solid var(--vc-bordo); border-radius:12px; padding:11px 13px; }
  .int .nm { display:flex; align-items:center; gap:8px; font-size:13px; color:var(--vc-testo); }
  .int .nm ha-icon { --mdc-icon-size:18px; color:var(--vc-grigio-chiaro); }
  .sw { width:40px; height:22px; border-radius:999px; background:var(--switch-unchecked-track-color,#CFD6DE); position:relative; flex:none; transition:background .15s; }
  .sw .kn { position:absolute; top:2px; left:2px; width:18px; height:18px; border-radius:50%; background:#fff; transition:left .14s; box-shadow:0 1px 2px rgba(0,0,0,.2); }
  .int.on .sw { background:var(--vc-verde); } .int.on .sw .kn { left:20px; }
  .int.on .nm ha-icon { color:var(--vc-verde); }

  @keyframes vcpulse { 0%,100%{opacity:1} 50%{opacity:.45} }
`;

// Player WebRTC: RTCPeerConnection nostra + WS camera/webrtc/offer di HA. Gli elementi
// ha-camera-stream/ha-web-rtc-player non si cablano a mano in una card/overlay custom;
// questo invece riproduce una qualsiasi camera entity. Restituisce {stop()}.
function nxStartWebRTC(hass, entityId, videoEl, onFail) {
  const H = { stopped: false, pc: null, unsub: null, sid: null, candQ: [], micStream: null, audioSender: null };
  let pc;
  try { pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] }); }
  catch (e) { if (onFail) onFail(); return H; }
  H.pc = pc;
  const stream = new MediaStream();
  try { videoEl.srcObject = stream; } catch (e) {}
  pc.addTransceiver("video", { direction: "recvonly" });
  // Audio SENDRECV: riceve l'audio della targa E puo' inviare il microfono (backchannel del
  // go2rtc dell'add-on). Senza microfono agganciato invia silenzio, quindi la sola ricezione
  // resta come prima. ATTENZIONE: il percorso a due vie (browser -> go2rtc HA -> go2rtc add-on
  // -> VTO) NON e' ancora stato provato: va validato con la prova alla targa; il mic richiede
  // contesto sicuro (app Companion o https).
  const atx = pc.addTransceiver("audio", { direction: "sendrecv" });
  H.audioSender = atx.sender;
  pc.ontrack = (e) => { try { stream.addTrack(e.track); } catch (x) {} if (videoEl.play) videoEl.play().catch(() => {}); };
  const sendCand = (c) => {
    if (H.stopped || !H.sid) return;
    try {
      hass.connection.sendMessagePromise({
        type: "camera/webrtc/candidate", entity_id: entityId, session_id: H.sid,
        candidate: { candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex },
      }).catch(() => {});
    } catch (x) {}
  };
  pc.onicecandidate = (e) => { if (!e.candidate) return; if (H.sid) sendCand(e.candidate); else H.candQ.push(e.candidate); };
  pc.oniceconnectionstatechange = () => { if (pc.iceConnectionState === "failed" && onFail) onFail(); };
  pc.createOffer().then((offer) => pc.setLocalDescription(offer)).then(() => {
    if (H.stopped) return;
    return hass.connection.subscribeMessage((msg) => {
      if (H.stopped) return;
      if (msg.type === "session") { H.sid = msg.session_id; H.candQ.forEach(sendCand); H.candQ = []; }
      else if (msg.type === "answer") { pc.setRemoteDescription({ type: "answer", sdp: msg.answer }).catch(() => {}); }
      else if (msg.type === "candidate") { try { pc.addIceCandidate(msg.candidate); } catch (x) {} }
      else if (msg.type === "error") { if (onFail) onFail(); }
    }, { type: "camera/webrtc/offer", entity_id: entityId, offer: pc.localDescription.sdp }).then(
      (unsub) => { if (H.stopped) { try { unsub(); } catch (x) {} } else H.unsub = unsub; },
      () => { if (onFail) onFail(); }
    );
  }).catch(() => { if (onFail) onFail(); });
  // Microfono (audio a due vie). startMic() va chiamata SU UN GESTO UTENTE (Rispondi/
  // Autoaccensione) perche' getUserMedia chiede il permesso e lo sblocco autoplay. Con
  // echoCancellation/noiseSuppression/autoGainControl (tablet a muro = altoparlante + mic aperti).
  // Esito: true = microfono aperto, false = negato/assente, null = annullato (stopMic/stop
  // mentre si aspettava il permesso).
  H.micGen = 0;
  H.startMic = () => {
    if (H.micStream) return Promise.resolve(true);
    // Richiesta gia' in corso (doppio tocco): la stessa, non una seconda traccia che resterebbe
    // aperta anche dopo Riaggancia.
    if (H.micPending) return H.micPending;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(false);
    const gen = H.micGen;
    const p = navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    }).then((ms) => {
      if (H.micPending === p) H.micPending = null;
      // Riaggancia, fine chiamata o player chiuso mentre si aspettava il permesso: niente microfono.
      if (H.stopped || gen !== H.micGen) { try { ms.getTracks().forEach((t) => t.stop()); } catch (e) {} return null; }
      H.micStream = ms;
      const tr = ms.getAudioTracks()[0];
      if (tr && H.audioSender) { try { H.audioSender.replaceTrack(tr); } catch (e) {} }
      return true;
    }).catch(() => { if (H.micPending === p) H.micPending = null; return false; });
    H.micPending = p;
    return p;
  };
  H.setMicMuted = (muted) => {
    if (H.micStream) H.micStream.getAudioTracks().forEach((t) => { t.enabled = !muted; });
  };
  H.stopMic = () => {
    H.micGen++;
    H.micPending = null;
    if (H.micStream) { try { H.micStream.getTracks().forEach((t) => t.stop()); } catch (e) {} H.micStream = null; }
    if (H.audioSender) { try { H.audioSender.replaceTrack(null); } catch (e) {} }
  };
  H.stop = () => {
    H.stopped = true;
    H.stopMic();
    try { if (H.unsub) H.unsub(); } catch (e) {}
    try { pc.close(); } catch (e) {}
  };
  return H;
}

class VimarVideocitofonoCard extends HTMLElement {
  setConfig(config) {
    this._config = Object.assign(
      {
        title: "Videocitofono",
        call: "binary_sensor.vimar_videocitofonia_chiamata_in_arrivo",
        answer: "button.vimar_videocitofonia_rispondi",
        hangup: "button.vimar_videocitofonia_riaggancia",
        door: "button.vimar_videocitofonia_apriporta",
        dnd: "switch.vimar_videocitofonia_non_disturbare",
        voicemail: "switch.vimar_videocitofonia_videosegreteria",
        sip: "sensor.vimar_videocitofonia_registrazione_sip",
        camera: "",
        stream_url: "",
      },
      config || {}
    );
    this._built = false;
  }

  set hass(hass) {
    this._hass = hass;
    // Una sola volta: chiedo la config all'integrazione (stesso WS del guardiano). Se
    // c'e' e use_addon e' ON, la card si adegua al ponte da sola (vedi _eff()).
    if (!this._wsAsked) { this._wsAsked = true; this._fetchWs(); }
    if (!this._built) this._build();
    this._update();
  }
  getCardSize() { return 7; }
  _s(id) { return (this._hass && id && this._hass.states[id]) || null; }
  // "Premi" secondo il tipo di entita', come il guardiano e la notifica dell'integrazione:
  // l'apriporta di un Dahua o di un'altra marca puo' essere un rele' (switch), una serratura
  // (lock), uno script... button.press su un'entita' di un altro tipo non farebbe niente.
  _press(id) {
    if (!id || !this._hass) return;
    const s = NX_PRESS[String(id).split(".")[0]] || ["button", "press"];
    this._hass.callService(s[0], s[1], { entity_id: id });
  }
  _toggle(id) { if (id && this._hass) this._hass.callService("switch", "toggle", { entity_id: id }); }
  // Azione del tasto primario: Rispondi (chiamata in arrivo) o Autoaccensione (a riposo).
  // La modalita' e lo stato disabilitato li calcola _update. Smuta l'audio sul gesto.
  _primaryAction() {
    if (this._primaryDisabled) return;
    const c = this._eff();
    const id = this._primaryMode === "autostart" ? c.autostart : c.answer;
    // Rispondi/Autoaccensione = conversazione bidirezionale: audio targa ON + microfono ON
    // subito (niente "premi per parlare"). Il <video> si smuta e si avvia DENTRO il tocco: lo
    // sblocco dell'audio vale per quell'elemento, anche se il video arriva dopo (Vimar senza
    // anteprima: il collegamento si apre solo "in conversazione"). Il microfono parte appena
    // c'e' il collegamento (vedi _startMic e _startLive).
    if (!id) return;
    // Doppio tocco: una sola pressione (lo stato del tasto si aggiorna solo al giro dopo di HA).
    const ora = Date.now();
    if (ora - (this._lastPrimary || 0) < 1500) return;
    this._lastPrimary = ora;
    this._press(id);
    this._setAudio(true);
    if (this._vid && this._vid.play) {
      try { const p = this._vid.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    }
    this._micWanted = true;
    this._micWantedAt = ora;
    this._micWantedMode = this._primaryMode;
    this._micOpened = false;
    this._micMuteChoice = false; // Rispondi = microfono acceso, anche se prima era stato messo muto
    this._detached = null; // tocco di adesso: vale per la chiamata di adesso
    this._startMic();
  }

  // Config dell'integrazione via WS (presente solo se Nexus Videocitofono e' installata).
  // Al ritorno ricostruisco: entita' e camera possono cambiare.
  // Senza risposta (integrazione assente) la config resta lo YAML: un giro di _update per il
  // promemoria del microfono, che aspetta la config definitiva (vedi _leggiMemo).
  _fetchWs() {
    if (!this._hass || !this._hass.callWS) { this._ws = null; return; }
    this._hass.callWS({ type: "nexus_videocitofono/config" }).then((cfg) => {
      this._ws = cfg || null;
      if (this._built) { this._built = false; this._stopLive(); }
      if (this._hass) { this._build(); this._update(); }
    }).catch(() => { this._ws = null; if (this._hass && this._built) this._update(); });
  }

  // Config EFFETTIVA: lo YAML della card, salvo quando l'integrazione dice use_addon ON.
  // In quel caso le entita' del ponte (gia' risolte dal WS) VINCONO, la camera e' lo
  // stream "intercom", il chip segue la registrazione SIP e DND/videosegreteria spariscono
  // (sul Dahua non esistono). Serve il flag esplicito del WS (integrazione >= 0.2.7);
  // col WS vecchio, o senza integrazione, resta lo YAML -> nessuna regressione su Vimar.
  _eff() {
    const base = this._config || {};
    const w = this._ws;
    if (w && w.use_addon) {
      return Object.assign({}, base, {
        call: w.call_sensor || base.call,
        answer: w.answer || base.answer,
        door: w.door || base.door,
        hangup: w.hangup || base.hangup,
        camera: w.camera || base.camera,
        sip: w.reg_sensor || base.sip,
        status: w.status_sensor || base.status,
        autostart: w.autostart || base.autostart,
        floor_ring: w.floor_ring || base.floor_ring,
        dnd: "",
        voicemail: "",
      });
    }
    // Plancia scritta dall'integrazione nella dashboard «Videocitofono» (flag `integrazione`):
    // le entita' le decide il pannello Configura, non la copia fatta al momento della
    // creazione. Se il cliente cambia l'apriporta in Configura, la plancia lo segue senza
    // toccare la dashboard. Finche' il WS non risponde (o se fallisce) resta la copia.
    if (w && base.integrazione) {
      return Object.assign({}, base, {
        call: w.call_sensor || base.call,
        answer: w.answer || "",
        door: w.door || "",
        hangup: w.hangup || "",
        camera: w.camera || "",
      });
    }
    return base;
  }

  _build() {
    // Riusa lo shadow root se c'e' gia' (setConfig puo' richiamare _build: attachShadow
    // una seconda volta lancia eccezione e rompe la card nell'editor).
    const r = this._shadow || (this._shadow = this.attachShadow({ mode: "open" }));
    const c = this._eff();
    // ADATTIVA: mostra solo cio' che e' configurato (un entity_id non vuoto).
    // Cosi' su Vimar si vede tutto, su Dahua spariscono SIP/DND/Videosegreteria/Rispondi.
    const cmds = [];
    // Tasto primario "answer": etichetta/icona/azione cambiano per stato in _update
    // (Rispondi con chiamata in arrivo, Autoaccensione a riposo se l'add-on la espone).
    if (c.answer || c.autostart) cmds.push(["answer", "verde", "mdi:phone", "Rispondi"]);
    if (c.door) cmds.push(["door", "ambra", "mdi:door-open", "Apriporta"]);
    if (c.hangup) cmds.push(["hangup", "rosso", "mdi:phone-hangup", "Riaggancia"]);
    // Comandi extra Vimar (DND, videosegreteria, stato SIP): mostrati SOLO se l'entita'
    // esiste davvero. Su Dahua le entita' Vimar non esistono -> non compaiono, senza
    // toccare alcuna configurazione (requisito: niente DND/videosegreteria su Dahua).
    const togs = [];
    if (c.dnd && this._s(c.dnd)) togs.push(["dnd", "mdi:bell-off", "Non disturbare"]);
    if (c.voicemail && this._s(c.voicemail)) togs.push(["voicemail", "mdi:message-text", "Videosegreteria"]);

    const chip = (c.sip && this._s(c.sip))
      ? `<span class="chip" id="chip"><span class="pallino"></span><span id="chiptxt">SIP</span></span>`
      : "";
    const comandi = cmds.length
      ? `<div class="comandi" style="grid-template-columns:repeat(${cmds.length},1fr)">` +
        cmds.map(([id, cls, ic, et]) => `<div class="cmd ${cls}" id="${id}"><span class="cer"><ha-icon icon="${ic}"></ha-icon></span><span class="et">${et}</span></div>`).join("") +
        `</div>`
      : "";
    const interr = togs.length
      ? `<div class="interruttori" style="grid-template-columns:repeat(${togs.length},1fr)">` +
        togs.map(([id, ic, nm]) => `<div class="int" id="${id}"><span class="nm"><ha-icon icon="${ic}"></ha-icon>${nm}</span><span class="sw"><span class="kn"></span></span></div>`).join("") +
        `</div>`
      : "";

    r.innerHTML = `<style>${STILE}</style>
      <ha-card>
        <div class="corpo">
          <div class="testata">
            <h3 class="titolo">${this._esc(c.title)}</h3>
            <div class="testa-dx">
              ${chip}
              <span class="disp" id="disp" role="button"><ha-icon icon="mdi:cellphone-off"></ha-icon></span>
            </div>
          </div>
          <div class="dispriga" id="dispriga">
            <div class="int" id="dispint">
              <span class="nm2"><span>Apri il videocitofono su questo dispositivo</span>
                <span class="sub">Quando suonano, la plancia compare qui sopra qualunque pagina. Vale solo per questo dispositivo.</span></span>
              <span class="sw"><span class="kn"></span></span>
            </div>
          </div>
          <div class="schermo" id="schermo"></div>
          <div class="banner" id="banner"><ha-icon icon="mdi:bell-ring"></ha-icon><span>Chiamata in arrivo</span></div>
          <div class="fpbanner" id="fpbanner"><ha-icon icon="mdi:doorbell"></ha-icon><span>Fuoriporta</span></div>
          ${comandi}
          ${interr}
        </div>
      </ha-card>`;
    const g = (id) => r.getElementById(id);
    // Tasto primario: l'azione dipende dallo stato (vedi _primaryAction / _update). Smuta
    // l'audio sul gesto utente (l'autoplay parte muto). Riaggancia rimuta.
    if ((c.answer || c.autostart) && g("answer")) g("answer").onclick = () => this._primaryAction();
    if (c.door && g("door")) g("door").onclick = () => this._press(c.door);
    // Riaggancia: nessuna card nuova deve riprendere la conversazione chiusa (vedi NX_MIC_MEMO).
    if (c.hangup && g("hangup")) g("hangup").onclick = () => { const sid = this._eff().status; if (sid) delete NX_MIC_MEMO[sid]; this._press(c.hangup); this._setAudio(false); this._stopMic(); this._lastPrimary = 0; };
    if (c.dnd && g("dnd")) g("dnd").onclick = () => this._toggle(c.dnd);
    if (c.voicemail && g("voicemail")) g("voicemail").onclick = () => this._toggle(c.voicemail);
    // Interruttore per-dispositivo: l'icona apre la riga, la riga cambia l'interruttore. Due
    // tocchi apposta: su un tablet a muro un tocco accidentale non lo spegne.
    // La riga si richiude da sola: 2 s dopo il cambio (si vede l'esito) o dopo 15 s senza
    // tocchi, cosi' sul tablet a muro non resta aperta sopra il monitor.
    if (g("disp")) g("disp").onclick = () => { this._apriDisp(!this._dispOpen, DISP_INATTIVA_MS); };
    if (g("dispint")) g("dispint").onclick = () => { nxGuardSet(!nxGuardGet()); this._apriDisp(true, DISP_DOPO_CAMBIO_MS); };
    this._r = r;
    this._renderDisp();
    this._listenGuard();
    this._buildScreen();
    this._built = true;
  }

  _buildScreen() {
    const sc = this._r.getElementById("schermo");
    const c = this._eff();
    if (c.stream_url) {
      sc.innerHTML = `<iframe src="${this._esc(c.stream_url)}" allow="autoplay; microphone"></iframe>
        <div class="live"><span class="pt"></span>live</div>`;
    } else if (c.camera) {
      // Poster snapshot subito; sopra, il video LIVE WebRTC che lo copre appena parte
      // (niente schermo nero in attesa). Toccando si apre la vista nativa (che ha
      // l'audio bidirezionale finche' non lo integriamo qui).
      const st = this._s(c.camera);
      const pic = st ? (st.attributes || {}).entity_picture || "" : "";
      // Sfondo SEMPRE la grafica "Monitor targa"; sopra l'eventuale still (camera
      // intercom non ne ha -> onerror lo nasconde, niente icona immagine rotta); sopra
      // ancora il video LIVE che li copre appena parte.
      sc.innerHTML =
        this._phScreen() +
        (pic ? `<img src="${this._esc(pic)}">` : "") +
        `<video class="vlive" playsinline muted></video>` +
        `<div class="conn" id="conn"><span class="dot"></span>collegamento in corso…</div>` +
        `<div class="live"><span class="pt"></span>live</div>` +
        `<div class="cdown" id="cdown"></div>` +
        `<div class="spk" id="spk"><ha-icon icon="mdi:volume-off"></ha-icon></div>` +
        `<div class="mic" id="mic"><ha-icon icon="mdi:microphone"></ha-icon><span id="mictxt">microfono acceso</span></div>`;
      const img = sc.querySelector("img");
      if (img) img.onerror = () => { img.style.display = "none"; };
      sc.style.cursor = "pointer";
      sc.onclick = () => this._moreInfo(c.camera);
      const spk = sc.querySelector("#spk");
      if (spk) spk.onclick = (e) => { e.stopPropagation(); this._setAudio(!this._audioOn); };
      const mic = sc.querySelector("#mic");
      if (mic) mic.onclick = (e) => { e.stopPropagation(); this._setMicMuted(!this._micMuted); };
      this._setupLive();
      this._setAudio(!!this._audioOn); // riflette lo stato audio corrente sul nuovo bottone/video
      this._renderMic();
    } else {
      sc.innerHTML = this._phScreen();
    }
  }

  // ---- video live (WebRTC) ----
  // Il player parte solo quando la card e' visibile (IntersectionObserver) E la marca/stato
  // lo vuole. Con anteprima (Dahua: flag preview_before_answer assente o true) parte subito;
  // SENZA anteprima (Vimar: il video esiste solo in chiamata) parte "in conversazione" O
  // durante l'autoaccensione (dialing: fase "monitor" ~10s, il video arriva comunque - lo
  // chiude il VG con BYE dopo ~10s, fine normale); se non arriva il video, richiude e riapre
  // (nuova negoziazione) per qualche tentativo.
  _previewAvail() {
    // Flag esposto dall'add-on (>=0.3.3) come attributo del sensore Stato. Assente
    // (add-on vecchio / nessun ponte) o true => anteprima presente = comportamento Dahua.
    const st = this._s(this._eff().status);
    // Stato giu' (unavailable/unknown): gli attributi spariscono -> NON dedurre "anteprima
    // presente" (aprirebbe la camera a riposo su un Vimar a ogni blip MQTT). Uso l'ultimo
    // valore noto; default TRUE solo se mai visto (Dahua resta invariato).
    if (st && (st.state === "unavailable" || st.state === "unknown")) {
      return this._lastPreview === undefined ? true : this._lastPreview;
    }
    const v = st && st.attributes ? st.attributes.preview_before_answer : undefined;
    const res = v === undefined ? true : !!v;
    this._lastPreview = res;
    return res;
  }
  _wantPlayer() { return this._previewAvail() ? true : (!!this._convActive || !!this._dialing); }
  _setupLive() {
    this._stopLive();
    const vid = this._r && this._r.querySelector(".vlive");
    if (!vid) return;
    // Lo stesso <video> persiste fra detach/attach in Lovelace (kiosk) e connectedCallback
    // puo' richiamare _setupLive sullo stesso elemento: tolgo i listener reveal precedenti
    // prima di riaggiungerli, altrimenti si accumulano.
    if (this._reveal) {
      try { vid.removeEventListener("playing", this._reveal); vid.removeEventListener("resize", this._reveal); } catch (e) {}
    }
    this._vid = vid;
    this._ioVisible = false;
    // Rivela il <video> solo quando c'e' davvero il video: con anteprima al "playing",
    // senza anteprima solo a frame arrivati (videoWidth>0), cosi' l'audio-only non mostra
    // uno schermo nero.
    const reveal = () => {
      if (this._previewAvail()) { vid.classList.add("on"); }
      else if (vid.videoWidth > 0) { vid.classList.add("on"); this._connecting = false; this._renderConnecting(); }
    };
    this._reveal = reveal;
    vid.addEventListener("playing", reveal);
    vid.addEventListener("resize", reveal);
    try {
      this._io = new IntersectionObserver((ents) => {
        this._ioVisible = ents.some((e) => e.isIntersecting);
        this._syncPlayer();
      }, { threshold: 0.15 });
      this._io.observe(this);
    } catch (e) { this._ioVisible = true; this._syncPlayer(); }
  }
  // Allinea il player a "visibile E voluto". Chiamato dall'observer e da _update (cosi' il
  // passaggio a/da 'in conversazione' apre/chiude il player sulle marche senza anteprima).
  _syncPlayer() {
    if (!this._vid) return;
    if (this._ioVisible && this._wantPlayer()) this._startLive();
    else {
      // Senza sensore Stato la card non sa se la chiamata e' finita: uscita dalla vista, al
      // rientro il microfono non si riapre da solo (si ritocca Rispondi).
      if (this._rtc && !this._s(this._eff().status)) this._micForget();
      this._stopLive(true);
    }
  }
  _startLive() {
    const cam = this._eff().camera;
    if (this._rtc || !this._vid || !this._hass || !cam) return;
    this._connecting = !this._previewAvail(); // "collegamento in corso" solo dove manca l'anteprima
    this._renderConnecting();
    this._rtc = nxStartWebRTC(this._hass, cam, this._vid, () => {});
    // Rispondi/Autoaccensione toccato prima che ci fosse il collegamento (Vimar: si apre a
    // "in conversazione"/"autoaccensione..."), o player riaperto nella stessa conversazione.
    if (this._micMayOpen()) this._startMic();
    // Niente watchdog di chiudi-e-riapri: con la "traccia video calda" dell'add-on (Vimar,
    // >=0.3.14) il video e' SEMPRE presente, quindi la prima sessione lo prende subito. Le
    // vecchie riaperture lasciavano upstream webrtc:ws appesi su HA (che non li chiude) e
    // venivano riusati senza video. L'indicatore "collegamento in corso" si spegne al primo
    // frame (reveal) o alla chiusura.
  }
  _renderConnecting() {
    const el = this._r && this._r.getElementById("conn");
    const show = (this._connecting || this._dialing) && this._vid && this._vid.videoWidth === 0;
    if (el) el.className = "conn" + (show ? " on" : "");
  }
  // ---- conto alla rovescia durata max conversazione ----
  _startCountdown() {
    this._stopCountdown();
    this._renderCountdown();
    try { this._cdTimer = setInterval(() => this._renderCountdown(), 1000); } catch (e) {}
  }
  _stopCountdown() {
    if (this._cdTimer) { try { clearInterval(this._cdTimer); } catch (e) {} this._cdTimer = null; }
    const el = this._r && this._r.getElementById("cdown");
    if (el) el.className = "cdown";
  }
  _renderCountdown() {
    const el = this._r && this._r.getElementById("cdown");
    if (!el) return;
    const rem = Math.max(0, Math.round((this._cdEnd - Date.now()) / 1000));
    const mm = Math.floor(rem / 60), ss = rem % 60;
    el.textContent = "⏱ " + mm + ":" + (ss < 10 ? "0" : "") + ss;
    el.className = "cdown on" + (rem <= 10 ? " warn" : "");
    if (rem <= 0 && this._cdTimer) { try { clearInterval(this._cdTimer); } catch (e) {} this._cdTimer = null; }
  }
  _stopLive(keepObserver) {
    if (this._rtc) { try { this._rtc.stop(); } catch (e) {} this._rtc = null; }
    // Col collegamento si chiude anche il microfono: l'indicatore deve dirlo (la richiesta resta,
    // vedi _micMayOpen, per riaprirlo nella stessa conversazione).
    if (this._micActive || this._micMuted) { this._micActive = false; this._micMuted = false; this._renderMic(); }
    if (this._vid) this._vid.classList.remove("on");
    this._connecting = false; this._renderConnecting();
    // Senza observer la visibilita' non si sa piu': un hass consegnato a card staccata non deve
    // aprire un collegamento (lo riapre l'observer nuovo, vedi _setupLive).
    if (!keepObserver && this._io) { try { this._io.disconnect(); } catch (e) {} this._io = null; this._ioVisible = false; }
  }
  // Audio della targa: il <video> parte muto (l'autoplay muto non viene bloccato);
  // si smuta solo su un gesto utente (Rispondi o il bottone altoparlante) e si rimuta
  // su Riaggancia o quando lo Stato torna "a riposo".
  _setAudio(on) {
    this._audioOn = !!on;
    if (this._vid) { try { this._vid.muted = !this._audioOn; } catch (e) {} }
    const spk = this._r && this._r.getElementById("spk");
    if (spk) {
      spk.classList.toggle("on", this._audioOn);
      const ic = spk.querySelector("ha-icon");
      if (ic) ic.setAttribute("icon", this._audioOn ? "mdi:volume-high" : "mdi:volume-off");
    }
  }
  // Audio della targa ripreso dalla card nuova (vedi NX_MIC_MEMO), senza un tocco. Dove il browser
  // non lo permette (app Companion con la riproduzione automatica dei video spenta, Safari) play()
  // e' rifiutato: si torna muti e si riavvia il video, e l'altoparlante si riaccende col suo tasto.
  _riprendiAudio() {
    const v = this._vid;
    if (!v || !v.play) return;
    this._setAudio(true);
    let p = null;
    try { p = v.play(); } catch (e) {}
    if (p && p.catch) p.catch((e) => {
      if (this._vid !== v || !this._audioOn || !e || e.name !== "NotAllowedError") return;
      this._setAudio(false);
      try { const q = v.play(); if (q && q.catch) q.catch(() => {}); } catch (x) {}
    });
  }
  // Card nuova nella conversazione in cui la card di prima aveva il microfono aperto (vedi
  // NX_MIC_MEMO): lo riprende col muto scelto, e l'audio della targa se era acceso. Si guarda una
  // volta sola, al primo Stato noto con la card nella pagina (una card nascosta da una condizione
  // riceve hass senza esserci, e Lovelace da' hass alla card nuova prima di attaccarla) e con la
  // config definitiva (la risposta del WS ricostruisce la card: prima, il microfono si
  // chiederebbe due volte).
  _leggiMemo() {
    if (this._memoVisto || this._ws === undefined || !this.isConnected || this._detached) return;
    const sid = this._eff().status;
    // Stato di adesso dall'hass della pagina, come in _resync: quello di una card che torna e' fermo
    // al distacco (connectedCallback arriva prima dell'hass nuovo).
    const ha = document.querySelector("home-assistant");
    const hs = (ha && ha.hass && ha.hass.states) ? ha.hass : this._hass;
    const st = (sid && hs && hs.states && hs.states[sid]) || null;
    const cat = this._statoCat(st);
    if (!cat) return; // Stato ignoto o in un vuoto adesso: si guarda quando torna
    this._memoVisto = true;
    const m = NX_MIC_MEMO[sid];
    if (!m) return;
    delete NX_MIC_MEMO[sid];
    if (cat === "conv" && m.lc === (st.last_changed || null) && !this._micWanted && !this._riagganciata(hs, st)) {
      this._micWanted = true; this._micOpened = true; this._micMuteChoice = m.muted;
      this._micWantedMode = m.mode; this._micWantedAt = m.at;
      if (m.audio) this._riprendiAudio();
    }
  }
  // Riaggancia premuto (qui, nel riquadro del guardiano, dalla notifica, su un altro dispositivo) dopo
  // l'inizio della fase attuale dello Stato: la conversazione sta finendo, nessuno la riprende. Lo
  // stato di un button e' l'ora dell'ultima pressione (orologio di HA, come last_changed).
  _riagganciata(hs, st) {
    const id = this._eff().hangup;
    const b = (id && hs && hs.states && hs.states[id]) || null;
    const t = b ? Date.parse(b.state) : NaN;
    // Solo una pressione di adesso: una "nel futuro" (orologio di HA tornato indietro dopo la
    // pressione) o vecchia (pressione che non ha chiuso la chiamata) non conta.
    return !!st && !isNaN(t) && t >= Date.parse(st.last_changed) && Math.abs(Date.now() - t) < NX_RIAGG_MS;
  }
  // ---- microfono (audio a due vie) ----
  // NB: da provare alla targa; richiede app Companion/https. Il mic parte ACCESO alla risposta
  // e si puo' silenziare col suo tasto (rumore in stanza); si chiude a fine conversazione.
  _startMic() {
    // Senza collegamento (Vimar prima di "in conversazione") il microfono si chiede quando si
    // apre: _startLive lo riprende (_micWanted). Prima della 0.3.8 qui il microfono non partiva.
    if (!this._rtc || !this._rtc.startMic) return;
    const rtc = this._rtc;
    if (rtc.micPending) return; // gia' chiesto (permesso a schermo): aspetta quell'esito
    // Richieste in attesa dell'esito, anche su un player gia' chiuso (permesso ancora a schermo):
    // finche' ce n'e' una, decide il suo esito (vedi _resync e _update).
    this._micAsks = (this._micAsks || 0) + 1;
    rtc.startMic().then((ok) => {
      this._micAsks = Math.max(0, (this._micAsks || 0) - 1);
      // Permesso negato, prompt chiuso o niente microfono: non si riprova da soli.
      if (ok === false) this._micForget();
      // Annullata (player chiuso col permesso a schermo) DOPO il "Consenti": il tocco resta valido.
      else if (ok === null) { if (this._micWanted) this._micOpened = true; }
      else this._micOpened = true;
      if (rtc !== this._rtc) {
        // Player gia' chiuso (l'indicatore l'ha spento _stopLive); se se n'e' aperto un altro
        // nella stessa chiamata, il microfono si riprende li'.
        if (ok === null && this._rtc && !this._micActive && this._micMayOpen()) this._startMic();
        return;
      }
      // Traccia nuova: riprende la scelta del muto fatta in questa chiamata (nasce acceso).
      if (ok) { this._micMuted = !!this._micMuteChoice; if (rtc.setMicMuted) rtc.setMicMuted(this._micMuted); }
      this._micActive = !!rtc.micStream;
      this._renderMic();
    });
  }
  _micForget() { this._micWanted = false; this._micOpened = false; this._micMuteChoice = false; }
  // Il microfono si apre senza un tocco ADESSO solo per la chiamata in cui si e' toccato: finche'
  // non si e' aperto, entro il tempo dal tocco; aperto una volta, di nuovo nella stessa
  // conversazione (con lo Stato: "in conversazione"/"autoaccensione..."). Mai con la card appena
  // riattaccata e non ancora riallineata (_resync).
  _micMayOpen() {
    if (!this._micWanted || this._detached) return false;
    if (this._micOpened) return this._s(this._eff().status) ? !!(this._convActive || this._dialing) : true;
    const ttl = this._micWantedMode === "autostart" ? NX_MIC_AUTOSTART_MS : NX_MIC_WAIT_MS;
    return Date.now() - (this._micWantedAt || 0) < ttl;
  }
  // Categoria dello Stato del ponte; "" = vuoto (unavailable/unknown) o nessuno Stato.
  _statoCat(st) {
    const s = st ? String(st.state || "").toLowerCase() : "";
    if (!s || s === "unavailable" || s === "unknown") return "";
    if (/convers/.test(s)) return "conv";
    if (/arrivo/.test(s)) return "ring";
    if (/autoaccens/.test(s) || (st.attributes && st.attributes.dialing)) return "dial";
    if (/riposo|idle/.test(s)) return "rest";
    return "altro";
  }
  // Card riattaccata (cambio vista, colonne ridisposte): la chiamata in cui si era toccato e'
  // ancora questa? Una vista staccata non riceve aggiornamenti: se mentre era staccata si e' visto
  // finire la chiamata (_watchDetached), vale come per la card rimasta attaccata a "a riposo".
  // Altrimenti lo Stato di adesso si legge dall'hass della pagina (sempre aggiornato) e si decide
  // subito. Stessa chiamata: Stato invariato, oppure "in conversazione" cominciata subito dopo il
  // distacco, con l'origine della "chiamata in arrivo"/"autoaccensione..." di allora (un "a riposo"
  // brevissimo puo' sfuggire all'osservazione: senza questi limiti la conversazione di un altro,
  // piu' tardi, sembrerebbe la stessa). Altrimenti (suonata nuova, o un vuoto dello Stato mentre era
  // staccata: non si sa se e' la stessa) niente microfono senza un tocco. L'audio della targa resta
  // com'era, salvo a una chiamata finita o a una fase che non puo' essere della stessa chiamata
  // (conversazione -> suonata). Senza Stato, o senza l'hass della pagina (fuori dal frontend quello
  // della card e' fermo al distacco), vale solo un riattacco rapido.
  _resync() {
    const d = this._detached;
    if (!d || !this.isConnected) return;
    this._unwatchDetached();
    // Tornata questa card: il suo promemoria per una card nuova non serve piu'.
    if (this._memoRec) {
      const sid = this._eff().status;
      if (sid && NX_MIC_MEMO[sid] === this._memoRec) delete NX_MIC_MEMO[sid];
      this._memoRec = null;
    }
    if (d.fine) {
      this._detached = null;
      if (this._audioOn) this._setAudio(false);
      this._micForget();
      return;
    }
    const ha = document.querySelector("home-assistant");
    const hs = (ha && ha.hass && ha.hass.states) ? ha.hass : null;
    if (!d.stato || !hs) {
      this._detached = null;
      if (Date.now() - d.at > NX_RELAYOUT_MS) this._micForget();
      return;
    }
    const id = this._eff().status;
    const st = (id && hs.states[id]) || null;
    const cat = this._statoCat(st);
    if (st && !cat) return; // Stato in un vuoto adesso: si decide quando torna
    this._detached = null;
    const lc = st ? st.last_changed || null : null;
    let stessa = !!st && lc === d.lc;
    if (!stessa && cat === "conv" && (d.cat === "ring" || d.cat === "dial")) {
      // Inizio della conversazione rispetto al distacco: differenze sullo stesso orologio (del
      // server fra i last_changed, del dispositivo fra visto e distacco). Visto in ritardo (card
      // aperta a Stato gia' cambiato) = conto piu' lungo: si sbaglia solo verso il microfono chiuso.
      const dopo = Date.parse(lc) - Date.parse(d.lc) - (d.at - d.seen);
      const o = st.attributes && st.attributes.origin;
      const dial = d.cat === "dial";
      stessa = (!o || o === (dial ? "monitor" : "incoming")) && dopo <= (dial ? NX_MIC_AUTOSTART_MS : NX_MIC_WAIT_MS);
    }
    if (stessa && cat === "conv" && this._micWanted && !this._micOpened && !this._micAsks) {
      // Vimar: il microfono si apre quando comincia la conversazione. Se e' cominciata entro il
      // tempo dal tocco, a card attaccata si sarebbe aperto allora: vale come aperto (stesso conto).
      // Con un permesso ancora a schermo invece decide il suo esito (Consenti = aperto).
      const ttl = this._micWantedMode === "autostart" ? NX_MIC_AUTOSTART_MS : NX_MIC_WAIT_MS;
      const dalTocco = Date.parse(lc) - Date.parse(d.lc) - ((this._micWantedAt || 0) - d.seen);
      if (dalTocco < ttl) this._micOpened = true;
    }
    if (stessa && cat !== "rest" && this._riagganciata(hs, st)) {
      stessa = false;
      if (this._audioOn) this._setAudio(false);
    }
    if (!stessa) {
      this._micForget();
      const attiva = d.cat === "conv" || d.cat === "ring" || d.cat === "dial";
      if ((cat === "ring" || cat === "dial") && attiva && cat !== d.cat && this._audioOn) this._setAudio(false);
    }
    // Questa card riprende la richiesta: il promemoria lasciato intanto da un'altra card (una card
    // nuova della plancia, mentre questa era in un pannello tenuto in memoria) non serve piu', e se
    // e' della stessa conversazione se ne prende l'ultima scelta (muto, altoparlante).
    const m = (this._micWanted && id) ? NX_MIC_MEMO[id] : null;
    if (m) {
      delete NX_MIC_MEMO[id];
      if (cat === "conv" && m.lc === lc) {
        this._micMuteChoice = m.muted;
        if (!m.audio && this._audioOn) this._setAudio(false);
        else if (m.audio && !this._audioOn) this._riprendiAudio();
      }
    }
  }
  // Card staccata con qualcosa in sospeso (microfono chiesto, audio della targa acceso): una vista
  // staccata non riceve aggiornamenti, quindi lo Stato si guarda nell'hass della pagina. Serve solo
  // sapere se la chiamata FINISCE ("a riposo" dopo una fase attiva, vista al distacco o dopo): fra
  // due chiamate c'e' sempre un "a riposo". Si smette al riattacco, a chiamata finita o, con lo
  // Stato a riposo o in un vuoto per NX_DETACH_WATCH_MS dal distacco o dall'ultima lettura di una
  // chiamata in corso (una conversazione puo' durare di piu': talk_timeout_s 0 = nessun limite);
  // poi decidono le regole di _resync.
  _watchDetached() {
    this._unwatchDetached();
    const d = this._detached;
    if (!d || !d.stato || !(this._micWanted || this._audioOn)) return;
    const id = this._eff().status;
    this._detTimer = setInterval(() => {
      if (this._detached !== d) { this._unwatchDetached(); return; }
      const ha = document.querySelector("home-assistant");
      const st = (id && ha && ha.hass && ha.hass.states) ? ha.hass.states[id] : null;
      const cat = this._statoCat(st);
      if (cat === "ring" || cat === "dial" || cat === "conv") { d.attiva = true; d.attivaAt = Date.now(); }
      else if (cat === "rest" && d.attiva) { d.fine = true; this._unwatchDetached(); }
      else if (Date.now() - (d.attivaAt || d.at) > NX_DETACH_WATCH_MS) this._unwatchDetached();
    }, NX_DETACH_POLL_MS);
  }
  _unwatchDetached() {
    if (this._detTimer) { clearInterval(this._detTimer); this._detTimer = null; }
  }
  _setMicMuted(m) {
    this._micMuted = !!m;
    this._micMuteChoice = this._micMuted; // resta anche se il player si chiude e si riapre
    if (this._rtc && this._rtc.setMicMuted) this._rtc.setMicMuted(this._micMuted);
    this._renderMic();
  }
  _stopMic() {
    this._micForget();
    if (this._rtc && this._rtc.stopMic) this._rtc.stopMic();
    this._micActive = false; this._micMuted = false; this._renderMic();
  }
  _renderMic() {
    const el = this._r && this._r.getElementById("mic");
    if (!el) return;
    el.className = "mic" + (this._micActive ? " on" : "") + (this._micMuted ? " muted" : "");
    const ic = el.querySelector("ha-icon");
    if (ic) ic.setAttribute("icon", this._micMuted ? "mdi:microphone-off" : "mdi:microphone");
    const tx = el.querySelector("#mictxt");
    if (tx) tx.textContent = this._micMuted ? "microfono muto" : "microfono acceso";
  }
  // Icona e riga dell'interruttore per-dispositivo. L'icona compare solo se il guardiano
  // dell'integrazione e' caricato: senza, l'interruttore non aprirebbe niente. Si controlla a
  // ogni aggiornamento perche' guardiano e card si caricano in ordine non garantito.
  _renderDisp() {
    const r = this._r;
    if (!r) return;
    const vis = !!window.__nexusVdcGuardian;
    const on = nxGuardGet();
    const btn = r.getElementById("disp");
    if (btn) {
      btn.className = "disp" + (vis ? " vis" : "") + (on ? " on" : "");
      const want = on ? "mdi:cellphone-check" : "mdi:cellphone-off";
      const ic = btn.querySelector("ha-icon");
      if (ic && ic.getAttribute("icon") !== want) ic.setAttribute("icon", want);
      btn.title = on ? "Plancia automatica attiva su questo dispositivo" : "Plancia automatica non attiva su questo dispositivo";
    }
    const riga = r.getElementById("dispriga");
    if (riga) riga.className = "dispriga" + (vis && this._dispOpen ? " on" : "");
    const sw = r.getElementById("dispint");
    if (sw) sw.className = "int" + (on ? " on" : "");
  }
  // Apre o chiude la riga; se resta aperta, la richiude da sola dopo `ms`.
  _apriDisp(aperta, ms) {
    this._fermaDisp();
    this._dispOpen = !!aperta;
    this._renderDisp();
    if (this._dispOpen && ms) {
      this._dispTimer = setTimeout(() => { this._dispTimer = null; this._dispOpen = false; this._renderDisp(); }, ms);
    }
  }
  _fermaDisp() {
    if (this._dispTimer) { clearTimeout(this._dispTimer); this._dispTimer = null; }
  }
  // Allineata a chi cambia l'interruttore altrove: la scheda del guardiano sulla stessa pagina
  // (evento) o un'altra scheda del browser sullo stesso indirizzo (storage).
  _listenGuard() {
    if (this._onGuard) return;
    this._onGuard = () => this._renderDisp();
    window.addEventListener(NX_GUARD_EVT, this._onGuard);
    window.addEventListener("storage", this._onGuard);
  }
  _unlistenGuard() {
    if (!this._onGuard) return;
    window.removeEventListener(NX_GUARD_EVT, this._onGuard);
    window.removeEventListener("storage", this._onGuard);
    this._onGuard = null;
  }
  connectedCallback() {
    this._resync();
    this._leggiMemo();
    if (this._built && this._eff().camera && this._vid && !this._io) this._setupLive();
    if (this._built) { this._renderDisp(); this._listenGuard(); }
  }
  disconnectedCallback() {
    // La richiesta del microfono resta: al riattacco _resync decide se e' la stessa chiamata.
    // Dello Stato si tiene l'ultimo valore noto (non un vuoto), quando e' cambiato e quando la card
    // l'ha visto.
    if (!this._detached) {
      const st = this._s(this._eff().status);
      const cat = this._lastCat || "";
      this._detached = { stato: !!st, cat, lc: this._lastLc || null, seen: this._lastSeen, at: Date.now(), attiva: cat === "conv" || cat === "ring" || cat === "dial", fine: false };
      // Promemoria per una card nuova, se questa non torna (vedi NX_MIC_MEMO).
      const sid = this._eff().status;
      if (sid && st && cat === "conv" && this._lastLc && this._micWanted && this._micOpened) {
        this._memoRec = { lc: this._lastLc, muted: !!this._micMuteChoice, mode: this._micWantedMode, at: this._micWantedAt, audio: !!this._audioOn };
        NX_MIC_MEMO[sid] = this._memoRec;
      }
    }
    // Anche se era gia' staccata (riattaccata con lo Stato in un vuoto, poi di nuovo staccata).
    this._watchDetached();
    this._unlistenGuard(); if (this._dispTimer) { this._fermaDisp(); this._dispOpen = false; } this._stopLive(); this._stopCountdown(); this._cdActive = false; this._micActive = false; this._micMuted = false; this._renderMic(); if (this._fpTimer) { try { clearTimeout(this._fpTimer); } catch (e) {} this._fpTimer = null; } }

  _moreInfo(id) {
    if (!id) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
  }
  _phScreen() {
    return `<div class="ph"><ha-icon icon="mdi:cctv"></ha-icon><div class="t1">Monitor targa</div>
      <div class="t2">video attivo a impianto completo</div></div>
      <span class="mirino bl"></span><span class="mirino br"></span>
      <div class="ora">targa · ingresso</div>`;
  }

  // Fuoriporta (EVENT entity, solo Vimar): banner per qualche secondo quando scatta. Lo stato
  // dell'EVENT e' il timestamp dell'ultimo squillo -> mostro solo su un timestamp NUOVO e RECENTE
  // (al riavvio il vecchio timestamp rifiltra come "cambio" ma non e' recente -> niente banner).
  _checkFloor(c) {
    const fp = c.floor_ring ? this._s(c.floor_ring) : null;
    if (!fp || !fp.state || fp.state === "unknown" || fp.state === "unavailable") return;
    if (fp.state === this._lastFloor) return;
    this._lastFloor = fp.state;
    const t = Date.parse(fp.state);
    if (!isNaN(t) && (Date.now() - t) < 15000) this._showFloor();
  }
  _showFloor() {
    const el = this._r && this._r.getElementById("fpbanner");
    if (!el) return;
    el.classList.add("on");
    if (this._fpTimer) { try { clearTimeout(this._fpTimer); } catch (e) {} }
    this._fpTimer = setTimeout(() => { el.classList.remove("on"); this._fpTimer = null; }, 12000);
  }

  _update() {
    if (!this._r) return;
    const c = this._eff();
    const g = (id) => this._r.getElementById(id);
    const call = this._s(c.call);
    const banner = g("banner");
    if (banner) banner.className = "banner" + (call && call.state === "on" ? " on" : "");
    this._checkFloor(c);

    // Stato conversazione (add-on): disabilito Rispondi quando e' gia' "in conversazione",
    // e rimetto muto l'audio quando si torna "a riposo" (fine chiamata).
    const stEnt = this._s(c.status);
    const sState = stEnt ? (stEnt.state || "").toLowerCase() : "";
    this._convActive = /convers/.test(sState);
    const atRest = /riposo|idle/.test(sState);
    const ringing = /arrivo/.test(sState);
    // "autoaccensione..." = chiamata uscente in corso (attributo dialing o testo stato).
    const dialing = !!(stEnt && stEnt.attributes && stEnt.attributes.dialing) || /autoaccens/.test(sState);
    this._dialing = dialing;
    // Tasto primario: Rispondi con chiamata IN ARRIVO; Autoaccensione a riposo se l'add-on la
    // espone; disabilitato in conversazione o durante "autoaccensione...". A riposo senza
    // Autoaccensione resta "Rispondi" grigio. Senza sensore Stato (non-add-on) Rispondi attivo.
    const ans = g("answer");
    // Stato sconosciuto/non disponibile (il ponte perde un attimo l'MQTT): il tasto resta com'era,
    // non diventa "Autoaccensione" durante una suonata.
    const statoIgnoto = !!stEnt && (sState === "unavailable" || sState === "unknown" || sState === "");
    if (ans && !(statoIgnoto && this._primaryMode)) {
      let label = "Rispondi", icon = "mdi:phone", mode = "answer", disabled = false;
      if (ringing) { disabled = !c.answer; /* Rispondi attivo (se c'e' un'entita' da premere) */ }
      else if (this._convActive || dialing) { disabled = true; }
      else if (c.autostart) { label = "Autoaccensione"; icon = "mdi:phone-outgoing"; mode = "autostart"; }
      else if (stEnt || !c.answer) { disabled = true; }
      this._primaryMode = mode;
      this._primaryDisabled = disabled;
      ans.classList.toggle("disab", disabled);
      const et = ans.querySelector(".et"); if (et && et.textContent !== label) et.textContent = label;
      const ci = ans.querySelector(".cer ha-icon"); if (ci && ci.getAttribute("icon") !== icon) ci.setAttribute("icon", icon);
    }
    this._renderConnecting(); // "collegamento in corso" durante l'autoaccensione senza video
    // Rimuta SOLO quando una chiamata FINISCE (da uno stato attivo verso "a riposo"), NON a ogni
    // aggiornamento (_update gira a ogni cambio di stato di qualunque entita'): cosi' il tasto
    // altoparlante resta padrone a riposo. Flag STICKY: robusto anche se lo Stato passa per
    // unavailable/unknown prima di "a riposo" (uno stato intermedio non perde la transizione).
    // Richiesta del microfono: vale per la chiamata in cui si e' toccato. Si azzera a una suonata
    // nuova e alla fine della chiamata, NON a ogni aggiornamento "a riposo": l'Autoaccensione si
    // tocca proprio a riposo, e HA scrive lo stato del tasto prima che il ponte cambi lo Stato.
    const cat = this._statoCat(stEnt);
    if (cat) {
      const lc = stEnt.last_changed || null;
      if (lc !== this._lastLc) this._lastSeen = Date.now();
      this._lastCat = cat; this._lastLc = lc;
    }
    this._resync();
    this._leggiMemo();
    // Suonata NUOVA (fronte di salita, ignorando i vuoti unavailable/unknown): una richiesta di
    // prima (Autoaccensione, chiamata precedente) non vale; Rispondi si tocca solo dopo. Fronte
    // solo da uno Stato gia' visto "non in arrivo": il primo giro con la configurazione di default
    // (lo Stato arriva dopo, col WS dell'integrazione) non cancella un tocco appena fatto. Se la
    // chiamata di prima non si e' vista finire (da una fase attiva alla suonata attraverso un vuoto
    // dello Stato: il ponte rifiuta una seconda chiamata), si fa come a "a riposo": audio della
    // targa spento e microfono chiuso.
    if (ringing && this._prevRinging === false) {
      if (this._wasActive) { if (this._audioOn) this._setAudio(false); this._stopMic(); }
      else this._micForget();
      this._lastPrimary = 0;
    }
    if (stEnt && !statoIgnoto) this._prevRinging = ringing;
    if (ringing || this._convActive || dialing) this._wasActive = true;
    if (atRest) {
      if (this._wasActive) {
        if (this._audioOn) this._setAudio(false);
        // Chiude il microfono a fine conversazione, anche se il permesso e' ancora in attesa.
        this._stopMic();
      }
      this._wasActive = false;
    }
    this._syncPlayer(); // marche senza anteprima: apre il player all'inizio conversazione, chiude a riposo
    // Conversazione cominciata entro il tempo dal tocco con la card fuori schermo (nessun player,
    // nessun permesso in attesa): a schermo il microfono si sarebbe aperto allora, quindi vale come
    // aperto (come in _resync). Con un permesso ancora a schermo decide il suo esito.
    if (this._convActive && !this._rtc && !this._micAsks && this._micWanted && !this._micOpened && this._micMayOpen()) this._micOpened = true;
    // Player gia' aperto senza microfono ma nella chiamata in cui si e' toccato (card riattaccata e
    // riallineata solo ora, Stato tornato dopo un vuoto): lo riapre.
    if (this._rtc && !this._micActive && this._micMayOpen()) this._startMic();
    // Conto alla rovescia della durata massima (talk_timeout_s dal WS). Card-side: parte da
    // quando la card VEDE iniziare la conversazione, quindi e' approssimato se la plancia si apre
    // a chiamata gia' in corso. 0 = nessun limite -> niente conto alla rovescia.
    const tmax = (this._ws && typeof this._ws.talk_timeout_s === "number") ? this._ws.talk_timeout_s : 0;
    if (this._convActive && tmax > 0) {
      if (!this._cdActive) { this._cdActive = true; this._cdEnd = Date.now() + tmax * 1000; this._startCountdown(); }
    } else if (this._cdActive) {
      this._cdActive = false; this._stopCountdown();
    }

    const setInt = (id, ent) => {
      const el = g(id); if (!el) return;
      const st = this._s(ent); const on = st && st.state === "on";
      el.className = "int" + (on ? " on" : "");
    };
    setInt("dnd", c.dnd);
    setInt("voicemail", c.voicemail);

    const chip = g("chip");
    if (chip) {
      const sip = this._s(c.sip);
      let cls = "chip", txt = "SIP —";
      if (sip) {
        const s = (sip.state || "").toLowerCase();
        txt = "SIP: " + sip.state;
        if (/non\s*regist|fail|errore|error|unavailable/.test(s)) cls = "chip ko";
        else if (/regist/.test(s)) cls = "chip ok";
        else cls = "chip att";
      }
      chip.className = cls;
      const ct = g("chiptxt"); if (ct) ct.textContent = txt;
    }
    this._renderDisp();
  }

  _esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  static getStubConfig() { return {}; }
}

customElements.define("vimar-videocitofono-card", VimarVideocitofonoCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "vimar-videocitofono-card",
  name: "Videocitofono Vimar",
  description: "Pannello videocitofono Vimar By-me: monitor targa, rispondi, apriporta, DND, videosegreteria.",
  preview: true,
});
console.info(`%c VIMAR-VIDEOCITOFONO-CARD %c v${VERSION} `, "background:#2E9E6B;color:#fff;border-radius:3px 0 0 3px", "background:#333;color:#fff;border-radius:0 3px 3px 0");
