#!/usr/bin/env bash
# The FeestDisplay Hub on Proxmox VE, in a small Debian container (LXC). Run it in the shell of the Proxmox host
# (Datacenter → your node → Shell), as root:
#
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/server/proxmox.sh)"
#
# Without options it opens a few windows: "Standaard" (DHCP, the next free container number) or "Eigen
# instellingen" (a fixed IP address, number, name, cores, memory, disk, port, bridge, updates), then a summary.
# With options it asks nothing (after downloading it):
#
#   bash proxmox.sh --ctid 120 --ip 192.168.1.50/24 --gw 192.168.1.1
#
#   --ctid N          container number (default: the next free one)
#   --hostname NAME   name of the container (default: feestdisplay)
#   --storage NAME    storage for the container's disk (default: local-lvm, else the first that can hold one)
#   --bridge NAME     network bridge (default: vmbr0)
#   --ip dhcp|ADDRESS dhcp (default) or a fixed address like 192.168.1.50/24 (/24 when left out)
#   --gw ADDRESS      gateway for a fixed address (default: the Proxmox host's own gateway)
#   --vlan N          VLAN tag on the network card
#   --memory MB       memory (default 512)    --disk GB  disk (default 4)    --cores N  cores (default 1)
#   --port N          port of the dashboard (default 8770)
#   --no-auto-update  no nightly update to the newest release inside the container
#
# What it does: downloads the newest Debian template if needed, makes an unprivileged container that starts with
# Proxmox, installs git, Python and sudo in it, clones FeestDisplay (the newest release) and runs server/install.sh there.
# The container gets its own address on your network, so TVs and phones find the Hub like any other computer.
# Every step's output goes to /tmp/feestdisplay-proxmox.log. Remove the container with:  pct stop <ctid> && pct destroy <ctid>
set -euo pipefail

REPO=https://github.com/CodeAura/FeestDisplay.git
CTID="" HOSTNAME_CT=feestdisplay STORAGE="" BRIDGE=vmbr0 IP=dhcp GW="" VLAN="" MEMORY=512 DISK=4 CORES=1 PORT=8770
AUTOUPDATE=1
ASK=1; [ $# -eq 0 ] || ASK=0   # no options: ask (when there is a terminal)
while [ $# -gt 0 ]; do
  case "$1" in
    --ctid) CTID="$2"; shift ;;
    --hostname) HOSTNAME_CT="$2"; shift ;;
    --storage) STORAGE="$2"; shift ;;
    --bridge) BRIDGE="$2"; shift ;;
    --ip) IP="$2"; shift ;;
    --gw) GW="$2"; shift ;;
    --vlan) VLAN="$2"; shift ;;
    --memory) MEMORY="$2"; shift ;;
    --disk) DISK="$2"; shift ;;
    --cores) CORES="$2"; shift ;;
    --port) PORT="$2"; shift ;;
    --no-auto-update) AUTOUPDATE=0 ;;
    -h|--help) sed -n '2,28p' "$0"; exit 0 ;;
    *) echo "Onbekende optie: $1 (zie --help)" >&2; exit 2 ;;
  esac
  shift
done

# ---------- looks: a header, and a spinner that turns into a check mark per step ----------
LOG=/tmp/feestdisplay-proxmox.log
: > "$LOG"
if [ -t 1 ]; then
  GN=$'\033[1;92m' RD=$'\033[1;91m' YW=$'\033[33m' BL=$'\033[36m' DM=$'\033[2m' BD=$'\033[1m' CL=$'\033[0m'
  EL=$'\r\033[K'   # back to the start of the line and clear it (the spinner's line)
else
  GN="" RD="" YW="" BL="" DM="" BD="" CL="" EL=""
fi
OK="${GN}✔${CL}" NO="${RD}✖${CL}"

header() {
  [ -t 1 ] && clear
  cat <<EOF
${GN}   ____              _   _ ____             _
  / ___| _ __   ___ | |_(_)  _ \\ __ _ _ __| |_ _   _
  \\___ \\| '_ \\ / _ \\| __| | |_) / _\` | '__| __| | | |
   ___) | |_) | (_) | |_| |  __/ (_| | |  | |_| |_| |
  |____/| .__/ \\___/ \\__|_|_|   \\__,_|_|   \\__|\\__, |
        |_|                                    |___/${CL}
  ${BD}Hub voor Proxmox VE${CL}  ${DM}· het feestscherm voor je Spotify · github.com/CodeAura/FeestDisplay${CL}

EOF
}

info() { printf '  %s•%s %s\n' "$BL" "$CL" "$*"; }
die() {
  printf '\n  %s %s%s%s\n' "$NO" "$RD" "$*" "$CL" >&2
  exit 1
}

# step "Message" command...: the command runs with its output in the log; a spinner turns while it does.
step() {
  local msg="$1" pid rc=0 i=0 t0=$SECONDS took="" frames=(⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏)
  shift
  echo "=== $msg ($(date +%T))" >> "$LOG"
  "$@" >> "$LOG" 2>&1 &
  pid=$!
  if [ -t 1 ]; then
    while kill -0 "$pid" 2>/dev/null; do
      printf '\r  %s%s%s %s %s%s s%s ' "$YW" "${frames[i++ % 10]}" "$CL" "$msg" "$DM" "$((SECONDS - t0))" "$CL"
      sleep 0.1
    done
  fi
  wait "$pid" || rc=$?
  if [ "$rc" -ne 0 ]; then
    printf '%s  %s %s\n' "$EL" "$NO" "$msg"
    printf '\n%sLaatste regels uit %s:%s\n' "$DM" "$LOG" "$CL" >&2
    tail -n 15 "$LOG" | sed 's/^/    /' >&2
    die "Dit lukte niet: $msg"
  fi
  [ $((SECONDS - t0)) -lt 5 ] || took=" ${DM}($((SECONDS - t0)) s)${CL}"
  printf '%s  %s %s%s\n' "$EL" "$OK" "$msg" "$took"
}

ipv4() {   # a.b.c.d, each 0-255
  local IFS=. o n=0
  [[ "$1" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || return 1
  for o in $1; do [ "$o" -le 255 ] || return 1; n=$((n + 1)); done
  [ "$n" -eq 4 ]
}
# Is an address already in use on the network? (A device that answers a ping, or one the host knows.)
taken() { ping -c 1 -W 1 "$1" >/dev/null 2>&1 || ip neigh show "$1" 2>/dev/null | grep -q lladdr; }
host_gw() { ip route show default 2>/dev/null | awk '{print $3; exit}'; }
number() { case "$1" in ''|*[!0-9]*) return 1 ;; esac; }

# ---------- checks ----------
header
[ "$(id -u)" -eq 0 ] || die "Start dit script als root in de shell van de Proxmox-host."
command -v pct >/dev/null && command -v pveam >/dev/null && command -v pvesm >/dev/null \
  || die "Dit is geen Proxmox VE-host (pct, pveam en pvesm ontbreken). Op een gewone Linux-server: zie server/install.sh."
[ -n "$CTID" ] || CTID="$(pvesh get /cluster/nextid)"

# ---------- the windows (whiptail, as on every Proxmox host), or plain questions without it ----------
TITLE="FeestDisplay Hub"
if [ "$ASK" = 1 ] && [ -r /dev/tty ]; then
  if command -v whiptail >/dev/null; then
    # whiptail draws on the terminal and gives the answer on stderr: swap them to catch it.
    box() { whiptail --backtitle "FeestDisplay · Hub voor Proxmox VE" --title "$TITLE" "$@" 3>&1 1>&2 2>&3 </dev/tty; }
    input() { box --inputbox "$1" 10 64 "$2" || die "Gestopt, er is niets gemaakt."; }
    note() { box --msgbox "$1" 9 64 || true; }
  else
    input() { local a; printf '%s\n' "$1" >&2; read -r -p "  [$2]: " a </dev/tty; printf '%s' "${a:-$2}"; }
    note() { printf '  %s\n' "$1" >&2; }
    box() { return 1; }
  fi

  box --yesno "Dit maakt een nieuwe container met de FeestDisplay Hub erin:\n\nhet dashboard, de gastenpagina en het feestscherm voor alle schermen in huis.\n\nDoorgaan?" 13 64 \
    || { command -v whiptail >/dev/null && die "Gestopt, er is niets gemaakt."; }
  MODE=1
  if command -v whiptail >/dev/null; then
    MODE="$(box --menu "Hoe wil je de container maken?" 13 64 2 \
      1 "Standaard  (DHCP, nummer $CTID, $CORES core, $MEMORY MB, $DISK GB)" \
      2 "Eigen instellingen  (vast IP-adres, nummer, naam ...)")" || die "Gestopt, er is niets gemaakt."
  else
    MODE="$(input "Standaard (1) of eigen instellingen (2)?" 1)"
  fi

  if [ "$MODE" = 2 ]; then
    while :; do
      CTID="$(input "Containernummer:" "$CTID")"
      number "$CTID" && ! pct status "$CTID" >/dev/null 2>&1 && break
      note "Container $CTID bestaat al, of is geen getal. Kies een ander nummer."
    done
    HOSTNAME_CT="$(input "Naam van de container:" "$HOSTNAME_CT")"
    if command -v whiptail >/dev/null; then
      NETMODE="$(box --menu "Welk IP-adres krijgt de Hub?" 13 64 2 \
        dhcp "Automatisch (DHCP: je router kiest er een)" \
        vast "Een vast adres (blijft altijd hetzelfde)")" || die "Gestopt, er is niets gemaakt."
    else
      NETMODE="$(input "IP-adres: dhcp of vast?" dhcp)"
    fi
    if [ "$NETMODE" = vast ]; then
      gw="$(host_gw)"
      while :; do
        IP="$(input "Vast IP-adres van de Hub (bijv. ${gw%.*}.50):" "${gw%.*}.50")"
        case "$IP" in */*) ;; *) IP="$IP/24" ;; esac
        ipv4 "${IP%/*}" || { note "${IP%/*} is geen geldig IP-adres."; continue; }
        taken "${IP%/*}" && { note "${IP%/*} is al in gebruik op je netwerk. Kies een ander adres."; continue; }
        break
      done
      while :; do
        GW="$(input "Gateway (meestal je router):" "$gw")"
        ipv4 "$GW" && break
        note "$GW is geen geldig IP-adres."
      done
    fi
    CORES="$(input "Aantal cores:" "$CORES")"; number "$CORES" || CORES=1
    MEMORY="$(input "Geheugen in MB:" "$MEMORY")"; number "$MEMORY" || MEMORY=512
    DISK="$(input "Schijf in GB:" "$DISK")"; number "$DISK" || DISK=4
    PORT="$(input "Poort van het dashboard:" "$PORT")"; number "$PORT" || PORT=8770
    BRIDGE="$(input "Netwerkbrug:" "$BRIDGE")"
    if command -v whiptail >/dev/null; then
      box --yesno "Elke nacht rond 04:30 automatisch bijwerken naar de nieuwste versie (niet als er muziek speelt)?" 10 64 \
        && AUTOUPDATE=1 || AUTOUPDATE=0
    fi
  fi

  SUMMARY="Container:  $CTID ($HOSTNAME_CT)\nIP-adres:   $IP${GW:+  (gateway $GW)}\nNetwerk:    $BRIDGE\nMachine:    $CORES core, $MEMORY MB, $DISK GB\nDashboard:  poort $PORT\nUpdates:    $([ "$AUTOUPDATE" = 1 ] && echo "elke nacht vanzelf" || echo "zelf")"
  if command -v whiptail >/dev/null; then
    box --yesno "Klaar om te maken:\n\n$SUMMARY\n\nNu maken?" 16 64 || die "Gestopt, er is niets gemaakt."
  else
    printf '\n%b\n\n' "$SUMMARY" | sed 's/^/  /'
    case "$(input "Nu maken? (J/n)" J)" in [JjYy]*) ;; *) die "Gestopt, er is niets gemaakt." ;; esac
  fi
  header
fi

# ---------- the settings, checked ----------
for n in "$MEMORY" "$DISK" "$CORES" "$PORT"; do
  number "$n" || die "--memory, --disk, --cores en --port zijn getallen."
done
if [ "$IP" != dhcp ]; then
  case "$IP" in */*) ;; *) IP="$IP/24" ;; esac
  ipv4 "${IP%/*}" || die "--ip is dhcp of een adres zoals 192.168.1.50/24."
  [ -n "$GW" ] || GW="$(host_gw)"
  ipv4 "$GW" || die "Geef bij een vast adres ook --gw (de gateway, meestal je router)."
  taken "${IP%/*}" && die "${IP%/*} is al in gebruik op je netwerk. Kies een ander adres."
fi
ip link show "$BRIDGE" >/dev/null 2>&1 || die "De netwerkbrug $BRIDGE bestaat niet (kies er een met --bridge)."
number "$CTID" || die "--ctid is een getal."
pct status "$CTID" >/dev/null 2>&1 && die "Container $CTID bestaat al. Kies een ander nummer."

if [ -z "$STORAGE" ]; then
  if pvesm status -content rootdir 2>/dev/null | awk 'NR>1 {print $1}' | grep -qx local-lvm; then
    STORAGE=local-lvm
  else
    STORAGE="$(pvesm status -content rootdir 2>/dev/null | awk 'NR>1 && $3=="active" {print $1; exit}')"
  fi
fi
[ -n "$STORAGE" ] || die "Geen opslag gevonden waar een container op kan (kies er een met --storage)."
TSTORE="$(pvesm status -content vztmpl 2>/dev/null | awk 'NR>1 && $3=="active" {print $1; exit}')"
[ -n "$TSTORE" ] || die "Geen opslag voor container-templates gevonden (zet bij een opslag 'Container template' aan)."

info "Container ${BD}$CTID${CL} ($HOSTNAME_CT) · $IP${GW:+ via $GW} · $CORES core, $MEMORY MB, $DISK GB op $STORAGE"
echo

# ---------- template ----------
step "Lijst met templates bijwerken" pveam update
# The newest Debian (13 or 12) the host offers.
TEMPLATE="$(pveam available --section system | awk '{print $2}' | grep -E '^debian-1[2-9]-standard_.*_amd64\.tar\.(zst|gz|xz)$' \
  | sort -V | tail -1)"
[ -n "$TEMPLATE" ] || die "Geen Debian-template gevonden in 'pveam available'."
if pveam list "$TSTORE" | awk '{print $1}' | grep -q "/$TEMPLATE\$"; then
  printf '  %s Template %s staat er al\n' "$OK" "${TEMPLATE%%_*}"
else
  step "Template downloaden (${TEMPLATE%%_*})" pveam download "$TSTORE" "$TEMPLATE"
fi

# ---------- container ----------
NET="name=eth0,bridge=$BRIDGE,ip=$IP"
[ "$IP" = dhcp ] || NET="$NET,gw=$GW"
[ -z "$VLAN" ] || NET="$NET,tag=$VLAN"
step "Container $CTID maken" pct create "$CTID" "$TSTORE:vztmpl/$TEMPLATE" \
  --hostname "$HOSTNAME_CT" --cores "$CORES" --memory "$MEMORY" --swap 256 \
  --rootfs "$STORAGE:$DISK" --net0 "$NET" --unprivileged 1 --features nesting=1 \
  --onboot 1 --description "FeestDisplay Hub (https://github.com/CodeAura/FeestDisplay)"
step "Container starten" pct start "$CTID"
# Waiting for the network, in two parts so you see which one takes the time: an address (DHCP), then a name
# lookup (DNS). Asked every second; a DNS that doesn't answer is replaced after 10 seconds.
address() {
  local _
  for _ in $(seq 1 120); do
    pct exec "$CTID" -- hostname -I 2>/dev/null | grep -qE '[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+' && return 0
    sleep 1
  done
  echo "De container kreeg geen IP-adres. Werkt DHCP op $BRIDGE? Of kies een vast adres. Kijk met: pct enter $CTID"
  return 1
}
dns() {
  local n gw
  for n in $(seq 1 60); do
    pct exec "$CTID" -- getent hosts github.com >/dev/null 2>&1 && return 0
    if [ "$n" -eq 10 ]; then
      # The container has an address but can't look up names: the DNS server Proxmox gave it doesn't answer
      # (a host that uses 127.0.0.1 itself, for example). Use the router and a public one instead.
      gw="$(pct exec "$CTID" -- ip route show default 2>/dev/null | awk '{print $3; exit}')"
      echo "DNS antwoordt niet; nu via ${gw:+$gw en }1.1.1.1"
      pct exec "$CTID" -- sh -c "printf '${gw:+nameserver $gw\\n}nameserver 1.1.1.1\\nnameserver 9.9.9.9\\n' > /etc/resolv.conf"
      pct set "$CTID" --nameserver "${gw:+$gw }1.1.1.1" >/dev/null 2>&1 || true
    fi
    sleep 1
  done
  echo "De container heeft een adres maar komt niet op internet (gateway of firewall?). Kijk met: pct enter $CTID"
  return 1
}
step "IP-adres krijgen" address
step "Internet bereiken" dns

# ---------- FeestDisplay in the container ----------
run() { pct exec "$CTID" -- env LANG=C.UTF-8 LC_ALL=C.UTF-8 DEBIAN_FRONTEND=noninteractive bash -c "$1"; }
# sudo too: the handleiding's commands (sudo feestdisplay-update ...) work in the container as they are.
step "Git, Python en sudo installeren" run "apt-get update -qq && apt-get install -y -qq git python3 ca-certificates sudo"
step "FeestDisplay ophalen (de nieuwste release)" run "git clone -q $REPO /usr/local/src/FeestDisplay && cd /usr/local/src/FeestDisplay \
  && latest=\$(git tag -l 'v[0-9]*' --sort=-v:refname | sed -n 1p) \
  && { [ -z \"\$latest\" ] || git -c advice.detachedHead=false checkout -q \"\$latest\"; }"
OPTS="--port $PORT"
[ "$AUTOUPDATE" = 1 ] || OPTS="$OPTS --no-auto-update"
step "De Hub installeren en starten" run "/usr/local/src/FeestDisplay/server/install.sh $OPTS"

ADDR="$(pct exec "$CTID" -- hostname -I 2>/dev/null | awk '{print $1}')"
[ -n "$ADDR" ] || ADDR="<adres-van-container-$CTID>"
# The real address in the container's notes in Proxmox (Summary).
pct set "$CTID" --description "FeestDisplay Hub: http://$ADDR:$PORT/ (https://github.com/CodeAura/FeestDisplay)" >/dev/null 2>&1 || true
VERSION="$(pct exec "$CTID" -- git -C /usr/local/src/FeestDisplay describe --tags --always 2>/dev/null || true)"

echo
printf '  %s %sDe FeestDisplay Hub draait!%s  %s%s%s\n\n' "$OK" "$GN$BD" "$CL" "$DM" "${VERSION:-}" "$CL"
printf '  %sDashboard%s    %shttp://%s:%s/%s\n' "$BD" "$CL" "$BL" "$ADDR" "$PORT" "$CL"
printf '  %sFeestscherm%s  %shttp://%s:%s/scherm/%s\n' "$BD" "$CL" "$BL" "$ADDR" "$PORT" "$CL"
printf '  %sGasten%s       %shttp://%s:%s/gast%s\n\n' "$BD" "$CL" "$BL" "$ADDR" "$PORT" "$CL"
info "Open het dashboard en kies meteen je PIN: tot dan kan iedereen in je netwerk hem kiezen."
info "Koppel daarna Spotify en zet je Jam-link erin; de rondleiding in het dashboard laat zien hoe."
info "De tv-app vindt de Hub vanzelf; een browser of smart-tv opent het feestscherm hierboven."
[ "$AUTOUPDATE" = 1 ] && info "Updates: elke nacht vanzelf (niet als er muziek speelt), of in het dashboard onder Hub → Updates."
[ "$IP" = dhcp ] && info "Tip: geef de container een vast adres in je router (DHCP-reservering), dan blijft het dashboard op hetzelfde adres."
echo
printf '  %sIn de container:%s pct enter %s    %sLogboek:%s pct exec %s -- journalctl -u feestdisplay-hub -f\n' "$DM" "$CL" "$CTID" "$DM" "$CL" "$CTID"
printf '  %sVerwijderen:%s pct stop %s && pct destroy %s    %sInstallatielog:%s %s\n\n' "$DM" "$CL" "$CTID" "$CTID" "$DM" "$CL" "$LOG"
