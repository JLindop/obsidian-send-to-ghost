#! /usr/bin/env bash
tsc -noEmit -skipLibCheck 
node esbuild.config.mjs production
if [[ $1 = "dev" ]]; then
	mv -f main.js "./test-obsidian-vault/.obsidian/plugins/send-to-ghost"
else
	mkdir -p "./build/send-to-ghost"
	mv -f main.js "build/send-to-ghost"
	cp -f manifest.json "build/send-to-ghost"
fi