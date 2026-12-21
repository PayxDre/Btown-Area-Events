#!/usr/bin/env bash
# Exercises the API end to end. Creates test rows: run it only against a local or throwaway database.
set -euo pipefail
B=${1:-http://localhost:3000}; case "$B" in http://localhost*) ;; *) echo "Refusing: local only"; exit 1;; esac
set -a; . ./.env.local; set +a
A="Authorization: Bearer $INGEST_API_KEY"; J="Content-Type: application/json"; T=$(mktemp -d)
code(){ curl -s -o "$T/out" -w '%{http_code}' "$@"; }
want(){ local e=$1 n=$2; shift 2; local c; c=$(code "$@"); if [ "$c" = "$e" ]; then echo "ok   $n"; else echo "FAIL $n: got $c"; cat "$T/out"; echo; FAILED=1; fi; }
has(){ if grep -q "$1" "$T/out"; then echo "ok     has $1"; else echo "FAIL   missing $1"; cat "$T/out"; echo; FAILED=1; fi; }
FAILED=0
D=$(TZ=America/New_York date -d '+9 days' +%F)
want 401 "no key" "$B/api/ingest/upcoming"
want 401 "wrong key" -H "Authorization: Bearer nope" "$B/api/ingest/upcoming"
want 200 "upcoming" -H "$A" "$B/api/ingest/upcoming"; has '"venues"'
node -e "require('sharp')({create:{width:900,height:600,channels:3,background:'#b3362a'}}).jpeg().toFile('$T/a.jpg')"
want 401 "upload needs key" -F "file=@$T/a.jpg" "$B/api/ingest/upload-image"
want 201 "upload multipart" -H "$A" -F "file=@$T/a.jpg" "$B/api/ingest/upload-image"; IMG=$(node -pe "JSON.parse(require('fs').readFileSync('$T/out')).url")
want 200 "image is served" "$IMG"
echo "{\"image_base64\":\"$(base64 -w0 "$T/a.jpg")\"}" > "$T/b.json"
want 201 "upload base64" -H "$A" -H "$J" -d @"$T/b.json" "$B/api/ingest/upload-image"
echo "<svg/>" > "$T/x.jpg"; want 400 "fake image refused" -H "$A" -F "file=@$T/x.jpg" "$B/api/ingest/upload-image"
E1="{\"title\":\"SMOKE Pancake Breakfast\",\"town\":\"pottstown\",\"start_time\":\"${D}T08:00\",\"end_time\":\"${D}T11:00\",\"venue_name\":\"North End Fire Co.\",\"address\":\"301 Prospect St, Pottstown, PA 19464\",\"indoor_outdoor\":\"indoor\",\"cost_label\":\"\$10\",\"is_free\":false,\"age_groups\":[\"all-ages\"],\"categories\":[\"fire-company\"],\"description\":\"Test row from the smoke script.\",\"source_url\":\"https://example.com/e\",\"ticket_status\":\"walk_in\",\"image_url\":\"$IMG\"}"
want 200 "create, pending by default" -H "$A" -H "$J" -d "[$E1]" "$B/api/ingest/events"; has '"publish_state":"pending"'
want 200 "same event again updates and publishes" -H "$A" -H "$J" -d "[${E1/SMOKE Pancake/North End Fire Company SMOKE Pancake}]" "$B/api/ingest/events?autoPublish=true"; has '"updated":1'; has '"publish_state":"published"'
ID=$(node -pe "JSON.parse(require('fs').readFileSync('$T/out')).results[0].id"); SLUG=$(node -pe "JSON.parse(require('fs').readFileSync('$T/out')).results[0].slug")
want 422 "Reading refused" -H "$A" -H "$J" -d "[$(echo "$E1" | sed 's/301 Prospect St, Pottstown, PA 19464/1 Penn St, Reading, PA 19601/')]" "$B/api/ingest/events"; has 'outside'
want 422 "last year refused" -H "$A" -H "$J" -d "[$(echo "$E1" | sed "s/$D/2025-12-30/g")]" "$B/api/ingest/events"; has 'past-year'
for i in 1 2 3 4 5 6; do curl -s -o /dev/null -H "$A" -H "$J" -d "[$(echo "$E1" | sed 's/SMOKE Pancake Breakfast/SMOKE Race Check/; s/T08:00/T17:00/; s/T11:00/T19:00/')]" "$B/api/ingest/events" & done; wait
N=$(psql "$DATABASE_URL" -Atc "select count(*) from events where title='SMOKE Race Check'"); [ "$N" = 1 ] && echo "ok   6 parallel pushes made 1 row" || { echo "FAIL parallel pushes made $N rows"; FAILED=1; }
want 200 "event page" "$B/events/$SLUG"; has 'application/ld+json'
want 200 "ics" "$B/api/ics?stop=$ID"; has 'BEGIN:VEVENT'
want 401 "admin locked" -X PATCH -H "$J" -d '{"publish_state":"rejected"}' "$B/api/admin/events/$ID"
want 401 "forged cookie" -X PATCH -H "Cookie: btown_admin=99999999999999.abc" -H "$J" -d '{"publish_state":"rejected"}' "$B/api/admin/events/$ID"
want 401 "wrong password" -H "$J" -d '{"password":"x"}' "$B/api/admin/session"
SUB=$(echo "$E1" | sed 's/SMOKE Pancake Breakfast/SMOKE Craft Fair/; s/T08:00/T13:00/; s/T11:00/T15:00/; s/}$/,"submitter_name":"Test Person","submitter_email":"t@example.com","is_standing":true,"status":"confirmed"}/')
want 200 "public submission" -H "$J" -d "$SUB" "$B/api/submit"
[ "$(psql "$DATABASE_URL" -Atc "select publish_state||is_standing||status from events where title='SMOKE Craft Fair'")" = "pendingfalsecheck_source" ] && echo "ok   submission waits for review" || { echo "FAIL submission state"; FAILED=1; }
want 503 "digest off without mail keys" -H "$J" -d '{"email":"a@example.com","prefs":{"towns":[],"ages":[],"windows":[],"hideLibrary":true}}' "$B/api/subscribe"
for p in / /this-weekend /today /boyertown /gilbertsville /pottstown /indoor-rainy-day /free /toddlers /submit /admin /sitemap.xml /robots.txt; do want 200 "$p" "$B$p"; done
want 404 "unknown page" "$B/reading"
psql "$DATABASE_URL" -qc "delete from events where title like '%SMOKE%'; delete from rate_limits"
rm -rf "$T"; [ "$FAILED" = 0 ] && echo "ALL OK" || exit 1
