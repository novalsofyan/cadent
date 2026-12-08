#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { __unstable__loadDesignSystem } from '@tailwindcss/node';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fix = process.argv.includes('--fix');

const sourceRoots = ['resources/js', 'resources/views'];
const extensions = new Set(['.ts', '.tsx', '.html']);

const css = fs.readFileSync(path.join(root, 'resources/css/app.css'), 'utf8');
const designSystem = await __unstable__loadDesignSystem(css, { base: root });

const canonicalCache = new Map();

function canonical(token) {
    if (!canonicalCache.has(token)) {
        let result = token;
        try {
            const [suggestion] = designSystem.canonicalizeCandidates([token], { rem: 16 });
            if (suggestion) result = suggestion;
        } catch {
            // Not a Tailwind candidate; leave it untouched.
        }
        canonicalCache.set(token, result);
    }

    return canonicalCache.get(token);
}

function canonicalizeBody(body) {
    return body
        .split(/(\s+)/)
        .map((part) => (/^\s*$/.test(part) ? part : canonical(part)))
        .join('');
}

function changedPairs(before, after) {
    const a = before.split(/\s+/).filter(Boolean);
    const b = after.split(/\s+/).filter(Boolean);
    const pairs = [];
    if (a.length !== b.length) return pairs;
    for (let index = 0; index < a.length; index++) {
        if (a[index] !== b[index]) pairs.push([a[index], b[index]]);
    }

    return pairs;
}

function collectFiles(dir, files = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) collectFiles(full, files);
        else if (extensions.has(path.extname(entry.name))) files.push(full);
    }

    return files;
}

const literal = /(['"`])((?:\\.|(?!\1)[\s\S])*?)\1/g;
const changes = new Map();

function processFile(file) {
    const source = fs.readFileSync(file, 'utf8');
    const updated = source.replace(literal, (match, quote, body) => {
        // Splitting a template literal with expressions is unsafe.
        if (quote === '`' && body.includes('${')) return match;

        const fixed = canonicalizeBody(body);
        if (fixed === body) return match;

        for (const [before, after] of changedPairs(body, fixed)) {
            changes.set(`${path.relative(root, file)} ${before} ${after}`, { file, before, after });
        }

        return quote + fixed + quote;
    });

    if (fix && updated !== source) fs.writeFileSync(file, updated);
}

for (const sourceRoot of sourceRoots) {
    const absolute = path.join(root, sourceRoot);
    if (fs.existsSync(absolute)) collectFiles(absolute).forEach(processFile);
}

if (changes.size === 0) {
    console.log('Tailwind classes are canonical.');
    process.exit(0);
}

for (const { file, before, after } of changes.values()) {
    console.log(`${path.relative(root, file)}: ${before} -> ${after}`);
}

if (!fix) {
    console.error(`\n${changes.size} non-canonical Tailwind class(es). Run: npm run tailwind:fix`);
    process.exit(1);
}

console.log(`\nFixed ${changes.size} Tailwind class(es).`);
