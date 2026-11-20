# Videocitofono Vimar — card Lovelace

Pannello videocitofono per **Home Assistant**, abbinato all'add-on `vimar_vdc_intercom`
(videocitofonia Vimar By-me). Mostra il **monitor della targa** e i tasti **Rispondi /
Apriporta / Riaggancia**, gli interruttori **Non disturbare** e **Videosegreteria** e lo
**stato** (registrazione SIP, chiamata).

Repo **privato**: si installa solo come *repository personalizzato*, non è nel catalogo pubblico.

## Installazione (Marketplace / HACS, da repo privato)

1. In HA: **Impostazioni → Marketplace** (ex HACS).
2. In alto a destra **⋮ → Repository personalizzati**.
3. Incolla l'URL del repo con un token di sola lettura:
   `https://<OWNER>:<TOKEN>@github.com/<OWNER>/vimar-videocitofono-card` — **Tipo: Dashboard**.
4. Cerca **"Videocitofono Vimar"** → **Installa**.
5. Se la risorsa non viene aggiunta da sola: **Impostazioni → Plance → ⋮ → Gestisci le risorse →
   Aggiungi** `/hacsfiles/vimar-videocitofono-card/vimar-videocitofono-card.js` come *Modulo JavaScript*.

## Uso

Aggiungi una card a una plancia (consigliata una plancia dedicata in kiosk sugli iPad):

```yaml
type: custom:vimar-videocitofono-card
call: binary_sensor.vimar_videocitofonia_chiamata_in_arrivo
answer: button.vimar_videocitofonia_rispondi
hangup: button.vimar_videocitofonia_riaggancia
door: button.vimar_videocitofonia_apriporta
dnd: switch.vimar_videocitofonia_non_disturbare
voicemail: switch.vimar_videocitofonia_videosegreteria
sip: sensor.vimar_videocitofonia_registrazione_sip
status: sensor.vimar_videocitofonia_stato
# Video (opzionale): a impianto completo, viewer go2rtc dell'add-on
# stream_url: "http://IP-HA:1984/webrtc.html?src=targa"
# oppure una entita' camera:
# camera: camera.targa
```

Tutti i campi hanno un default sui nomi `vimar_videocitofonia_*`: se le entita' hanno quei nomi,
basta `type: custom:vimar-videocitofono-card`.

### Note
- Il **video** si accende dove c'e' il VG videocitofonia (01415); altrove il riquadro resta un
  segnaposto. Le funzioni di controllo si attivano una volta associato il monitor al VG.
- Modello **account condiviso**: una card sola, replicata in kiosk su piu' iPad.
