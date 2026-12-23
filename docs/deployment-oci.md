# Deploying Confluence on Oracle Cloud Always Free

This guide runs Confluence on one Always Free OCI compute instance using
Docker Compose and Caddy. Caddy obtains and renews HTTPS certificates
automatically, and the app is only reachable through Caddy.

The deployment keeps the app's single-process architecture:

- one `app` container, **never replicated**;
- SQLite and uploads on the `confluence-data` Docker volume at `/data`;
- Caddy as the only public service (ports 80/443);
- `AI_PROVIDER=none` so the deployment uses no paid external AI APIs.

## What you need

- An OCI account with Always Free resources available.
- A domain or subdomain whose DNS A record points at the instance's public IP.
  Automatic HTTPS needs a hostname; a raw IP is not enough.
- No paid OCI services: stick to an Always Free-eligible compute shape, the
  default boot volume, and the free boot-volume/egress allowances. Do not add a
  load balancer, NAT gateway, or extra block volumes.

## 1. Create the network and instance

1. In the OCI Console, create a VCN with the **VCN with Internet Connectivity**
   wizard (public subnet + internet gateway).
2. In the subnet's Security List (or an NSG), add ingress rules:
   - TCP `80` from `0.0.0.0/0` (needed for Let's Encrypt and HTTP→HTTPS);
   - TCP `443` from `0.0.0.0/0`;
   - TCP `22` from your own IP only.
   Do **not** open port `3000`.
3. Create a Compute instance:
   - Shape: `VM.Standard.A1.Flex` (Ampere ARM), e.g. **1 OCPU / 6 GB RAM**.
     This fits comfortably inside the Always Free A1 allowance (4 OCPU / 24 GB
     total). Capacity can be temporarily unavailable; retry in another
     availability domain of the same region before considering a different
     shape.
   - Image: Canonical Ubuntu 24.04 (or 22.04).
   - Assign a public IPv4 address and upload your SSH public key.
   - Keep the default boot volume size within the Always Free storage allowance.
4. Point your domain's DNS A record at the instance's public IP (DNS-only /
   unproxied if using Cloudflare, at least for the first certificate issuance).
   Verify with `dig +short confluence.example.com`.

> `VM.Standard.E2.1.Micro` (x86, 1 GB RAM) is also Always Free but may struggle
> or run out of memory during the Next.js build. Prefer A1.Flex; if you must use
> a micro instance, add swap space before building.

## 2. Allow HTTP/HTTPS on the instance firewall

OCI Ubuntu images ship host firewall rules in addition to the OCI Security List.
SSH in and open 80/443 there too.

On Ubuntu with iptables:

```bash
sudo apt-get update && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y iptables-persistent
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

If the image uses `ufw` instead, run
`sudo ufw allow 80,443/tcp && sudo ufw status`. On Oracle Linux use firewalld:

```bash
sudo firewall-cmd --permanent --add-service=http --add-service=https
sudo firewall-cmd --reload
```

## 3. Install Docker and Git (Ubuntu)

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io \
  docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"
```

Log out and back in so the Docker group membership takes effect.

## 4. Get the code and configure `.env`

The Dockerfile, Compose file, and Caddyfile must be present in the repository
you clone.

```bash
git clone https://github.com/deepak-kanyal22/Confluence.git
cd Confluence
```

Create `.env` on the server (never commit it):

```bash
cat > .env <<'EOF'
DOMAIN="confluence.example.com"
APP_URL="https://confluence.example.com"
AUTH_SECRET="REPLACE_WITH_OPENSSL_OUTPUT"
AI_PROVIDER="none"
MAX_UPLOAD_MB="10"
EOF
chmod 600 .env
```

Replace the placeholder values:

- `DOMAIN`: public hostname only, no scheme or path.
- `APP_URL`: the full public HTTPS origin, no trailing slash.
- `AUTH_SECRET`: paste the output of `openssl rand -base64 32` (32+ random
  bytes). Keep it stable across restarts.
- `AI_PROVIDER="none"` disables LLM nodes and requires no API keys. Every other
  node and feature works offline. If you later enable Gemini,
  OpenAI-compatible, or Ollama, add the provider variables from
  `.env.example`; paid provider usage is your responsibility.

Docker Compose overrides the storage paths for the container, so both the
database and uploads land on the persistent volume:

- `DATABASE_URL=file:/data/confluence.db`
- `DATA_DIR=/data/uploads`

Do not set `DATABASE_URL` or `DATA_DIR` to container-local paths in `.env`.

## 5. Build and start

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f app caddy
```

The first build compiles the app on the instance and takes a few minutes. The
app entrypoint runs `prisma migrate deploy` before starting Next.js, and waits
for `/api/health` before starting Caddy. Build-time `APP_URL` is passed from
`.env` so the generated `robots.txt` and `sitemap.xml` contain your real domain.

Open `https://confluence.example.com`. The deployment is healthy when:

```bash
curl -fsS https://confluence.example.com/api/health
```

returns `"status":"ok"` and `"database":true` (HTTP 200), and the UI lets you
sign up, create a workflow, run it, stream progress live, and upload/crop an
image.

## 6. Operations

### Update the app

```bash
cd ~/Confluence
git pull --ff-only
docker compose up -d --build
```

Running workflows are in-process and are interrupted by a restart (the app marks
orphaned runs as failed on next access). Drain active runs before updating.
Migrations run automatically when the new container starts.

### Change the domain

Update `DOMAIN` and `APP_URL` in `.env`, verify DNS, then rebuild:

```bash
docker compose up -d --build
```

The rebuild is required because `APP_URL` is baked into static metadata routes.

### Back up and restore

Back up the database and uploads together from the `confluence-data` volume.
Stop the app briefly so SQLite is consistent:

```bash
mkdir -p backups
docker compose stop app
docker run --rm \
  -v confluence_confluence-data:/data:ro \
  -v "$PWD/backups":/backup \
  alpine sh -c 'tar czf /backup/confluence-data-$(date +%Y%m%d-%H%M%S).tar.gz -C /data .'
docker compose start app
```

Copy the archive off the instance. To restore (replace the filename):

```bash
docker compose stop app
docker run --rm \
  -v confluence_confluence-data:/data \
  -v "$PWD/backups":/backup:ro \
  alpine sh -c 'find /data -mindepth 1 -delete && tar xzf /backup/confluence-data-YYYYMMDD-HHMMSS.tar.gz -C /data && chown -R 1000:1000 /data'
docker compose start app
```

Caddy certificates are stored in the `confluence_caddy-data` volume and renew
automatically; they are not part of the app backup. If running commands without
`docker` group membership, prefix them with `sudo`.

## Security notes

- Keep `.env` out of Git and readable only by the deployment user (`chmod 600`).
- Keep port `3000` closed in OCI and on the host firewall.
- Registration is open with no email verification or password reset. With
  `AI_PROVIDER=none`, there is no provider spend; if you add paid AI API keys,
  anyone who can sign up can consume that quota. Put an access layer in front
  (for example Caddy basic auth or a private network/VPN) before sharing a
  public URL with paid keys.
- Rate limits are kept in memory and reset on restart.
- Run only one app container against the volume. Never scale this compose
  service to multiple replicas or move it to a serverless platform without
  adding an external queue, shared event bus, object storage, and a
  client/server database.
- Always Free resources must stay within OCI's Always Free limits. Check Cost
  Analysis periodically and avoid non-free shapes, extra block volumes, load
  balancers, and NAT gateways.
