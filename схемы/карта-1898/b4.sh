#!/bin/bash
# b4.sh вид...: собрать несколько видов одновременно
cd /home/user/vill
for v in "$@"; do ( ./venv/bin/python village.py $v 1 1 1 .7 > b_$v.log 2>&1; echo "$v $(tail -n1 b_$v.log)" ) & done
sleep 100; free -g | sed -n 2p; wait
