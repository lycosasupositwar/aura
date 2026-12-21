# Aura Dashboard — Add-on Home Assistant (Style 2026)

Add-on Home Assistant autonome (Go + SQLite pur Go + React/TypeScript/Tailwind/Framer Motion/Zod) offrant un dashboard intelligent, auto-découvrant, auto-apprenant et sécurisé dès la conception via **Home Assistant Ingress**.

## Architecture

- **Un seul binaire Go statique** embarquant le build React (`//go:embed`).
- **Base de données SQLite** (`modernc.org/sqlite`, 100 % requêtes préparées) persistée dans `/data/aura.db`.
- **Proxy WebSocket & REST sécurisé** vers `http://supervisor/core/api` et `ws://supervisor/core/websocket` avec injection exclusive côté serveur du `SUPERVISOR_TOKEN`.
- **Authentification Zero-Config** via Home Assistant Ingress (`X-Ingress-Path` + vérification IP `172.30.32.2`).
- **Conteneur non-root** (utilisateur `aura`, UID `10001`).

## Installation dans Home Assistant

### Méthode 1 : Dépôt GitHub (recommandée)
1. Hébergez ce dossier à la racine d'un dépôt GitHub public ou privé (en mettant à jour l'URL dans `config.yaml` et `repository.yaml`).
2. Dans Home Assistant, allez dans **Paramètres → Modules complémentaires → Boutique des modules complémentaires**.
3. Cliquez sur le menu **⋮ (en haut à droite) → Dépôts**.
4. Ajoutez l'URL de votre dépôt GitHub puis validez.
5. Rechargez la boutique, sélectionnez **Aura Dashboard**, puis cliquez sur **Installer**.
6. Activez **Afficher dans la barre latérale**, puis cliquez sur **Démarrer**.

### Méthode 2 : Add-on local (`/addons`)
1. Copiez ce dossier dans `/addons/aura_dashboard` sur votre instance Home Assistant (via Samba Share ou SSH).
2. Allez dans **Paramètres → Modules complémentaires → Boutique → ⋮ → Rechercher des mises à jour**.
3. Installez **Aura Dashboard** depuis la section **Modules complémentaires locaux**.
4. Démarrez l'add-on et ouvrez **Aura Dashboard** depuis la barre latérale.

## Options de configuration

```yaml
demo_mode: false   # Active les données fictives françaises (utile hors HA ou pour tester)
log_level: "info"  # debug | info | warn | error
```

## Développement & Mode Démo

### Backend Go (mode démo autonome)
```bash
cd backend
DEMO_MODE=true DATA_DIR=./tmp-data PORT=8099 go run ./cmd/server
```

### Frontend React (Vite)
```bash
cd frontend
npm install
npm run dev
```
Le serveur Vite redirige `/api` (HTTP et WebSocket) vers `http://localhost:8099`. Si le backend n'est pas lancé, l'interface bascule automatiquement sur le jeu de données **Mode Démo**.

## Sécurité (Security by Design)

- **Zero XSS** : aucun `dangerouslySetInnerHTML`, `innerHTML`, `eval` ou `new Function`; validation stricte des URLs (`https:` ou chemins relatifs).
- **CSP stricte & En-têtes OWASP** : `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`.
- **Zero fuite de token** : `SUPERVISOR_TOKEN` jamais envoyé au navigateur, jamais stocké ni journalisé.
- **Validation stricte** : schémas **Zod** côté client et regex + allowlist de services côté Go.
- **Protection SQL** : 100 % de requêtes préparées paramétrées (`?`) dans SQLite.
- **Protection CSRF & Origine WS** : vérification `Origin`/`Host`, IP Supervisor `172.30.32.2` et en-tête `X-Ingress-Path`.
