# Changelog — Aura Dashboard

## 1.1.2
- **Lien direct & bouton Copier dans Paramètres :** détection automatique du chemin exact du panneau Ingress (`GET http://supervisor/addons/self/info`) avec boutons **Copier** pour le chemin **HA Companion** et l’**URL complète** (tablette / Kiosk / favori).
- **Documentation démarrage :** ajout de la procédure complète pour ouvrir Aura Dashboard directement sur HA Companion et navigateur classique dans `README.md` et `DOCS.md`.

## 1.1.1
- **Formatage des températures :** tous les capteurs de température sont désormais arrondis à **1 chiffre après la virgule** (`formatTemperature`, ex. `21.46` → `21.5°C`), tout en gérant proprement les états non numériques (`unavailable`, etc.).

## 1.1.0
- **Refonte ergonomique & contrôles directs (sans ouvrir les pièces) :**
  - Nouvelle barre de navigation dynamique en onglets (**Aujourd’hui**, **Lumières**, **Climat & Volets**, **Boutons & Scènes**, **Média & Robots**, **Tout**) + recherche instantanée interactive.
  - Nouvelles cartes universelles `EntityControlCard` avec sliders de luminosité/volume/volets, boutons `− / +` thermostat, exécution 1 clic des scènes/scripts/boutons et épinglage direct en favoris.
  - Cartes de pièces (`BentoRoomCard`) directement interactives : pastilles de bascule pour chaque lampe/prise, mini-thermostat, mini-volet, lecture/pause média, serrure et slider de luminosité global intégré.
  - Barre horizontale **Actions & Scènes en 1 clic** et section **Autres appareils (hors pièce)** pour ne plus rien cacher.
  - Actions groupées **Tout allumer / Tout éteindre** dans l’onglet **Lumières**.

## 1.0.2
- **Correctif écran bloqué sur *Loading…* (Ingress) :** suppression de `ingress_entry: "/"` dans `config.yaml` et remplacement de `http.FileServer` par `http.ServeContent` direct dans `spaHandler` afin d’éliminer toute redirection `301` qui renvoyait l’iframe Ingress vers la racine `/` de Home Assistant.
- **Identité intemporelle :** suppression des références à l’année dans l’add-on, la documentation, la palette et la bannière GitHub.

## 1.0.1
- **Correctif démarrage SQLite :** création de `/data/db` avec droits `aura:aura` (`0700`) via `entrypoint.sh` puis drop immédiat des privilèges avec `su-exec` (résout `unable to open database file: out of memory (14)` sous Home Assistant Supervisor).
- **Correctif Ingress mobile / proxy :** prise en compte de `X-Forwarded-Host` uniquement depuis l’IP Supervisor de confiance (`172.30.32.2` / loopback) pour éviter les `403` sur Companion App, Nabu Casa et reverse proxy.
- **Écosystème communautaire adaptatif :** auto-détection de 38+ add-ons et intégrations (Alarmo, Frigate, Zigbee2MQTT, Z-Wave JS, ESPHome, Matter, AdGuard Home, Pi-hole, Tailscale, Music Assistant, Énergie/Solaire, Présence, Caméras, etc.) avec modale Alarmo dédiée, clavier PIN sécurisé et proxy caméra serveur.
- **Identité visuelle Home Assistant :** ajout des vrais PNG `icon.png` (512×512) et `logo.png` (1024×299) dans `aura_dashboard/`.

## 1.0.0
- Première version d’Aura Dashboard (Go + SQLite pur Go + React/TypeScript/Tailwind/Framer Motion/Zod, design épuré, Ingress Zero-Config).
