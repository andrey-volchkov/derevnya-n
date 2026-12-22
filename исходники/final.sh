#!/bin/bash
cd /home/claude/village; P=./venv/bin/python
$P mk.py maket live /home/claude/village/b_maket 1.0 > f0.log 2>&1
$P light.py b_maket.blend maket live /home/claude/village/F_maket 1920 1080 24 > f1.log 2>&1
$P mk.py maket burnt /home/claude/village/b_burnt 1.0 > f2.log 2>&1
$P light.py b_burnt.blend maket burnt /home/claude/village/F_burnt 1920 1080 28 > f3.log 2>&1
$P light.py b_natura.blend natura live /home/claude/village/F_natura 1920 1080 17 > f4.log 2>&1
echo done > final.done
