#!/bin/bash
# shot.sh имя W H spp
P=./venv/bin/python; C=$($P -c "import json;print(json.dumps(dict(cam=json.load(open('$1.json'))['cam'])))")
$P light.py $1.blend natura live F_$1 $2 $3 $4 "$C" 2>&1 | grep -E "render|saved|Error|error" 
