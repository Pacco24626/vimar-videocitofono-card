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

### Plancia automatica su questo dispositivo (dalla 0.3.7)

Con l'integrazione **Nexus Videocitofono** installata, nell'angolo in alto della card c'è
l'icona di un telefono: un tocco apre la riga **«Apri il videocitofono su questo
dispositivo»**, un secondo tocco sull'interruttore la attiva o disattiva. Due tocchi apposta,
così su un tablet a muro un tocco accidentale non la spegne. Icona verde = attiva. La riga
si richiude da sola: 2 secondi dopo il cambio, o dopo 15 secondi senza tocchi.

È lo stesso interruttore della scheda `custom:nexus-videocitofono-guardian` (vale per il
singolo dispositivo e indirizzo), ma sta dove c'è la plancia, anche nelle dashboard fatte a
mano. Senza l'integrazione l'icona non compare.

### Plancia creata dall'integrazione (`integrazione: true`)

La dashboard «Videocitofono» che l'integrazione crea da sola (dalla 0.3.12) scrive la card con
`integrazione: true`. Con questo campo la card prende sensore di chiamata, Rispondi, Apriporta,
Riaggancia e camera dal pannello **Configura** dell'integrazione, non dalla copia scritta nella
dashboard: se cambi l'apriporta in Configura, la plancia lo segue senza doverla modificare.
Finché l'integrazione non risponde, o se non c'è, valgono i campi scritti nella card. Le card
scritte a mano, senza il campo, si comportano come prima.

### Tasti su entità di qualsiasi tipo (dalla 0.3.7)

Rispondi, Apriporta e Riaggancia funzionano anche quando l'entità non è un `button`: un relè
(`switch`, si accende), una serratura (`lock`, si sblocca), un cancello (`cover`, si apre), uno
`script`, una `scene` o un'automazione. È lo stesso comportamento della notifica
dell'integrazione.

### Microfono su Vimar (dalla 0.3.8)

Su Vimar il video della targa arriva solo in conversazione: toccando **Rispondi** (o
**Autoaccensione**) il microfono parte appena si apre il collegamento. Prima della 0.3.8
restava spento e la conversazione era a una via.

Il microfono si apre solo per la chiamata in cui si è toccato: se il collegamento non arriva
entro 30 s da Rispondi (10 s da Autoaccensione) non parte più da solo. Nella stessa
conversazione si riapre se la card esce dallo schermo e rientra, o se si cambia vista nella
stessa plancia e si torna, e resta muto se lo si era messo muto (serve il sensore Stato del
ponte: senza, si ritocca Rispondi). Lo stesso uscendo dalla plancia e tornando (dalla 0.3.9):
la card è nuova ma riapre il microfono, col muto scelto, se si è usciti in conversazione e lo
Stato del ponte è rimasto «in conversazione» senza interruzioni, e riaccende l'audio della
targa se era acceso (dove il browser o l'app non lo permettono senza un tocco, si riaccende
col tasto dell'altoparlante). Ricaricando la pagina invece la card riparte da capo: il
microfono resta chiuso. Se si cambia vista subito dopo Rispondi, prima che la conversazione
cominci, al ritorno si riapre se la conversazione è cominciata entro quei 30 s (10 s).
Se la chiamata finisce mentre si è su un'altra vista, al ritorno il microfono resta chiuso e
l'audio della targa è spento, come se la card fosse rimasta a schermo. Se si cambia vista
durante la conversazione e intanto lo Stato del ponte resta un attimo non disponibile, al
ritorno il microfono resta chiuso: non si può sapere se la chiamata è ancora quella; se lo
Stato resta non disponibile per 10 minuti o più, anche l'audio della targa resta com'era. Si
chiude con Riaggancia e a fine chiamata, anche se il permesso del microfono era ancora a
schermo. Dalla 0.3.10, dopo un Riaggancia premuto altrove (riquadro della chiamata, notifica,
un altro dispositivo) una card che torna non riapre più microfono e audio nella conversazione
che si sta chiudendo: lo vede dall'ora dell'ultima pressione del tasto Riaggancia, quando è un
pulsante (button) di Home Assistant, premuto da meno di un minuto.

### Note
- Il **video** si accende dove c'e' il VG videocitofonia (01415); altrove il riquadro resta un
  segnaposto. Le funzioni di controllo si attivano una volta associato il monitor al VG.
- Modello **account condiviso**: una card sola, replicata in kiosk su piu' iPad.
