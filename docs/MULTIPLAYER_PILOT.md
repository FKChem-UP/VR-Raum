# Multiplayer-Pilot

Die [VR-Seite auf GitHub Pages](https://fkchem-up.github.io/VR-Raum/) bleibt öffentlich und funktioniert im Einzelmodus ohne Server. Im Browserpanel „Multiplayer-Pilot“ ist `https://fkc-vr-multiplayer.onrender.com` vorausgefüllt. Avatar und Code vor dem VR-Start eingeben. „Gemeinsam beitreten“ prüft den Zugang und aktiviert Multiplayer ohne zweiten Klick. Die Bestätigung mit Haken steht direkt unter dem Button. Profil und Positionen werden erst im VR-Modus übertragen. Alle brauchen denselben Server, denselben Zugangscode und dieselbe Raum-ID, nicht dasselbe WLAN.

Der gemeinsame Zugangscode schützt den gesamten Multiplayer-Dienst, nicht einzelne Räume. Es gibt keine Konten, keine Adminrolle, kein Audio und keinen dauerhaft gespeicherten Lernfortschritt. Der Server prüft eine zufällige Sitzungskennung für die Avatar-Verfügbarkeit und alle Präsenzanfragen. Sie ist zwei Stunden gültig und wird im Browser nur im Arbeitsspeicher gehalten. Nach 20 falschen Codeversuchen im laufenden Minutenfenster pausiert die Codeprüfung bis zu dessen Ende; bestehende Sitzungen laufen weiter. Beim Ausschalten oder Verlassen von VR wird die Kennung verworfen. Ein Serverneustart beendet alle Sitzungen. Anzeigenamen sind freiwillig; Spitznamen genügen. Der Hoster kann technische Logs einschließlich IP-Adressen führen. Die Eignung für den regulären Lehrbetrieb separat klären.

## Was geteilt wird

| Gemeinsam sichtbar | Bleibt lokal oder ist ausgeschlossen |
| --- | --- |
| Avatar mit Vorschau, optionalem Spitznamen, wählbarer Form, Farbe und Stil. Beim Beitritt werden bereits belegte Merkmale durch freie ersetzt und in der Vorschau angezeigt. | Keine Geschlechtsabfrage. Der Server prüft die Auswahl beim tatsächlichen VR-Beitritt erneut. |
| Kopf und Controller bzw. Zeigehände; virtuelle Augenhöhe 1,60 m. Laser und Treffpunkt, wenn auf ein Modell gezeigt wird. | Haupt- und Handmenü, Steuerhilfe und Laser im Malmodus. |
| Freihandstriche auf Raumflächen und Modellen sowie eingefärbte CIF-Atome und Bindungen. Die aktuelle Auswahl wird je zeichnender Person mit ihrer Präsenz geteilt (max. 24 letzte Strichabschnitte/Markierungen, begrenzte Nachrichtengröße). Eigene Striche zurücknehmen oder löschen aktualisiert die Darstellung bei den anderen. | Kein dauerhaftes gemeinsames Zeichenarchiv. Fremde Zeichnungen verschwinden beim Verlassen des Raums oder bei einem Präsenz-Timeout. |
| Position, Drehung und Größe gemeinsamer Modelle. Eine Person hat die Greiffreigabe; beim Loslassen, Verlassen oder Timeout kann eine andere übernehmen. | Modellreset und Darstellungsstile wie Polyeder oder Kugel–Stab. |
| Ansichten wie Molekül, Koordination oder Zelle, auch für später Beitretende. Fremder Griff sperrt den Wechsel. | Tutorial und offener Strukturraum sind Einzelspielerbereiche. |
| Angeheftete Atomlabels und fertige Distanz-, Winkel- und Torsionsmessungen an derselben Modellvariante. Messwerte werden aus CIF-Koordinaten berechnet. | Flüchtige Laserlabels und noch laufende Messauswahl. Kein dauerhaftes Archiv. |

## Dienst auf einem HTTPS-Host starten

Auf einem Node-Webdienst mit öffentlicher HTTPS-Adresse dieses Repository als Quelle für den Webdienst wählen. Startbefehl: `node server/multiplayer.cjs`. Es gibt keinen Buildschritt und keine zu installierenden Pakete. Node 22 oder neuer verwenden. Umgebungsvariablen beim Host setzen:

- `FKC_ORIGIN=https://fkchem-up.github.io` (nur Schema und Host, **kein** `/VR-Raum/` und kein abschließender Schrägstrich; bei einer anderen Pages-Adresse entsprechend anpassen).
- `FKC_HOST=0.0.0.0` (damit der HTTPS-Proxy des Hosts den Dienst erreicht).
- `FKC_ACCESS_CODE` im Render-Dashboard unter **Environment** setzen. Der Dienst startet ohne Code nicht. Groß-/Kleinschreibung wird beachtet. Den Wert nicht in Git, in der URL oder im Browsercode hinterlegen; nur der Gruppe und nur für den vorgesehenen Server mitteilen. Für besseren Schutz einen längeren, schwer erratbaren Code wählen. Eine Änderung wird beim nächsten Deploy wirksam.
- `PORT` vom Host übernehmen; Standard ist `8787`.

Der Dienst selbst spricht HTTP; der Hosting-Proxy muss öffentlich **HTTPS** anbieten. [Gesundheitsprüfung](https://fkc-vr-multiplayer.onrender.com/health) soll `{"ok":true}` liefern. Eine einzelne Instanz nutzen. Der Pilot nutzt kurze HTTPS-Anfragen statt WebSockets. Render Free kann schlafen; vor dem Test die Gesundheitsprüfung aufrufen. Bei Änderungen an Server oder gemeinsamem Protokoll sowohl GitHub Pages als auch Render aktualisieren; bei ausbleibendem Auto-Deploy in Render **Manual Deploy → Deploy latest commit** wählen. Anschließend beide Pico-Seiten neu laden.

## Zwei Pico-Headsets testen

1. Auf beiden Picos dieselbe VR-Seite und dieselbe vertrauenswürdige Serveradresse verwenden. Im dauerhaft sichtbaren Abschnitt „Gemeinsam im Multiplayer“ Avatar wählen und „Gemeinsam beitreten“ mit dem vereinbarten Code klicken. Auf „Zugang bestätigt“ warten, dann oben „Mit Brille starten“ wählen und das Tutorial überspringen. `?multiplayer=` kann nur die Serveradresse vorgeben; vor der Codeeingabe diese prüfen.
2. Im Begrüßungsraum am Team-B-Podest testen: auf Co zeigen; Modell greifen, drehen, skalieren und übergeben; Ansicht **Molekül → Koordination → Molekül** umschalten; Label anheften und eine Messung abschließen sowie wieder entfernen. Die zweite Person schaut zunächst nur zu.
3. Auf eine Raumfläche zeichnen und am gemeinsamen Modell ein Atom oder eine Bindung markieren. Auf dem zweiten Headset Position, Farbe, Mitbewegung und Rücknahme prüfen. Beide Headsets müssen dieselbe Modellvariante zeigen.
4. Raum wechseln bzw. VR verlassen; fremde Anzeigen müssen aus dem bisherigen Raum verschwinden. Bei Verbindungsabbruch verfallen alte Teilnehmendenpositionen nach ungefähr fünf Sekunden. Ohne aktiven Beitritt bleibt die Anwendung im Einzelmodus.

## Nächste Etappen

Nutzerbestätigt auf Pico vor Einführung des Zugangscodes: Beitritt, gemeinsames Zeigen, gedrehte Modelle sowie geteilte Labels und Messungen. Zugangscode, gemeinsames Zeichnen, Ansichtswechsel und Betrieb mit größeren Gruppen bzw. über eduroam separat praktisch prüfen. Sinnvolle spätere Pakete: gemeinsamer Modellreset und bei Bedarf getrennte Gruppensitzungen.

## Wöchentlicher Lehrbetrieb und Render Free

- Für höchstens eine Multiplayer-Sitzung pro Woche ist Free die aktuelle Empfehlung. Render lässt den Dienst nach etwa 15 Minuten ohne Anfragen schlafen. Ein neuer HTTPS-Aufruf weckt ihn automatisch; der Start dauert laut Render ungefähr eine Minute. Die Anwendung wartet beim Beitritt maximal 70 Sekunden und verbindet früher, sobald der Server antwortet. Bei Zeitüberschreitung erneut versuchen.
- Einmal für die ganze Gruppe 1–2 Minuten vor dem Termin `/health` aufrufen und auf `{"ok":true}` warten. Das ist eine Erreichbarkeitsprüfung, kein Nachweis für den aktuellen Code oder einen erfolgreichen Beitritt. Aktive VR-Präsenzanfragen verhindern normalerweise das Einschlafen. Neustarts beenden die flüchtigen Sitzungen, nicht die im Dashboard gespeicherte Konfiguration.
- Schlafend heißt nicht abgeschaltet: Die nächste Anfrage kann den Dienst wieder starten. Wenn der Dienst absichtlich nicht erreichbar sein soll, muss er im Dashboard ausgesetzt werden, nicht nur im Leerlauf bleiben. Für den Einzelmodus ist der Dienst nicht nötig.
- **ZIM-Kontext:** Es läuft kein Node.js-Server in eduroam, nur ausgehendes HTTPS zu externem Hosting. WLAN-Client-Isolation ist deshalb kein direkter Hinderungsgrund. Ein erfolgreicher Test ist keine institutionelle Freigabe; bei regelmäßigem Einsatz die Anforderungen für externes Hosting und Sitzungsdaten ggf. über ein neues Ticket bzw. mit der Datenschutzstelle klären.