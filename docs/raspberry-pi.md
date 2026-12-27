# Raspberry Pi kiosk with nginx

One way to run the dashboard on a wall panel: a Raspberry Pi serves the built files with nginx and shows them
fullscreen in Chromium. These notes assume Raspberry Pi OS (Debian-based) with the default labwc Wayland desktop
and automatic login. Replace `<user>` and `<pi>` with your own username and hostname.

Read the [Security](../README.md#security) section of the README first. If you build with `VITE_HA_TOKEN` set,
anyone who can open the page can read the token.

## Serve the build

On the Pi:

```bash
sudo apt install nginx rsync
sudo mkdir -p /var/www/dashboard
sudo chown "$USER": /var/www/dashboard
```

Owning the folder yourself means a redeploy needs no `sudo`; nginx only reads the files.

Create `/etc/nginx/sites-available/dashboard`:

```nginx
server {
    listen 8080;
    root /var/www/dashboard;
    index index.html;

    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;

    # Filenames in here contain a content hash, so they can be cached forever.
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    # Always revalidated, so a new build is picked up on the next load.
    location = /index.html {
        add_header Cache-Control "no-cache";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Enable it:

```bash
sudo ln -s /etc/nginx/sites-available/dashboard /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## Deploy

The Pi doesn't need Node. Build on your own computer and send the result over SSH:

1. Copy `.env.deploy.example` to `.env.deploy.local` and set `DEPLOY_HOST` and `DEPLOY_PATH`.
2. Run `npm run deploy`.

It builds, copies the files to a temporary folder on the Pi, then replaces the contents of `DEPLOY_PATH`. Your computer
needs `ssh` and `scp`, which Windows, macOS and most Linux systems include.

To make a running kiosk pick up the new build straight away, set `DEPLOY_AFTER` to a command that restarts it.

## Start the kiosk at login

Create `~/.local/bin/dashboard-kiosk.sh` and make it executable with `chmod +x`:

```bash
#!/bin/sh
# Wait for nginx, so Chromium doesn't open on an error page at boot.
until curl -sf -o /dev/null http://localhost:8080/; do sleep 1; done
exec chromium --kiosk --password-store=basic --noerrdialogs 'http://localhost:8080/?touch=1'
```

Create `~/.config/autostart/dashboard-kiosk.desktop`:

```ini
[Desktop Entry]
Type=Application
Name=Dashboard kiosk
Exec=/home/<user>/.local/bin/dashboard-kiosk.sh
```

## Troubleshooting

- **Chromium is running but the screen shows nothing useful.** Without `--password-store=basic`, the first launch
  can wait behind a "Choose password for new keyring" dialog.
- **The desktop or panel disappeared.** A `~/.config/labwc/autostart` file replaces the system one completely. Use
  `~/.config/autostart/` as above instead.
- **"Can't reach Home Assistant".** Check from the Pi itself:
  `curl -sS -o /dev/null -w "%{http_code}\n" http://homeassistant.local:8123/` should print 200.
- **Checking what is on screen over SSH.** `grim` takes a screenshot, but needs the Wayland session's environment:
  `XDG_RUNTIME_DIR=/run/user/$(id -u) WAYLAND_DISPLAY=wayland-0 grim /tmp/shot.png`
- **The screen turns off.** Screen blanking is a desktop setting, separate from the dashboard.
