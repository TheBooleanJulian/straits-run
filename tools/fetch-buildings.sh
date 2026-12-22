#!/bin/sh
# Downloads the building outlines within 260 m of the expressways into data/source/buildings-N.json, one box at a time.
i=0
for box in 1.20,103.60,1.48,103.70 1.20,103.70,1.48,103.76 1.20,103.76,1.48,103.80 1.20,103.80,1.33,103.84 1.33,103.80,1.48,103.84 1.20,103.84,1.33,103.87 1.33,103.84,1.48,103.87 1.20,103.87,1.33,103.91 1.33,103.87,1.48,103.91 1.20,103.91,1.48,104.05; do
  i=$((i+1)); out="data/source/buildings-$i.json"; [ -s "$out" ] && continue
  for wait in 2 20 45 90; do sleep $wait
    code=$(curl -s -m 200 -w "%{http_code}" -A "road-data-check/1.0" --data-urlencode "data=[out:json][timeout:180][bbox:$box];(way[highway=motorway];way[name~\"^(Lornie Highway|Braddell Road|Lornie Road)$\"];)->.r;way(around.r:260)[building];out tags geom qt;" https://overpass-api.de/api/interpreter -o "$out.tmp")
    if [ "$code" = 200 ] && head -c 1 "$out.tmp" | grep -q '{' && ! grep -q '"remark"' "$out.tmp"; then mv "$out.tmp" "$out"; echo "$i ok $(wc -c < "$out")"; break; fi; echo "$i $code"
  done
done
