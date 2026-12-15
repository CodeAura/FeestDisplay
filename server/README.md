# FeestDisplay Hub op een Linux-server

De Hub zonder scherm, op een server die altijd aan staat. Dashboard: `http://<server>:8770/`, feestscherm:
`http://<server>:8770/scherm/`, gastenpagina: `http://<server>:8770/gast`.

**systemd (Debian, Ubuntu, Fedora, Arch, ...):**

```bash
sudo ./server/install.sh            # installeren; werkt zich elke nacht bij (--no-auto-update, --port, --firewall, --uninstall)
```

**Proxmox VE** (in de shell van de host; maakt een Debian-container met de Hub erin):

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/server/proxmox.sh)"
```

**Docker (Linux):**

```bash
cd server && docker compose up -d --build
docker compose logs hub             # het adres; open het en kies je PIN
```

| Bestand              | Wat                                                                  |
| -------------------- | -------------------------------------------------------------------- |
| `install.sh`         | Kopieert `hub/` en `web/` naar `/opt/feestdisplay`, gebruiker `feestdisplay`, dienst `feestdisplay-hub`, data in `/var/lib/feestdisplay` |
| `Dockerfile`         | `python:3.12-alpine`, alleen de standaardbibliotheek; bouwen vanaf de hoofdmap |
| `docker-compose.yml` | `network_mode: host` (voor de UDP-discovery op 8771), volume `feestdisplay-data` |

Uitleg: [docs/hub/linux-server.md](../docs/hub/linux-server.md).
