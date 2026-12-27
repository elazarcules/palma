#!/usr/bin/env bash
# Deploy ONLY a successful GitHub Actions synthetic staging build to a user-owned loopback service.
# Local prerequisites: gh authenticated, ssh/scp, tar, sha256sum. Remote: Linux, Python 3, systemd user session.
set -euo pipefail
[[ $# == 2 ]] || { echo "Usage: bash infra/deploy-staging.sh USER@HOST BUILD_RUN_ID"; exit 2; }
target=$1; run=$2
[[ "$target" =~ ^[a-zA-Z0-9_.-]+@[a-zA-Z0-9][a-zA-Z0-9.-]*$ && "$run" =~ ^[0-9]+$ ]] || { echo "Invalid target or run ID"; exit 2; }
repo=elazarcules/palma
for cmd in gh ssh scp tar sha256sum python3; do command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }; done
gh auth status >/dev/null
tmp=$(mktemp -d); trap 'rm -rf -- "$tmp"' EXIT
gh run view "$run" -R "$repo" --json headBranch,headSha,conclusion,workflowName,event > "$tmp/run.json"
sha=$(python3 - "$tmp/run.json" <<'PY'
import json,sys,re
j=json.load(open(sys.argv[1]))
assert j["headBranch"] in ("main","testing") and j["conclusion"]=="success" and j["event"] in ("push","workflow_dispatch"), "Not a successful trusted branch build"
assert j["workflowName"] in ("Palma public synthetic demo","Palma private staging artifact"), "Unexpected build workflow"
assert re.fullmatch("[a-f0-9]{40}", j["headSha"])
print(j["headSha"])
PY
)
branch=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["headBranch"])' "$tmp/run.json")
# Require successful browser and DB jobs on the exact same commit and branch. Fail closed.
for name in "Palma browser smoke tests" "Palma database security tests"; do
  gh run list -R "$repo" --branch "$branch" --commit "$sha" --workflow "$name" --limit 20 --json conclusion,status > "$tmp/check.json"
  python3 - "$tmp/check.json" "$name" <<'PY'
import json,sys
assert any(x["status"]=="completed" and x["conclusion"]=="success" for x in json.load(open(sys.argv[1]))), "No successful "+sys.argv[2]+" on exact SHA"
PY
done
mkdir "$tmp/dist"
gh run download "$run" -R "$repo" --name palma-static-demo --dir "$tmp/dist"
python3 - "$tmp/dist" <<'PY'
import pathlib,sys,json,re
p=pathlib.Path(sys.argv[1]); j=json.loads((p/"release.json").read_text())
assert re.fullmatch(r"[a-f0-9]{24}",j["release"])
assert (p/"index.html").is_file() and (p/"releases"/j["release"]/"index.html").is_file()
for f in p.rglob("*"):
 assert not f.is_symlink(), "Unexpected symlink"
 assert f.is_dir() or (f.is_file() and (f.suffix in (".html",".js",".mjs",".css",".svg",".json") or f.name in (".nojekyll","robots.txt","RUBIK-OFL-LICENSE.txt"))), "Unexpected file: "+str(f)
PY
tar -C "$tmp/dist" -czf "$tmp/release.tgz" .
digest=$(sha256sum "$tmp/release.tgz" | cut -d' ' -f1)
remote=$(ssh "$target" 'umask 077; mktemp -d /tmp/palma-stage.XXXXXXXX')
[[ "$remote" =~ ^/tmp/palma-stage\.[a-zA-Z0-9]+$ ]] || exit 1
scp "$tmp/release.tgz" "$target:$remote/release.tgz"
ssh "$target" bash -s -- "$remote" "$sha" "$digest" <<'REMOTE'
set -euo pipefail
umask 077
tmp=$1; sha=$2; digest=$3
trap 'rm -rf -- "$tmp"' EXIT
[[ $(id -u) != 0 ]] || { echo "Use a dedicated non-root SSH account"; exit 1; }
command -v python3 >/dev/null
command -v systemctl >/dev/null
systemctl --user show-environment >/dev/null
base="$HOME/.local/share/palma-staging"
unit="$HOME/.config/systemd/user/palma-staging.service"
mkdir -p "$base/releases" "$(dirname "$unit")"
command -v flock >/dev/null
command -v ss >/dev/null
[[ -x /usr/bin/python3 ]] || { echo "Missing /usr/bin/python3"; exit 1; }
exec 9>"$base/.deploy.lock"; flock -n 9 || { echo "Deployment already running"; exit 1; }
printf '%s  %s\n' "$digest" "$tmp/release.tgz" | sha256sum -c -
release="$base/releases/$sha"
mkdir "$tmp/unpack"
# Reject archive traversal, links, special files and unexpected types.
python3 - "$tmp/release.tgz" "$tmp/unpack" <<'PY'
import tarfile,pathlib,sys
with tarfile.open(sys.argv[1],"r:gz") as t:
 members=t.getmembers()
 for m in members:
  p=pathlib.PurePosixPath(m.name)
  assert not p.is_absolute() and ".." not in p.parts and (m.isdir() or m.isfile()), "Unsafe archive"
  assert m.isdir() or p.suffix in (".html",".js",".mjs",".css",".svg",".json") or p.name in (".nojekyll","robots.txt","RUBIK-OFL-LICENSE.txt")
 t.extractall(sys.argv[2],members=members)
PY
if [[ -e "$release" ]]; then
 diff -qr "$tmp/unpack" "$release" >/dev/null || { echo "Existing revision differs; refusing overwrite"; exit 1; }
else
 mv "$tmp/unpack" "$release"
fi
old=$(readlink "$base/current" || true)
if [[ ! -f "$unit" ]] && ss -H -ltn 'sport = :4180' | grep -q .; then echo "Port 4180 already in use; refusing to change service"; exit 1; fi
if [[ -f "$unit" ]] && ! grep -qx '# Managed by Palma synthetic staging v1' "$unit"; then echo "Existing unrelated unit; refusing overwrite"; exit 1; fi
# No root, no public listener, no DNS or proxy changes.
cat > "$unit" <<'UNIT'
# Managed by Palma synthetic staging v1
[Unit]
Description=Palma synthetic staging (private SSH tunnel only)
[Service]
Type=simple
ExecStart=/usr/bin/python3 -m http.server 4180 --bind 127.0.0.1 --directory %h/.local/share/palma-staging/current
Restart=on-failure
RestartSec=2
NoNewPrivileges=true
[Install]
WantedBy=default.target
UNIT
ln -s "$release" "$base/.next-$sha"
mv -Tf "$base/.next-$sha" "$base/current"
rollback(){
 if [[ -n "$old" ]]; then ln -s "$old" "$base/.rollback"; mv -Tf "$base/.rollback" "$base/current"; systemctl --user restart palma-staging.service || true
 else systemctl --user stop palma-staging.service || true; rm -f "$base/current"; fi
}
if ! systemctl --user daemon-reload || ! systemctl --user restart palma-staging.service; then rollback; exit 1; fi
if ! python3 - "$release/release.json" <<'PY'
import urllib.request,sys,time,pathlib
for i in range(10):
 try:
  with urllib.request.urlopen("http://127.0.0.1:4180/release.json",timeout=2) as r:
   if r.read()==pathlib.Path(sys.argv[1]).read_bytes(): sys.exit(0)
 except OSError: pass
 time.sleep(1)
sys.exit(1)
PY
then rollback; echo "Health check failed; restored previous pointer"; exit 1; fi
if ! systemctl --user is-active --quiet palma-staging.service || ! systemctl --user enable palma-staging.service; then rollback; exit 1; fi
echo "Staging verified: $sha (loopback:4180). Previous: $old"
loginctl show-user "$(id -un)" -p Linger 2>/dev/null || true
REMOTE
echo "Open a separate terminal: ssh -N -L 4180:127.0.0.1:4180 $target"
echo "Then open http://127.0.0.1:4180/ on your device."
