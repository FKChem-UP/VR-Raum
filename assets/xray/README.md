# Vergleichsframe für Vorlesung 5

**Stand vor Compact (27.11.2026):** Die Tafel und der Ladepfad sind eingebaut, der echte PNG-Export fehlt noch. Nach dem Hinzufügen und Veröffentlichen ist keine JavaScript-Änderung nötig; im Browser/Pico neu laden und Bildausschnitt, Metadaten und Markierungen prüfen.

Einen einzelnen freigegebenen Detektorframe als **messframe.png** in diesen Ordner legen (PNG-Export, kein umbenannter Instrumenten-Rohdatensatz). Das Bild bleibt unverzerrt und wird nicht nach dem simulierten Detektorabstand oder der simulierten Belichtung verändert. Ohne lesbare PNG bleibt die Platzhaltertafel sichtbar.

Optional in `messframe.json` die tatsächlichen Messparameter als Zahlen eintragen: Detektorabstand in mm, Belichtung in s, Wellenlänge in Å und Drehintervall Δω in Grad (0 bei einer Stillaufnahme). Nicht bekannte Werte auf `null` lassen. Für die drei optionalen Beschriftungen je ein Paar `[x, y]` in relativen Bildkoordinaten angeben (links oben `[0, 0]`, rechts unten `[1, 1]`). Nur tatsächlich identifizierte Merkmale markieren. Den Beamstop-Schatten weglassen, wenn er nicht sichtbar ist. Das Winkelraster der Simulation wird nicht auf den Messframe übertragen.