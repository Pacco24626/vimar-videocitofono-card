/*
 * Vimar Videocitofono Card
 * Card Lovelace per il pannello videocitofono Vimar By-me (add-on vimar_vdc_intercom).
 * Monitor della targa + tasti Rispondi / Apriporta / Riaggancia + Non disturbare / Videosegreteria + stato.
 * Nessun build: file singolo, custom element vanilla.
 */
const VERSION = "0.1.0";

class VimarVideocitofonoCard extends HTMLElement {
  setConfig(config) {
    this._config = Object.assign(
      {
        title: "",
        call: "binary_sensor.vimar_videocitofonia_chiamata_in_arrivo",
        answer: "button.vimar_videocitofonia_rispondi",
        hangup: "button.vimar_videocitofonia_riaggancia",
        door: "button.vimar_videocitofonia_apriporta",
        dnd: "switch.vimar_videocitofonia_non_disturbare",
        voicemail: "switch.vimar_videocitofonia_videosegreteria",
        sip: "sensor.vimar_videocitofonia_registrazione_sip",
        status: "sensor.vimar_videocitofonia_stato",
        camera: "",       // opzionale: entita' camera (snapshot MJPEG)
        stream_url: "",   // opzionale: URL viewer go2rtc, es. http://IP:1984/webrtc.html?src=targa
      },
      config || {}
    );
    this._built = false;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._update();
  }

  getCardSize() { return 7; }

  _s(id) { return (this._hass && id && this._hass.states[id]) || null; }

  _press(id) {
    if (!id || !this._hass) return;
    this._hass.callService("button", "press", { entity_id: id });
  }
  _toggle(id) {
    if (!id || !this._hass) return;
    this._hass.callService("switch", "toggle", { entity_id: id });
  }

  _build() {
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { display:block; }
        .wrap { background: var(--ha-card-background, var(--card-background-color,#fff));
                border-radius: var(--ha-card-border-radius,12px); padding:14px;
                box-shadow: var(--ha-card-box-shadow, none); }
        .screen { position:relative; background:#141414; border-radius:12px; aspect-ratio:16/10;
                  overflow:hidden; display:flex; align-items:center; justify-content:center; }
        .screen iframe, .screen img { width:100%; height:100%; border:0; object-fit:cover; }
        .badge { position:absolute; top:10px; left:12px; display:flex; align-items:center; gap:6px;
                 background:rgba(0,0,0,.4); padding:3px 9px; border-radius:999px; color:#f0f0f0; font-size:12px; }
        .dot { width:8px; height:8px; border-radius:50%; background:#e24b4a; display:inline-block; }
        .ts { position:absolute; top:10px; right:12px; color:#bdbdbd; font-size:12px; }
        .ph { text-align:center; color:#9a9a9a; }
        .ph ha-icon { --mdc-icon-size:64px; color:#d6d6d6; }
        .ph .t { font-size:13px; margin-top:6px; }
        .banner { display:none; align-items:center; gap:10px; margin-top:12px; padding:10px 14px;
                  border-radius:12px; background:#fbeaea; color:#a32d2d; font-size:15px; font-weight:500; }
        .banner.on { display:flex; animation:vdcpulse 1.4s ease-in-out infinite; }
        .acts { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-top:12px; }
        .btn { display:flex; flex-direction:column; align-items:center; gap:8px; cursor:pointer;
               background:var(--secondary-background-color,#f4f4f4); border-radius:12px; padding:14px 6px;
               user-select:none; transition:transform .08s; }
        .btn:active { transform:scale(.97); }
        .circ { width:54px; height:54px; border-radius:50%; display:flex; align-items:center; justify-content:center; }
        .circ ha-icon { --mdc-icon-size:26px; color:#fff; }
        .green { background:#1d9e75; } .door { background:#639922; } .red { background:#e24b4a; }
        .lbl { font-size:14px; color:var(--primary-text-color,#111); }
        .tgls { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:10px; }
        .tgl { display:flex; align-items:center; justify-content:space-between; cursor:pointer;
               background:var(--secondary-background-color,#f4f4f4); border-radius:12px; padding:12px 14px; }
        .tgl .name { display:flex; align-items:center; gap:8px; font-size:14px; color:var(--primary-text-color,#111); }
        .tgl .name ha-icon { --mdc-icon-size:18px; color:var(--secondary-text-color,#666); }
        .sw { width:40px; height:23px; border-radius:999px; background:var(--disabled-color,#bbb); position:relative; flex:none; }
        .sw .knob { position:absolute; top:2px; left:2px; width:19px; height:19px; border-radius:50%; background:#fff; transition:left .12s; }
        .sw.on { background:#1d9e75; } .sw.on .knob { left:19px; }
        .status { display:flex; align-items:center; justify-content:space-between; margin-top:12px; padding:0 4px;
                  font-size:13px; color:var(--secondary-text-color,#666); }
        .status .g { display:flex; align-items:center; gap:7px; }
        .status .pill { width:8px; height:8px; border-radius:50%; background:#1d9e75; display:inline-block; }
        .status .pill.off { background:#e24b4a; }
        @keyframes vdcpulse { 0%,100%{opacity:1} 50%{opacity:.55} }
      </style>
      <ha-card>
        <div class="wrap">
          <div class="screen" id="screen"></div>
          <div class="banner" id="banner"><ha-icon icon="mdi:bell-ring"></ha-icon><span>Chiamata in arrivo</span></div>
          <div class="acts">
            <div class="btn" id="answer"><div class="circ green"><ha-icon icon="mdi:phone"></ha-icon></div><div class="lbl">Rispondi</div></div>
            <div class="btn" id="door"><div class="circ door"><ha-icon icon="mdi:door-open"></ha-icon></div><div class="lbl">Apriporta</div></div>
            <div class="btn" id="hangup"><div class="circ red"><ha-icon icon="mdi:phone-hangup"></ha-icon></div><div class="lbl">Riaggancia</div></div>
          </div>
          <div class="tgls">
            <div class="tgl" id="dnd"><span class="name"><ha-icon icon="mdi:bell-off"></ha-icon>Non disturbare</span><span class="sw"><span class="knob"></span></span></div>
            <div class="tgl" id="voicemail"><span class="name"><ha-icon icon="mdi:message-text"></ha-icon>Videosegreteria</span><span class="sw"><span class="knob"></span></span></div>
          </div>
          <div class="status">
            <span class="g"><span class="pill" id="sippill"></span><span id="siptxt">SIP</span></span>
            <span class="g"><ha-icon icon="mdi:home" style="--mdc-icon-size:16px"></ha-icon><span id="statustxt">—</span></span>
          </div>
        </div>
      </ha-card>
    `;
    const $ = (id) => root.getElementById(id);
    $("answer").onclick = () => this._press(this._config.answer);
    $("door").onclick = () => this._press(this._config.door);
    $("hangup").onclick = () => this._press(this._config.hangup);
    $("dnd").onclick = () => this._toggle(this._config.dnd);
    $("voicemail").onclick = () => this._toggle(this._config.voicemail);
    this._root = root;
    this._buildScreen();
    this._built = true;
  }

  _buildScreen() {
    const sc = this._root.getElementById("screen");
    const c = this._config;
    if (c.stream_url) {
      sc.innerHTML = `<iframe src="${c.stream_url}" allow="autoplay; microphone"></iframe>
        <div class="badge"><span class="dot"></span>live</div>`;
    } else if (c.camera && this._s(c.camera)) {
      const pic = this._s(c.camera).attributes.entity_picture || "";
      sc.innerHTML = `<img src="${pic}">${pic ? '<div class="badge"><span class="dot"></span>live</div>' : ""}`;
    } else {
      sc.innerHTML = `<div class="ph"><ha-icon icon="mdi:cctv"></ha-icon><div class="t">Video targa</div>
        <div class="t" style="color:#6f6f6f">attivo a impianto completo</div></div>`;
    }
  }

  _update() {
    if (!this._root) return;
    const call = this._s(this._config.call);
    const onCall = call && call.state === "on";
    this._root.getElementById("banner").className = "banner" + (onCall ? " on" : "");

    const setSw = (id, ent) => {
      const st = this._s(ent);
      const on = st && st.state === "on";
      this._root.querySelector(`#${id} .sw`).className = "sw" + (on ? " on" : "");
    };
    setSw("dnd", this._config.dnd);
    setSw("voicemail", this._config.voicemail);

    const sip = this._s(this._config.sip);
    const reg = sip && /registrat/i.test(sip.state) && !/non/i.test(sip.state);
    this._root.getElementById("sippill").className = "pill" + (reg ? "" : " off");
    this._root.getElementById("siptxt").textContent = sip ? "SIP: " + sip.state : "SIP";

    const status = this._s(this._config.status);
    this._root.getElementById("statustxt").textContent = status ? status.state : "—";
  }

  static getConfigElement() { return document.createElement("vimar-videocitofono-card-editor"); }
  static getStubConfig() { return { }; }
}

customElements.define("vimar-videocitofono-card", VimarVideocitofonoCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "vimar-videocitofono-card",
  name: "Videocitofono Vimar",
  description: "Pannello videocitofono Vimar By-me: monitor targa, rispondi, apriporta, DND, videosegreteria.",
  preview: true,
});

console.info(`%c VIMAR-VIDEOCITOFONO-CARD %c v${VERSION} `, "background:#1d9e75;color:#fff;border-radius:3px 0 0 3px", "background:#333;color:#fff;border-radius:0 3px 3px 0");
