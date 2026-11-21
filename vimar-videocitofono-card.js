/*
 * Vimar Videocitofono Card — stile Nexus (coerente con Nice / Irrigazione / Centrale Termica)
 * Monitor targa + Rispondi / Apriporta / Riaggancia + Non disturbare / Videosegreteria + stato SIP.
 * File singolo, custom element vanilla. Nessun build.
 */
const VERSION = "0.2.0";

const STILE = `
  ha-card { display:block; overflow:hidden; }
  .corpo {
    --vc-verde:#2E9E6B; --vc-verde-scuro:#23805A;
    --vc-rosso:#DE4A51; --vc-rosso-scuro:#C93C43; --vc-rosso-chiaro:#FBE7E8;
    --vc-ambra:#E39B32;
    --vc-testo: var(--primary-text-color,#1F2933);
    --vc-grigio: var(--secondary-text-color,#56616F);
    --vc-grigio-chiaro:#8C98A5;
    --vc-bordo: var(--divider-color,#E6EAEF);
    --vc-riquadro:#F7F9FB;
    padding:14px;
    font-family: var(--paper-font-body1_-_font-family, inherit);
    color: var(--vc-testo);
  }
  .testata { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }
  .titolo { margin:0; font-size:17px; font-weight:500; letter-spacing:.2px; }
  .chip { display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:999px;
          font-size:11px; font-weight:500; background:var(--vc-riquadro); border:1px solid var(--vc-bordo); color:var(--vc-grigio); }
  .chip .pallino { width:8px; height:8px; border-radius:50%; background:var(--vc-grigio-chiaro); }
  .chip.ok { color:var(--vc-verde-scuro); background:#E6F4EC; border-color:#CDEBDD; }
  .chip.ok .pallino { background:var(--vc-verde); }
  .chip.ko { color:var(--vc-rosso-scuro); background:var(--vc-rosso-chiaro); border-color:#F3C9CC; }
  .chip.ko .pallino { background:var(--vc-rosso); }
  .chip.att { color:#9A6212; background:#FDF3E2; border-color:#F3DEBA; }
  .chip.att .pallino { background:var(--vc-ambra); }

  .schermo { position:relative; background:#141414; border-radius:14px; aspect-ratio:16/10;
             overflow:hidden; display:flex; align-items:center; justify-content:center; box-shadow:inset 0 0 0 1px rgba(255,255,255,.06); }
  .schermo iframe, .schermo img { width:100%; height:100%; border:0; object-fit:cover; display:block; }
  .live { position:absolute; top:10px; left:11px; display:flex; align-items:center; gap:6px;
          background:rgba(0,0,0,.45); padding:3px 9px; border-radius:999px; color:#F2F2F2; font-size:11px; letter-spacing:.06em; }
  .live .pt { width:7px; height:7px; border-radius:50%; background:var(--vc-rosso); animation:vcpulse 1.5s ease-in-out infinite; }
  .ora { position:absolute; top:10px; right:12px; color:#C9C9C9; font-size:11px; }
  .mirino { position:absolute; width:20px; height:20px; border-color:rgba(255,255,255,.3); }
  .mirino.bl { left:12px; bottom:12px; border-left:2px solid; border-bottom:2px solid; }
  .mirino.br { right:12px; bottom:12px; border-right:2px solid; border-bottom:2px solid; }
  .ph { text-align:center; color:#8A8A8A; }
  .ph ha-icon { --mdc-icon-size:58px; color:#CFCFCF; }
  .ph .t1 { font-size:13px; margin-top:6px; color:#C4C4C4; }
  .ph .t2 { font-size:11px; color:#6E6E6E; }

  .banner { display:none; align-items:center; gap:10px; margin-top:12px; padding:11px 14px; border-radius:12px;
            background:var(--vc-rosso-chiaro); color:var(--vc-rosso-scuro); font-size:15px; font-weight:500; border:1px solid #F3C9CC; }
  .banner.on { display:flex; }
  .banner ha-icon { --mdc-icon-size:22px; animation:vcpulse 1.2s ease-in-out infinite; }

  .comandi { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-top:12px; }
  .cmd { display:flex; flex-direction:column; align-items:center; gap:9px; cursor:pointer; user-select:none;
         background:var(--vc-riquadro); border:1px solid var(--vc-bordo); border-radius:14px; padding:14px 6px;
         transition:transform .07s, background .15s; }
  .cmd:hover { background:#EEF2F6; }
  .cmd:active { transform:scale(.97); }
  .cmd .cer { width:52px; height:52px; border-radius:50%; display:flex; align-items:center; justify-content:center; }
  .cmd .cer ha-icon { --mdc-icon-size:26px; color:#fff; }
  .cmd .et { font-size:13px; font-weight:500; color:var(--vc-testo); }
  .cmd.verde .cer { background:var(--vc-verde); } .cmd.ambra .cer { background:var(--vc-ambra); } .cmd.rosso .cer { background:var(--vc-rosso); }

  .interruttori { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:10px; }
  .int { display:flex; align-items:center; justify-content:space-between; cursor:pointer;
         background:var(--vc-riquadro); border:1px solid var(--vc-bordo); border-radius:12px; padding:11px 13px; }
  .int .nm { display:flex; align-items:center; gap:8px; font-size:13px; color:var(--vc-testo); }
  .int .nm ha-icon { --mdc-icon-size:18px; color:var(--vc-grigio-chiaro); }
  .sw { width:40px; height:22px; border-radius:999px; background:#CFD6DE; position:relative; flex:none; transition:background .15s; }
  .sw .kn { position:absolute; top:2px; left:2px; width:18px; height:18px; border-radius:50%; background:#fff; transition:left .14s; box-shadow:0 1px 2px rgba(0,0,0,.2); }
  .int.on .sw { background:var(--vc-verde); } .int.on .sw .kn { left:20px; }
  .int.on .nm ha-icon { color:var(--vc-verde); }

  @keyframes vcpulse { 0%,100%{opacity:1} 50%{opacity:.45} }
`;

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

  set hass(hass) { this._hass = hass; if (!this._built) this._build(); this._update(); }
  getCardSize() { return 7; }
  _s(id) { return (this._hass && id && this._hass.states[id]) || null; }
  _press(id) { if (id && this._hass) this._hass.callService("button", "press", { entity_id: id }); }
  _toggle(id) { if (id && this._hass) this._hass.callService("switch", "toggle", { entity_id: id }); }

  _build() {
    const r = this.attachShadow({ mode: "open" });
    r.innerHTML = `<style>${STILE}</style>
      <ha-card>
        <div class="corpo">
          <div class="testata">
            <h3 class="titolo">${this._esc(this._config.title)}</h3>
            <span class="chip" id="chip"><span class="pallino"></span><span id="chiptxt">SIP</span></span>
          </div>
          <div class="schermo" id="schermo"></div>
          <div class="banner" id="banner"><ha-icon icon="mdi:bell-ring"></ha-icon><span>Chiamata in arrivo</span></div>
          <div class="comandi">
            <div class="cmd verde" id="answer"><span class="cer"><ha-icon icon="mdi:phone"></ha-icon></span><span class="et">Rispondi</span></div>
            <div class="cmd ambra" id="door"><span class="cer"><ha-icon icon="mdi:door-open"></ha-icon></span><span class="et">Apriporta</span></div>
            <div class="cmd rosso" id="hangup"><span class="cer"><ha-icon icon="mdi:phone-hangup"></ha-icon></span><span class="et">Riaggancia</span></div>
          </div>
          <div class="interruttori">
            <div class="int" id="dnd"><span class="nm"><ha-icon icon="mdi:bell-off"></ha-icon>Non disturbare</span><span class="sw"><span class="kn"></span></span></div>
            <div class="int" id="voicemail"><span class="nm"><ha-icon icon="mdi:message-text"></ha-icon>Videosegreteria</span><span class="sw"><span class="kn"></span></span></div>
          </div>
        </div>
      </ha-card>`;
    const g = (id) => r.getElementById(id);
    g("answer").onclick = () => this._press(this._config.answer);
    g("door").onclick = () => this._press(this._config.door);
    g("hangup").onclick = () => this._press(this._config.hangup);
    g("dnd").onclick = () => this._toggle(this._config.dnd);
    g("voicemail").onclick = () => this._toggle(this._config.voicemail);
    this._r = r;
    this._buildScreen();
    this._built = true;
  }

  _buildScreen() {
    const sc = this._r.getElementById("schermo");
    const c = this._config;
    if (c.stream_url) {
      sc.innerHTML = `<iframe src="${this._esc(c.stream_url)}" allow="autoplay; microphone"></iframe>
        <div class="live"><span class="pt"></span>live</div>`;
    } else if (c.camera && this._s(c.camera)) {
      const pic = (this._s(c.camera).attributes || {}).entity_picture || "";
      sc.innerHTML = pic ? `<img src="${this._esc(pic)}"><div class="live"><span class="pt"></span>live</div>` : this._phScreen();
    } else {
      sc.innerHTML = this._phScreen();
    }
  }
  _phScreen() {
    return `<div class="ph"><ha-icon icon="mdi:cctv"></ha-icon><div class="t1">Monitor targa</div>
      <div class="t2">video attivo a impianto completo</div></div>
      <span class="mirino bl"></span><span class="mirino br"></span>
      <div class="ora">targa · ingresso</div>`;
  }

  _update() {
    if (!this._r) return;
    const call = this._s(this._config.call);
    this._r.getElementById("banner").className = "banner" + (call && call.state === "on" ? " on" : "");

    const setInt = (id, ent) => {
      const st = this._s(ent); const on = st && st.state === "on";
      this._r.getElementById(id).className = "int" + (on ? " on" : "");
    };
    setInt("dnd", this._config.dnd);
    setInt("voicemail", this._config.voicemail);

    const sip = this._s(this._config.sip);
    const chip = this._r.getElementById("chip");
    let cls = "chip", txt = "SIP —";
    if (sip) {
      const s = (sip.state || "").toLowerCase();
      txt = "SIP: " + sip.state;
      if (/non\s*regist|fail|errore|error|unavailable/.test(s)) cls = "chip ko";
      else if (/regist/.test(s)) cls = "chip ok";
      else cls = "chip att";
    }
    chip.className = cls;
    this._r.getElementById("chiptxt").textContent = txt;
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
