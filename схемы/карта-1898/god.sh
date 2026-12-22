#!/bin/bash
# god.sh год W H spp плотность : собрать и посчитать деревню одного года с высоты
cd "$(dirname "$0")"; export YEAR=$1; n=god$1
python village.py god 1 1 1 $5 > b_$n.log 2>&1 || { echo "$1 ОШИБКА"; tail -n 3 b_$n.log; exit 1; }
C=$(python -c "import json;print(json.dumps(dict(cam=json.load(open('$n.json'))['cam'])))")
python light.py $n.blend natura live F_$n $2 $3 $4 "$C" > r_$n.log 2>&1 && rm -f $n.blend
mkdir -p gody; python post2.py $n gody/$1.jpg >> r_$n.log 2>&1; echo "$1 $(grep собрано b_$n.log) $(grep '^render' r_$n.log)"
